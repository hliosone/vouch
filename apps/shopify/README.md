# @vouch/shopify

Shopify merchant where an agent buys a product over x402 v2 (`exact`, `eip155:5042002`, USDC on Arc Testnet).
Ported from `bsa-gate/plugins/shopify/server.mjs`: the EIP-3009 web page flow is replaced by x402, Sepolia by Arc.

## Routes

- `GET /x402/buy?variant=<id>`
  - No `PAYMENT-SIGNATURE`: 402 with requirements built from the variant (price in USDC 6 decimals, payTo
    `MERCHANT_ADDRESS`). The product metafield `vouch.attributes` (JSON, e.g. `{"over18":"true"}`) becomes
    `accepts[].extra.vouch.requiredAttributes` (authoritative) and is mirrored in `PaymentRequired.extensions.vouch`.
  - Paid retry: verify and settle through the facilitator, then create a draft order, complete it as paid, set the
    note `Paid with USDC on Arc via Vouch` with the Arc explorer link and the metafield `vouch.tx_hash`. Returns
    `{ order, shopifyOrderId, transaction }`. A facilitator rejection (e.g. `vouch:MISSING_ATTRIBUTE`) answers 402.
- `GET /products`: variants with price and required attributes.
- `GET /health`

CORS is open and exposes `PAYMENT-REQUIRED` and `PAYMENT-RESPONSE`.

## Run

```sh
npm start -w @vouch/shopify          # needs the facilitator running
npx tsx apps/shopify/src/seed.ts     # creates the two demo products if missing, prints variant ids
npx vitest run apps/shopify          # fake Shopify and fake facilitator
```

Seed creates "Wine, Grand Cru (18+)" at 3.00 with `vouch.attributes = {"over18":"true"}` and "Postcard" at 1.00
with no requirement. It is idempotent (matches by title).

## Env (root `.env`)

- `SHOPIFY_SHOP`: e.g. `my-shop.myshopify.com` (required)
- `SHOPIFY_ADMIN_TOKEN`: Admin API token with products and draft orders scopes (required)
- `MERCHANT_ADDRESS`: payTo (required)
- `FACILITATOR_URL`: default `http://localhost:4020`
- `SHOPIFY_PORT`: default `4023`
- `DRY_RUN=true`: skip Shopify writes and log what would be written

`src/express.d.ts` is a stand-in for `@types/express`, which is not installed. Delete it once it is.
