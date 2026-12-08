# Demo video (about 3 minutes)

Before recording: services running (local or Railway), `npm run setup -w @vouch/agent -- topup AGENT 10`,
dashboard open on `/app` with MetaMask on Arc Testnet, explorer tabs ready, Shopify admin orders page open.

| Time | Screen | Say |
|---|---|---|
| 0:00 | Landing page | AI agents can pay with x402, but an agent key can sign any amount to anyone. Vouch adds permission: who the agent acts for, what it may spend, what the merchant requires. |
| 0:20 | Architecture page, Payer flow | The human verifies with an EU wallet, gets a salted root on Arc, gives the agent its own smart account with a policy, and delegates only some attributes. The facilitator is a fork of the x402 reference, extended with Vouch checks. |
| 0:45 | Arc Studio app | The contracts were written, tested, audited and deployed with Arc Studio, from its CLI. |
| 1:00 | Dashboard | Verify (mock wallet, labelled demo), create the agent: 10 USDC per payment, 30 budget, over18 and region delegated. Fund, register in ERC-8004. |
| 1:30 | Terminal, `PAUSE=1 scripts/demo.sh` scenes 1 and 2 | Pays 5 USDC for an EU-only API: settled on Arc in one block. Tries 20: refused OVER_PER_TX_CAP, no transaction. |
| 1:55 | Scenes 3 and 4, then Shopify admin | An agent without over18 cannot buy the wine: MISSING_ATTRIBUTE. The delegated agent buys it, the order is marked paid with the Arc transaction. |
| 2:20 | Dashboard Revoke, scene 6 | One click and the agent is off: REVOKED. |
| 2:35 | Scene 7, explorer | Even skipping the facilitator and calling USDC directly fails: the account rejects the signature on-chain. |
| 2:50 | Activity card, closing | Every payment and refusal, with the reason. x402 says how an agent pays; Vouch says whether it may. |

Labels to keep honest on screen: identity mock mode is a demo; everything else is live on Arc Testnet.
