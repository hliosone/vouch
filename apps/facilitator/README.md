# @vouch/facilitator

x402 facilitator for Arc Testnet (`eip155:5042002`, scheme `exact`, USDC EIP-3009) that refuses payments failing the
Vouch checks of SPEC.md "Facilitator":

1. `AgentAccount.check(to, value, validBefore)` is `OK`
2. ERC-8004 identity: `ownerOf(agentId) == account.owner()`, metadata `vouch.account` is the payer, `account.agentId() == agentId`
3. the owner has a live attestation in `VouchRegistry`
4. every attribute in `accepts[].extra.vouch.requiredAttributes` is disclosed, proven against the root and delegated

The checks run in `onBeforeVerify` and `onBeforeSettle` whenever the requirements carry `extra.vouch` or the payload
carries `extensions.vouch`. A refusal comes back as `invalidReason` / `errorReason` = `vouch:<REASON>`. Plain exact
payments go through unchanged.

## Run

```bash
npm start -w @vouch/facilitator   # http://localhost:4020
```

Tests: `npx vitest run apps/facilitator` from the repo root.

## Routes

- `POST /verify`, `POST /settle`, `GET /supported`: as in the reference facilitator
- `GET /activity`: last 200 verify/settle outcomes, newest first (`time, payer, payTo, amount, outcome, reason, tx, resource`), in memory
- `GET /health`: `{ ok, network, signer }`

CORS is open on every route.

## Env (root `.env`)

- `FACILITATOR_PK`: relayer key, pays gas for `transferWithAuthorization`
- `VOUCH_REGISTRY`: VouchRegistry address (without it, Vouch payments are refused)
- `PORT` (default 4020), `ARC_RPC_URL` (optional RPC override)

## Files

- `src/index.ts`: server, signer, hooks
- `src/vouch.ts`: the check, pure over an injected `Reads`
- `src/reads.ts`: `Reads` backed by viem view calls
- `src/activity.ts`: in-memory log
- `src/express.d.ts`: minimal express types, since `@types/express` is not installed

## NOTICE

`src/index.ts` is adapted from [x402-foundation/x402](https://github.com/x402-foundation/x402)
`examples/typescript/facilitator/basic`, licensed under Apache-2.0.
