# Deploy on Railway

One Railway project, five services, all built from this repository (root directory `/`, npm workspaces).
Contracts are already on Arc Testnet; nothing on-chain is redeployed.

| Service | Start command | Variables |
|---|---|---|
| facilitator | `npm run start -w @vouch/facilitator` | `FACILITATOR_PK`, `VOUCH_REGISTRY`, `AGENT_FACTORY`, `AGENT_FACTORY_V2` |
| issuer | `npm run start -w @vouch/issuer` | `ISSUER_PK`, `VOUCH_REGISTRY`, `IDENTITY_MODE=live` (a demo identity stays available, `ALLOW_DEMO=false` turns it off), `WALLET_SCHEME` (`openid4vp` for Paradym), `EUDIW_EXTRA_ISSUER_CA` (CA of the test PID issuer) |
| merchant | `npm run start -w @vouch/merchant` | `MERCHANT_ADDRESS`, `FACILITATOR_URL` |
| shopify | `npm run start -w @vouch/shopify` | `MERCHANT_ADDRESS`, `FACILITATOR_URL`, `SHOPIFY_SHOP`, `SHOPIFY_ADMIN_TOKEN` |
| web | build `npm run build -w @vouch/web`, start `npm run start -w @vouch/web` | `NEXT_PUBLIC_ISSUER_URL`, `NEXT_PUBLIC_FACILITATOR_URL`, `NEXT_PUBLIC_VOUCH_REGISTRY`, `NEXT_PUBLIC_AGENT_FACTORY`, `NEXT_PUBLIC_AGENT_FACTORY_V2`, `NEXT_PUBLIC_MERCHANT_ADDRESS` |

Every service builds from the root `Dockerfile` and reads `PORT` from Railway. Set `APP` on each service to its name
(`facilitator`, `issuer`, `merchant`, `shopify`, `web`); the web image is built with the `NEXT_PUBLIC_*` values as build
arguments. Merchant and shopify wait for the facilitator's `/supported` before serving.

Live deployment: web https://web-production-8134e2cc.up.railway.app, facilitator
https://facilitator-production-f6f66aa3.up.railway.app, issuer https://issuer-production-53c21eef.up.railway.app,
merchant https://merchant-production-6a02263d.up.railway.app, shopify https://shopify-production-7aafdf00.up.railway.app.

## Order

1. Create the project and the facilitator service, set its variables, generate a public domain. Check `/health`.
2. Issuer, same way. Check `/health` shows the mode.
3. Merchant and shopify with `FACILITATOR_URL` = the facilitator's public URL. Check `/health` on both.
4. Web with the `NEXT_PUBLIC_*` values pointing at the public issuer and facilitator URLs. These are read at build
   time: redeploy the web service after changing them.
5. Run the CLI flow from a laptop against the public URLs (`MERCHANT_URL`, `SHOP_URL` for `scripts/demo.sh`,
   `ISSUER_URL` for setup).

## Test PID issuer (optional)

For judges who want a real EUDI flow without an EU PID: `npx tsx scripts/test-pid-issuer/issuer.ts` serves a form that
issues a test PID to a wallet such as Paradym, through a cloudflared tunnel, and prints the base64 CA to put in the
issuer's `EUDIW_EXTRA_ISSUER_CA`. Its CA is created once in `.run/test-issuer`.

## Notes

- Private keys live only in Railway variables and the local `.env`. Never in the repo.
- The facilitator saves its activity log to `ACTIVITY_FILE` (default `.vouch/activity.json`). Railway disks are
  ephemeral, so the feed restarts empty after a redeploy unless a volume is mounted there.
- The facilitator pays settlement gas in USDC: keep about 1 USDC on `FACILITATOR_ADDRESS`. The issuer pays for each
  attestation: keep about 0.5 USDC on `ISSUER_ADDRESS`.
