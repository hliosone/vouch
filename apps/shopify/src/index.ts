import { ARC } from "@vouch/core";
import { HTTPFacilitatorClient } from "@x402/core/http";
import { x402ResourceServer } from "@x402/core/server";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { createApp } from "./app.js";
import { need, shopifyFromEnv } from "./env.js";

const port = Number((process.env.PORT || process.env.SHOPIFY_PORT) ?? 4023);
const facilitatorUrl = process.env.FACILITATOR_URL ?? "http://localhost:4020";
const dryRun = process.env.DRY_RUN === "true";

const x402 = new x402ResourceServer(new HTTPFacilitatorClient({ url: facilitatorUrl })).register(
  ARC.network,
  new ExactEvmScheme(),
);
const app = createApp({ shopify: shopifyFromEnv(), x402, payTo: need("MERCHANT_ADDRESS"), dryRun });

// Same as the merchant: wait for the facilitator so the first paid request does not cache a startup failure.
for (let i = 0; i < 60; i++) {
  if (await fetch(`${facilitatorUrl}/supported`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 3000));
}

app.listen(port, () => console.log(`[shopify] :${port} facilitator=${facilitatorUrl} DRY_RUN=${dryRun}`));
