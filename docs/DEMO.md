# Demo video (about 3 minutes)

## Before recording

- Site: https://web-production-8134e2cc.up.railway.app, MetaMask on Arc Testnet, Paradym on the phone with the test PID.
- For a fresh "Create agent" on camera: use a MetaMask account without a saved agent, or clear it in the browser
  console with `localStorage.removeItem('vouch:<your address lowercase>:agent')`.
- Terminal, from the repo root, pointed at production:

```bash
export MERCHANT_URL=https://merchant-production-6a02263d.up.railway.app
export SHOP_URL=https://shopify-production-7aafdf00.up.railway.app
export WINE_VARIANT=53850313949495 CARD_VARIANT=53850314244407
npm run setup -w @vouch/agent -- topup AGENT 10     # only if AGENT is low
PAUSE=1 scripts/demo.sh                              # Enter moves to the next scene
```

- The CLI agents' policy lasts 24 h from their setup (2026-12-08 ~18:20 CET). If a scene says EXPIRED, rerun
  `npm run setup -w @vouch/agent`: it renews the policy.
- Tabs ready: Arc explorer, Shopify admin orders, Arc Studio app "Vouch AI Agent Permissions".

## Script

| Time | Screen | Say |
|---|---|---|
| 0:00 | Landing | AI agents can pay with x402, but an agent key can sign any amount to anyone. Vouch adds the missing permission layer: who the agent acts for, what it may spend, what the merchant requires. |
| 0:20 | How it works page | The human verifies once with an EU wallet, gives the agent its own smart account with rules, and lends it only some attributes. Our facilitator is a fork of the x402 reference, extended with Vouch checks. |
| 0:40 | Arc Studio | The contracts were written, tested, audited and deployed with Arc Studio, from its CLI. |
| 0:55 | Dashboard, Verify with EU wallet, scan with Paradym | A real EU test credential, verified by the EU reference verifier. Only yes or no answers go on Arc, as a salted root. |
| 1:20 | Create agent | One signature and one transaction: smart account, rules, funding and an ERC-8004 identity. |
| 1:40 | Terminal scenes 1 and 2 | The agent pays 5 USDC for an EU-only API, settled in one block. 20 USDC is refused: OVER_PER_TX_CAP, nothing moves. |
| 2:00 | Scenes 3 and 4, Shopify admin | Without the over18 delegation, no wine: MISSING_ATTRIBUTE. With it, the order is marked paid with the Arc transaction. |
| 2:25 | Scenes 5 and 6 (or Revoke in the dashboard) | One click and the agent is off: REVOKED. |
| 2:40 | Scene 7, explorer | Even skipping the facilitator and calling USDC directly fails: the account rejects the signature on-chain. |
| 2:55 | Activity, closing | Every payment and refusal, with its reason. x402 says how an agent pays; Vouch says whether it may. |

Keep on screen when it applies: "demo identity" is labelled; everything else is live on Arc Testnet.
