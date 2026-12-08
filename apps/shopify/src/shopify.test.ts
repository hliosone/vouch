import { describe, expect, it } from "vitest";
import { fakeShopify, POSTCARD, WINE } from "./fakes.test-util.js";
import { getVariant, parseAttributes } from "./shopify.js";

describe("getVariant", () => {
  it("reads price, title and the vouch.attributes metafield", async () => {
    const { client } = fakeShopify(WINE);
    expect(await getVariant(client, "111")).toEqual({
      id: "111",
      productId: "11",
      title: "Wine, Grand Cru (18+)",
      price: "3.00",
      requiredAttributes: { over18: "true" },
    });
  });

  it("returns no required attributes without a metafield", async () => {
    const { client } = fakeShopify(POSTCARD);
    expect((await getVariant(client, "222")).requiredAttributes).toEqual({});
  });
});

describe("parseAttributes", () => {
  it("keeps string values only", () => {
    expect(parseAttributes('{"over18":"true","n":1}')).toEqual({ over18: "true" });
  });

  it("returns {} on missing or invalid JSON", () => {
    expect(parseAttributes(undefined)).toEqual({});
    expect(parseAttributes("not json")).toEqual({});
    expect(parseAttributes('["over18"]')).toEqual({});
  });
});
