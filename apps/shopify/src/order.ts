import { ARC } from "@vouch/core";
import type { Shopify } from "./shopify.js";

export function orderNote(tx: string): string {
  return `Paid with USDC on Arc via Vouch\nTx: ${tx}\n${ARC.explorer}/tx/${tx}`;
}

export type PlacedOrder = { order: string; shopifyOrderId: string | null };

/** Draft order for one unit, completed as paid, tx hash on the note and in metafield vouch.tx_hash. */
export async function placeOrder(shopify: Shopify, variantId: string, tx: string, dryRun: boolean): Promise<PlacedOrder> {
  const note = orderNote(tx);
  if (dryRun) {
    console.log(`[shopify][DRY_RUN] would order variant ${variantId}, note: ${JSON.stringify(note)}, vouch.tx_hash=${tx}`);
    return { order: `DRY-RUN-${variantId}`, shopifyOrderId: null };
  }
  const { draft_order } = await shopify("draft_orders.json", "POST", {
    draft_order: { line_items: [{ variant_id: Number(variantId), quantity: 1 }], note },
  });
  const done = await shopify(`draft_orders/${draft_order.id}/complete.json?payment_pending=false`, "PUT");
  const orderId = String(done.draft_order.order_id);
  await shopify(`orders/${orderId}/metafields.json`, "POST", {
    metafield: { namespace: "vouch", key: "tx_hash", type: "single_line_text_field", value: tx },
  });
  const { order } = await shopify(`orders/${orderId}.json?fields=name`);
  return { order: order.name, shopifyOrderId: orderId };
}
