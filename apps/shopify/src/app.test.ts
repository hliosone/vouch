import type { AddressInfo } from "node:net";
import { ARC } from "@vouch/core";
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from "@x402/core/http";
import { x402ResourceServer } from "@x402/core/server";
import type { PaymentPayload } from "@x402/core/types";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { fakeFacilitator, fakeShopify, TX, WINE } from "./fakes.test-util.js";

const PAY_TO = "0x00000000000000000000000000000000000000aa";
const facilitator = fakeFacilitator();
const shop = fakeShopify(WINE);
const x402 = new x402ResourceServer(facilitator).register(ARC.network, new ExactEvmScheme());
const app = createApp({ shopify: shop.client, x402, payTo: PAY_TO, dryRun: true });

let base = "";
let server: ReturnType<typeof app.listen>;
beforeAll(() => {
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());

describe("GET /x402/buy", () => {
  it("answers 402 with the variant price and required attributes", async () => {
    const r = await fetch(`${base}/x402/buy?variant=111`);
    expect(r.status).toBe(402);
    const required = decodePaymentRequiredHeader(r.headers.get("PAYMENT-REQUIRED")!);
    expect(await r.json()).toEqual(required);
    expect(required.accepts[0]).toMatchObject({ amount: "3000000", payTo: PAY_TO });
    expect(required.accepts[0].extra.vouch).toEqual({ requiredAttributes: { over18: "true" } });
    expect(required.extensions?.vouch).toEqual({ requiredAttributes: { over18: "true" } });
  });

  it("settles a paid retry and returns the order", async () => {
    const required = decodePaymentRequiredHeader((await fetch(`${base}/x402/buy?variant=111`)).headers.get("PAYMENT-REQUIRED")!);
    const payload: PaymentPayload = { x402Version: 2, accepted: required.accepts[0], payload: {} };
    const r = await fetch(`${base}/x402/buy?variant=111`, {
      headers: { "PAYMENT-SIGNATURE": encodePaymentSignatureHeader(payload) },
    });
    expect(r.status).toBe(200);
    expect(r.headers.get("PAYMENT-RESPONSE")).toBeTruthy();
    expect(await r.json()).toEqual({ order: "DRY-RUN-111", shopifyOrderId: null, transaction: TX });
  });

  it("returns 402 with the facilitator reason when verify fails", async () => {
    const original = facilitator.verify;
    facilitator.verify = async () => ({ isValid: false, invalidReason: "vouch:MISSING_ATTRIBUTE" });
    const required = decodePaymentRequiredHeader((await fetch(`${base}/x402/buy?variant=111`)).headers.get("PAYMENT-REQUIRED")!);
    const payload: PaymentPayload = { x402Version: 2, accepted: required.accepts[0], payload: {} };
    const r = await fetch(`${base}/x402/buy?variant=111`, {
      headers: { "PAYMENT-SIGNATURE": encodePaymentSignatureHeader(payload) },
    });
    facilitator.verify = original;
    expect(r.status).toBe(402);
    expect((await r.json()).error).toBe("vouch:MISSING_ATTRIBUTE");
  });

  it("answers 402 on a malformed payment header", async () => {
    const r = await fetch(`${base}/x402/buy?variant=111`, { headers: { "PAYMENT-SIGNATURE": "not-base64-json" } });
    expect(r.status).toBe(402);
    expect((await r.json()).error).toBe("malformed PAYMENT-SIGNATURE header");
  });

  it("rejects a missing variant id", async () => {
    expect((await fetch(`${base}/x402/buy`)).status).toBe(400);
  });
});
