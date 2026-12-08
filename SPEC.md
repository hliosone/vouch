# Vouch spec

Permissioned x402 for AI agents on Arc Testnet. This file is the frozen interface between components. The TypeScript
side of it is `packages/core/src/index.ts` (`@vouch/core`): import it, never redefine its constants, ABIs or formats.

## Network

| Item | Value |
|---|---|
| Chain | Arc Testnet, id `5042002`, CAIP-2 `eip155:5042002` |
| RPC | `https://rpc.testnet.arc.io` |
| Explorer | `https://explorer.testnet.arc.io` |
| USDC | `0x3600000000000000000000000000000000000000`, FiatToken v2.2, EIP-712 domain `USDC` / `2`, 6 decimals, also the gas token |
| ERC-8004 IdentityRegistry | `0x8004A818BFB912233c491871b3d84c89A494BD9e` (v2.0.0) |

Arc quirks: `PREVRANDAO` is 0, block timestamps are non-decreasing (not strictly increasing), minimum base fee 20 gwei,
one confirmation is final. Never use Anvil default keys (account #1 is blocklisted).

## Roles (.env)

`HUMAN`, `AGENT`, `AGENT_NODELEG` (an agent without the over18 delegation), `MERCHANT`, `FACILITATOR` (relayer, pays
gas), `ISSUER` (writes attestations). Each has `<ROLE>_PK` and `<ROLE>_ADDRESS`. Never print a `_PK`.

## Contracts (Solidity 0.8.28, Foundry, OpenZeppelin)

### VouchRegistry(address issuer)

One salted Merkle root of attributes per human. Opaque on-chain.

- `issuer() view returns (address)`: immutable.
- `attest(address human, bytes32 root, uint64 expiresAt)`: issuer only. Overwrites, clears `revoked`. Event `Attested(human, root, expiresAt)`.
- `revoke(address human)`: issuer only. Event `AttestationRevoked(human)`.
- `attestationOf(address human) view returns (bytes32 root, uint64 expiresAt, bool revoked)`.

### AgentAccountFactory(address usdc)

- `create(address signer, Policy p, bytes32[] delegatedLeaves) returns (address account)`: deploys an AgentAccount with
  `owner = msg.sender`. Event `AccountCreated(owner indexed, account indexed, signer)`.

### AgentAccount

The agent's smart account. It holds USDC. `owner` = the human (immutable), `signer` = the agent key.

```solidity
struct Policy { uint256 perTxCap; uint256 budget; uint64 expiresAt; address[] payees; }
```

State: `owner`, `signer`, `revoked`, `funded` (net deposits), `agentId`, `delegated(bytes32 leaf)`, the policy (payees
also as `mapping(address => bool)`).

Owner only: `setPolicy(Policy)`, `setSigner(address)`, `setDelegated(bytes32 leaf, bool on)`, `setAgentId(uint256)`,
`setRevoked(bool on)`, `fund(uint256 amount)` (USDC `transferFrom(owner, this)`, `funded += amount`),
`withdraw(uint256 amount)` (USDC to owner, `funded -= min(amount, funded)`). Each emits an event.

Views:

- `spent() view returns (uint256)`: `funded > balance ? funded - balance : 0`. Budget is tracked without writes because
  `isValidSignature` is a view. Known limit: USDC sent to the account outside `fund` raises the headroom.
- `check(address to, uint256 value, uint256 validBefore) view returns (uint8 reason)`. Never reverts. Order:
  1. `revoked` -> `REVOKED` (1)
  2. `block.timestamp > expiresAt` or `validBefore > expiresAt` -> `EXPIRED` (2)
  3. `to` not a payee -> `PAYEE_NOT_ALLOWED` (3) (empty list allows nobody)
  4. `value > perTxCap` -> `OVER_PER_TX_CAP` (4)
  5. `spent() + value > budget` -> `OVER_BUDGET` (5)
  6. else `OK` (0)
- `isValidSignature(bytes32 hash, bytes sig) view returns (bytes4)` (ERC-1271):
  - `sig = abi.encode(address to, uint256 value, uint256 validAfter, uint256 validBefore, bytes32 nonce, bytes agentSig)`
  - rebuild `digest = keccak256(0x1901 || USDC.DOMAIN_SEPARATOR() || keccak256(abi.encode(TRANSFER_WITH_AUTHORIZATION_TYPEHASH, address(this), to, value, validAfter, validBefore, nonce)))`
  - return `0x1626ba7e` only if `digest == hash`, `ECDSA.recover(hash, agentSig) == signer` and `check(to, value, validBefore) == 0`; otherwise `0xffffffff`. Never revert.
  - Only the TransferWithAuthorization typehash is accepted, so the account never validates a permit or a receiveWithAuthorization.

Replay protection is the USDC authorization nonce. The facilitator pays gas; the agent never sends a transaction.

## Attributes

After OID4VP the issuer keeps predicates only (`over18` = `"true"`, `region` = `"EU"`), draws a 32-byte salt per
attribute and builds an OpenZeppelin `StandardMerkleTree` of rows `[human, key, value, salt]` with types
`["address","string","string","bytes32"]`. Only the root goes on-chain (`VouchRegistry.attest`). A disclosure is
`{ key, value, salt, proof }`. The AgentAccount stores the leaf hashes it is delegated (`delegated[leaf] = true`).
Helpers: `buildAttributeTree`, `verifyDisclosure`, `leafHash`.

## ERC-8004

The human calls `register(agentURI)` (the NFT belongs to the human), then
`setMetadata(agentId, "vouch.account", abi.encode(account))`, then `account.setAgentId(agentId)`.

## x402 (v2, scheme `exact`, network `eip155:5042002`)

- Required attributes live in `accepts[].extra.vouch = { requiredAttributes: { over18: "true" } }` (`VouchRequirement`). This is authoritative: the merchant sends its own requirements to `/verify`. The same object is mirrored in `PaymentRequired.extensions.vouch` for discovery.
- `PaymentPayload.extensions.vouch = { agentId, disclosures }` (`VouchPayload`), added by a client extension.
- The agent's x402 signer: `address` = its AgentAccount; `signTypedData` = sign with the agent key, then
  `wrapSignature(auth, sig)`. The reference facilitator routes a non-65-byte signature to the USDC `bytes` overload.
- Facilitator = fork of `x402-foundation/x402` `examples/typescript/facilitator/basic` (Apache-2.0), with
  `onBeforeVerify` and `onBeforeSettle` hooks that abort with `vouch:<REASON>`:
  1. `account.check(to, value, validBefore)` must be `OK`.
  2. Identity: `ownerOf(agentId) == account.owner()`, `getMetadata(agentId, "vouch.account")` decodes to the payer,
     `account.agentId() == agentId`, else `IDENTITY_MISMATCH`.
  3. Attestation of `account.owner()` exists, not revoked, not expired, else `NOT_ATTESTED`.
  4. Every required attribute has a disclosure with that value that verifies against the root and whose leaf is
     `delegated` by the account, else `MISSING_ATTRIBUTE`.

## Agent bundle

What the human hands to an agent (dashboard Copy, or `apps/agent` setup), saved as `.vouch/agents/<ROLE>.json`:
`AgentBundle = { account, agentId, signer, disclosures }`. The agent key itself stays in `.env` (`AGENT_PK`).

## Ports

facilitator 4020, merchant 4021, issuer 4022, shopify 4023, web 3000.

## Reason codes

`OK 0, REVOKED 1, EXPIRED 2, PAYEE_NOT_ALLOWED 3, OVER_PER_TX_CAP 4, OVER_BUDGET 5, BAD_SIGNER 6, NOT_ATTESTED 10,
MISSING_ATTRIBUTE 11, IDENTITY_MISMATCH 12`.

## Demo

Policy: 10 USDC per payment, budget 30, 24 h, payees = merchant and shop. Pay 5 (OK), 20 (OVER_PER_TX_CAP),
Shopify over18 item (OK), same item from AGENT_NODELEG (MISSING_ATTRIBUTE), revoke then 5 (REVOKED), direct USDC call
without facilitator (revert on-chain). Dev and tests never spend real testnet USDC except one 0.01 USDC smoke run.

## Writing rules

No em dash anywhere. Plain, short code and comments. Commits: Conventional Commits, no AI co-author or attribution.
