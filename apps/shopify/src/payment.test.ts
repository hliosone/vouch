import { ARC } from "@vouch/core";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { x402ResourceServer } from "@x402/core/server";
import { beforeAll, describe, expect, it } from "vitest";
import { fakeFacilitator } from "./fakes.test-util.js";
import { buildAccepts, toUnits } from "./payment.js";

const PAY_TO = "0x00000000000000000000000000000000000000aa";

describe("toUnits", () => {
  it("converts a Shopify price to USDC base units", () => {
    expect(toUnits("3.00")).toBe("3000000");
    expect(toUnits("1")).toBe("1000000");
    expect(toUnits("0.10")).toBe("100000");
    expect(toUnits("0.000001")).toBe("1");
  });

  it("rejects a non numeric price", () => {
    expect(() => toUnits("abc")).toThrow();
  });
});

describe("buildAccepts", () => {
  const server = new x402ResourceServer(fakeFacilitator()).register(ARC.network, new ExactEvmScheme());
  beforeAll(() => server.initialize());

  it("builds exact requirements on Arc with the required attributes", async () => {
    const [req] = await buildAccepts(server, { price: "3.00", requiredAttributes: { over18: "true" } }, PAY_TO);
    expect(req).toMatchObject({
      scheme: "exact",
      network: ARC.network,
      asset: ARC.usdc,
      amount: "3000000",
      payTo: PAY_TO,
      extra: { name: "USDC", version: "2", vouch: { requiredAttributes: { over18: "true" } } },
    });
  });

  it("keeps an empty vouch requirement when the product has none", async () => {
    const [req] = await buildAccepts(server, { price: "1.00", requiredAttributes: {} }, PAY_TO);
    expect(req.amount).toBe("1000000");
    expect(req.extra.vouch).toEqual({ requiredAttributes: {} });
  });
});
