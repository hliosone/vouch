# @vouch/web

Human dashboard for Vouch on Arc Testnet. Next.js 16 (app router), React 19, Tailwind 4, viem with MetaMask.

- `/` landing page.
- `/app` dashboard:
  - Identity: starts an issuer session, shows the EU wallet link as a QR and a deep link, polls until the
    predicate root is attested, then shows over18 and region with the attest tx. Disclosures and leaves are kept
    in localStorage per human address. The birthdate never reaches the browser.
  - Agent: creates an AgentAccount (factory `create` with the delegated leaf hashes), funds it (USDC approve +
    `fund`), registers it on ERC-8004 (`register`, `setMetadata("vouch.account")`, `setAgentId`). Then shows
    balance, spent, budget, status and agent id, a Revoke / Restore toggle and "Copy agent bundle".
  - Activity: polls the facilitator `GET /activity` every 3 s.

## Run

```sh
npm run dev -w @vouch/web     # http://localhost:3000
npm run build -w @vouch/web
```

Needs the issuer (4022) and facilitator (4020) running for the identity and activity cards.

## Env

Read from the root `.env` by `next.config.ts` and exposed through `lib/config.ts`:

| Var | Default |
| --- | --- |
| `NEXT_PUBLIC_ISSUER_URL` | `http://localhost:4022` |
| `NEXT_PUBLIC_FACILITATOR_URL` | `http://localhost:4020` |
| `NEXT_PUBLIC_VOUCH_REGISTRY` | `VOUCH_REGISTRY` |
| `NEXT_PUBLIC_AGENT_FACTORY` | `AGENT_FACTORY` |
| `NEXT_PUBLIC_MERCHANT_ADDRESS` | `MERCHANT_ADDRESS` (default payee) |

No private key is used: every transaction is signed by the connected wallet.
