# @vouch/merchant

Demo x402 v2 resource server on Arc Testnet (`exact`, `eip155:5042002`, USDC). Payments are verified and settled by the
Vouch facilitator, which also enforces the attributes each route requires.

| Route | Price | Requires |
|---|---|---|
| `GET /api/brief` | 5 USDC | `region: "EU"` |
| `GET /api/report` | 20 USDC | `region: "EU"` |
| `GET /health` | free | |

The requirement is in `accepts[].extra.vouch` (authoritative) and mirrored in `PaymentRequired.extensions.vouch`.
Responses are small demo JSON. CORS is open and exposes `PAYMENT-REQUIRED` and `PAYMENT-RESPONSE`.

## Run

```sh
npm start -w @vouch/merchant   # needs the facilitator running
npx vitest run apps/merchant   # tests use a fake facilitator
```

## Env (root `.env`)

- `MERCHANT_ADDRESS`: payTo (required)
- `FACILITATOR_URL`: default `http://localhost:4020`
- `MERCHANT_PORT`: default `4021`

`src/express.d.ts` is a stand-in for `@types/express`, which is not installed. Delete it once it is.
