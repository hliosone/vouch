import { describe, expect, it } from "vitest";
import { fakeShopify, TX } from "./fakes.test-util.js";
import { orderNote, placeOrder } from "./order.js";

describe("orderNote", () => {
  it("names Vouch and links the Arc explorer", () => {
    expect(orderNote(TX)).toBe(
      `Paid with USDC on Arc via Vouch\nTx: ${TX}\nhttps://explorer.testnet.arc.io/tx/${TX}`,
    );
  });
});

describe("placeOrder", () => {
  it("creates, completes and tags the order", async () => {
    const { client, calls } = fakeShopify({
      "draft_orders.json": { draft_order: { id: 5 } },
      "draft_orders/5/complete.json": { draft_order: { id: 5, order_id: 77 } },
      "orders/77.json": { order: { id: 77, name: "#1001" } },
      "orders/77/metafields.json": { metafield: {} },
    });
    expect(await placeOrder(client, "111", TX, false)).toEqual({ order: "#1001", shopifyOrderId: "77" });
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST draft_orders.json",
      "PUT draft_orders/5/complete.json?payment_pending=false",
      "POST orders/77/metafields.json",
      "GET orders/77.json?fields=name",
    ]);
    expect(calls[0].body).toEqual({
      draft_order: { line_items: [{ variant_id: 111, quantity: 1 }], note: orderNote(TX) },
    });
    expect(calls[2].body).toEqual({
      metafield: { namespace: "vouch", key: "tx_hash", type: "single_line_text_field", value: TX },
    });
  });

  it("writes nothing in dry run", async () => {
    const { client, calls } = fakeShopify({});
    const out = await placeOrder(client, "111", TX, true);
    expect(out.shopifyOrderId).toBeNull();
    expect(calls).toEqual([]);
  });
});
