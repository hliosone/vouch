# @vouch/issuer

EUDI verification and attestation service (port 4022).

A human presents an EUDI PID (birthdate and nationality only, no names). The service derives two predicates,
`over18` (`true`/`false`) and `region` (`EU`/`NON_EU`), drops the presentation, builds the salted attribute tree
with `buildAttributeTree` from `@vouch/core` and writes `VouchRegistry.attest(human, root, now + 30 days)` signed
with the issuer key. No personal data is logged, stored or returned.

## Modes

- `IDENTITY_MODE=mock` (default): DEMO. Every session is verified 3 s after creation with a fixed test identity
  (adult, FR). No wallet needed. The attestation is still written on chain.
- `IDENTITY_MODE=live`: public EU reference verifier `https://verifier-backend.eudiw.dev` (DCQL request, EU test
  PID CAs). Scan the returned `link` with the EUDI reference wallet.

## Run

```sh
npm start -w @vouch/issuer
```

## HTTP

- `POST /sessions { human }` -> `{ id, link, mode }`
- `GET /sessions/:id` -> `{ state: "pending" }` | `{ state: "verified", root, disclosures, leaves, attestTx }` |
  `{ state: "rejected" | "error", cause }`. Sessions are in memory and expire after 10 minutes.
- `GET /health` -> `{ ok, mode }`

CORS is open.

## Env (root `.env`)

- `ISSUER_PK`: issuer key, must be the `issuer` of the registry
- `VOUCH_REGISTRY`: VouchRegistry address
- `IDENTITY_MODE`: `mock` (default) or `live`
- `EUDI_VERIFIER_URL`: optional override of the verifier backend
- `ARC_RPC_URL`: optional RPC override
- `PORT`: optional, default 4022

## Tests

```sh
npx vitest run apps/issuer
npx tsc -p apps/issuer --noEmit
```
