import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ARC } from "@vouch/core";
import type { FacilitatorClient } from "@x402/core/server";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { createApp } from "./app.js";

const PAY_TO = "0x1111111111111111111111111111111111111111";

// Only getSupported is reached when no payment header is sent.
const fakeFacilitator: FacilitatorClient = {
  getSupported: async () => ({
    kinds: [{ x402Version: 2, scheme: "exact", network: ARC.network }],
    extensions: [],
    signers: {},
  }),
  verify: async () => ({ isValid: false, invalidReason: "unused" }),
  settle: async () => ({ success: false, transaction: "", network: ARC.network }),
};

let base = "";
let close = () => {};

beforeAll(async () => {
  const server = createApp(fakeFacilitator, PAY_TO).listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => close());

async function paymentRequired(path: string) {
  const res = await fetch(base + path, { headers: { accept: "application/json" } });
  expect(res.status).toBe(402);
  return decodePaymentRequiredHeader(res.headers.get("payment-required")!);
}

describe("merchant", () => {
  it("serves /health without payment", async () => {
    const res = await fetch(base + "/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("asks 5 USDC on Arc for /api/brief with the vouch requirement in accepts and extensions", async () => {
    const pr = await paymentRequired("/api/brief");
    const [a] = pr.accepts;
    expect(a).toMatchObject({
      scheme: "exact",
      network: ARC.network,
      asset: ARC.usdc,
      amount: "5000000",
      payTo: PAY_TO,
      extra: { name: "USDC", version: "2", vouch: { requiredAttributes: { region: "EU" } } },
    });
    expect(pr.extensions?.vouch).toEqual({ requiredAttributes: { region: "EU" } });
  });

  it("asks 20 USDC for /api/report", async () => {
    const pr = await paymentRequired("/api/report");
    expect(pr.accepts[0].amount).toBe("20000000");
  });
});
