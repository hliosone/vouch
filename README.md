# Vouch

Permissioned x402 for AI agents on Arc Testnet. x402 says how an agent pays; Vouch says whether it may.

A human proves attributes with an EU digital identity wallet (OpenID4VP), delegates some of them to an agent and sets
its spending policy. The agent pays merchants in USDC over x402 from its own smart account. Anything outside the
mandate is refused with the exact reason, and the policy holds even if the facilitator is bypassed.

## The problem

With the standard x402 `exact` scheme the agent holds a key that can sign any amount, to anyone, up to its whole
balance. A prompt injection empties the wallet. Circle Agent Wallet spending policies exist on mainnet only and are
enforced off-chain. Merchants that must sell only to adults or EU residents have no way to ask an agent for it.

## How it works

| Piece | What it does | Where |
|---|---|---|
| Issuer | Verifies a PID over OpenID4VP (EU reference verifier, or mock mode labelled demo), keeps predicates only (`over18`, `region`), writes a salted Merkle root on-chain | `apps/issuer` |
| VouchRegistry | One opaque attestation root per human | `contracts/src/VouchRegistry.sol` |
| AgentAccount | The agent's smart account. Owner = human, signer = agent key. ERC-1271 `isValidSignature` accepts a USDC EIP-3009 authorization only within the policy: cap per payment, budget, payees, expiry, revocation | `contracts/src/AgentAccount.sol` |
| ERC-8004 | The agent's identity (already deployed on Arc), owned by the human, pointing to its account | `0x8004A818...BD9e` |
| Facilitator | Fork of the x402 reference facilitator (Apache-2.0), extended with hooks that check policy, identity, attestation and delegated attributes before verify and settle | `apps/facilitator` |
| Merchant, Shopify | x402 resources whose 402 lists the required attributes; Shopify marks the order paid with the Arc transaction | `apps/merchant`, `apps/shopify` |
| Agent | x402 client that pays from its AgentAccount and discloses only the attributes a merchant asks for | `apps/agent` |
| Dashboard | Verify, create and fund the agent, delegate, revoke, see activity | `apps/web` |

Only a salted root goes on-chain: no name, birth date or country. The interface between all parts is [SPEC.md](SPEC.md).

## Live on Arc Testnet

- VouchRegistry [0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac](https://explorer.testnet.arc.io/address/0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac)
- AgentAccountFactory [0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a](https://explorer.testnet.arc.io/address/0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a)
- A full run (paid, OVER_PER_TX_CAP, MISSING_ATTRIBUTE, Shopify order paid, REVOKED, direct USDC call reverted): [docs/EVIDENCE.md](docs/EVIDENCE.md)

Contracts were written, tested, audited and deployed with Arc Studio through its CLI ([contracts/README.md](contracts/README.md)).

## Run it

```bash
npm install
cp .env.example .env        # fill the role keys and addresses
scripts/dev.sh              # all services, then open http://localhost:3000
```

Tests: [docs/TESTING.md](docs/TESTING.md). Deployment: [docs/DEPLOY.md](docs/DEPLOY.md). Demo script: [docs/DEMO.md](docs/DEMO.md).

## Limits

- Merchant attribute requirements are enforced by the facilitator before settlement. The owner's policy is enforced
  on-chain by the account in every case.
- The budget is a net budget: USDC sent to the account outside `fund` adds to what the agent may spend, never to what
  the owner can lose.
- Identity runs in mock mode for the demo; live mode targets the EU reference verifier and was tested on fixtures.

Testnet only.
