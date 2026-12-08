import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { createApp } from "./app.js";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const payTo = process.env.MERCHANT_ADDRESS;
if (!payTo) throw new Error("MERCHANT_ADDRESS is not set");

const url = process.env.FACILITATOR_URL ?? "http://localhost:4020";
const port = Number((process.env.PORT || process.env.MERCHANT_PORT) ?? 4021);

// x402 loads the facilitator's supported kinds once, on the first paid request, and keeps a failure.
// When services start together the facilitator may not be up yet, so wait for it first.
for (let i = 0; i < 60; i++) {
  if (await fetch(`${url}/supported`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 3000));
}

createApp(new HTTPFacilitatorClient({ url }), payTo).listen(port, () => {
  console.log(`merchant on http://localhost:${port}, payTo ${payTo}, facilitator ${url}`);
});
