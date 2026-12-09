# Vouch

Permissioned x402 for AI agents on Arc Testnet. x402 says how an agent pays; Vouch says whether it may.

A human proves attributes with an EU digital identity wallet (OpenID4VP), delegates some of them to an agent and sets
its spending policy. The agent pays merchants in USDC over x402 from its own smart account. Anything outside the
mandate is refused with the exact reason, and the policy holds even if the facilitator is bypassed.

## The problem

With the standard x402 `exact` scheme the agent holds a key that can sign any amount, to anyone, up to its whole
balance. A prompt injection empties the wallet. Circle Agent Wallet spending policies exist on mainnet only and are
enforced off-chain. Merchants that must sell only to adults or only within the EU have no way to ask an agent for it.

## How it works

| Piece | What it does | Where |
|---|---|---|
| Issuer | Verifies a PID over OpenID4VP with the EU reference verifier (or a labelled demo identity), keeps predicates only (`over18`, `region`), writes a salted Merkle root on-chain | `apps/issuer` |
| VouchRegistry | One opaque attestation root per human | `contracts/src/VouchRegistry.sol` |
| AgentAccount | The agent's smart account. Owner = human, signer = agent key. ERC-1271 `isValidSignature` accepts a USDC EIP-3009 authorization only within the policy: cap per payment, budget, payees, expiry, revocation | `contracts/src/AgentAccount.sol` |
| ERC-8004 | The agent's identity (already deployed on Arc), owned by the human, pointing to its account | `0x8004A818...BD9e` |
| Facilitator | Fork of the x402 reference facilitator (Apache-2.0), extended with hooks that check policy, identity, attestation and delegated attributes before verify and settle | `apps/facilitator` |
| Merchant, Shopify | x402 resources whose 402 lists the required attributes; Shopify marks the order paid with the Arc transaction | `apps/merchant`, `apps/shopify` |
| Agent | x402 client that pays from its AgentAccount and discloses only the attributes a merchant asks for | `apps/agent` |
| Dashboard | Verify, create and fund the agent, delegate, revoke, see activity | `apps/web` |

Only a salted root goes on-chain: no name, birth date or country. The interface between all parts is [SPEC.md](SPEC.md).

## Shopify plugin

Merchants sell to agents from the store they already run. `apps/shopify` is a pay service for any Shopify store:

1. **A rule per product.** The product admin gets a pinned "Vouch required attributes" metafield
   (`vouch.attributes`): `{"over18":"true"}` for wine, `{"region":"EU"}` for an EU-only eSIM, empty for no rule.
2. **Agents buy over x402.** `GET /x402/buy?variant=<id>` answers 402 with the variant price in USDC and the product
   rule in `accepts[].extra.vouch`. The facilitator checks policy, identity, attestation and attributes, then settles.
3. **The order is marked paid.** A draft order is completed as paid, with the Arc transaction link in its note and a
   `vouch.tx_hash` metafield.

`npx tsx apps/shopify/src/seed.ts` creates the demo products and the metafield definition. Live: orders #1011 to
#1015 on the demo store were paid by agents on Arc Testnet ([docs/EVIDENCE.md](docs/EVIDENCE.md)).

## Try it

- Site and dashboard: https://web-production-8134e2cc.up.railway.app (MetaMask on Arc Testnet; real EUDI wallet or the demo identity)
- Facilitator: https://facilitator-production-f6f66aa3.up.railway.app (`/supported`, `/activity`)
- Demo merchant API: https://merchant-production-6a02263d.up.railway.app/api/brief (answers 402)
- Shopify pay service: https://shopify-production-7aafdf00.up.railway.app/products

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

## Design notes

- **Where each rule lives.** The owner's spending policy is enforced on-chain by the agent account on every
  transfer, whoever submits it. Merchant attribute requirements are checked by the facilitator before it settles,
  because only the merchant knows what it requires.
- **Net budget.** The budget caps what the owner can lose: spent = funds added minus balance. USDC someone else sends
  to the account can be spent on top, never the owner's money.
- **Real or demo identity.** The issuer verifies a real EUDI PID through the EU reference verifier (tested with a
  Paradym wallet and a test PID). A labelled demo identity is offered next to it for people without a wallet.
- **What Vouch controls.** Only the issuer key can write attestations. Vouch cannot move funds, change a policy or
  act for an agent: accounts and agent identities belong to the human.

Testnet only.
