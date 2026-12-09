# Demo video (about 3 minutes)

The paying agent is a real AI assistant (Claude Desktop) using the Vouch MCP server (`apps/agent/src/mcp.ts`, tools
`list_offers`, `agent_status`, `use_agent_bundle`, `pay`). It pays from the dashboard agent; the agent key never reaches the assistant.

## Before recording

- Dashboard https://web-production-8134e2cc.up.railway.app/app with MetaMask on Arc Testnet, Paradym with the test PID.
- The agent has about 10 USDC (Add funds), is active, Over 18 and EU region delegated.
- Start from a clean dashboard so the video shows verification and creation: in the browser console,
  `localStorage.removeItem('vouch:<your address lowercase>:agent')`, then reload. Keep about 12 USDC in MetaMask.
- Claude Desktop restarted with the `vouch` MCP server; ask "What is my Vouch agent's status?" once to warm it up.
- Tabs: Arc explorer, Shopify admin orders, Arc Studio app.

## Script

| Time | Screen | Do | Say |
|---|---|---|---|
| 0:00 | Landing | Scroll the hero | AI agents can pay with x402, but an agent key can sign any amount to anyone. Vouch adds the missing permission layer. |
| 0:15 | Arc Studio | Show the app | The contracts were written, tested, audited and deployed with Arc Studio, from its CLI. |
| 0:25 | Dashboard, Identity | Verify with EU wallet, scan with Paradym | A real EU test credential, checked by the EU reference verifier. Only yes or no answers go on Arc, as a salted root: I am over 18, my nationality is not EU. |
| 0:50 | Dashboard, Create agent | Signer, 10 per payment, 30 budget, 10 USDC, both attributes; one signature, one transaction | One transaction creates the agent's smart account with my rules, funds it and gives it an ERC-8004 identity I own. |
| 1:10 | Dashboard, then Claude Desktop | Copy agent bundle, paste it: "Here is your Vouch agent." | I hand my agent its pass: its account and the proofs of the attributes I lend it. The key stays out of the chat. |
| 1:20 | Claude Desktop | "What can you buy?" | The assistant only has a few tools. It never holds the key. |
| 1:15 | Claude Desktop, then Shopify admin | "Buy me the Pinot Noir." | Over 18 required, delegated: paid in USDC on Arc in one block, the Shopify order is marked paid with the transaction. |
| 1:40 | Claude Desktop | "Buy the EU travel eSIM." | Refused, MISSING_ATTRIBUTE: the merchant requires EU, my credential says otherwise. No transaction. |
| 1:55 | Claude Desktop | "Get the EU full report for 20 USDC." | Refused, OVER_PER_TX_CAP: my rule says 10 per payment. The contract enforces it, not the assistant. |
| 2:10 | Dashboard, then Claude Desktop | Take back Over 18 (x), then "Buy the Pinot Noir again." | I take the attribute back in one transaction; the same purchase is now refused. |
| 2:30 | Dashboard, then Claude Desktop | Revoke, then "Buy a postcard." | One click and the agent is off: REVOKED. |
| 2:45 | Dashboard, Activity | Restore, show the timeline | Every payment and refusal, with its reason. x402 says how an agent pays; Vouch says whether it may. |

Optional proof for the explorer: `npm run bypass -w @vouch/agent -- 1 --send` sends an authorization straight to USDC,
skipping the facilitator, and the CLI agent's account rejects it on-chain.

Each take spends about 5.5 USDC (wine 4.50, postcard 1). Re-add Over 18 and restore the agent before the next take.
