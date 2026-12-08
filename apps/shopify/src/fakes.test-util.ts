import { ARC } from "@vouch/core";
import type { FacilitatorClient } from "@x402/core/server";
import type { Shopify } from "./shopify.js";

export type Call = { path: string; method: string; body?: unknown };

/** Shopify Admin fake: answers by path prefix and records every call. */
export function fakeShopify(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  const client: Shopify = async (path, method = "GET", body) => {
    calls.push({ path, method, body });
    const key = Object.keys(routes).find((k) => path.startsWith(k));
    if (!key) throw new Error(`no fake for ${method} ${path}`);
    return routes[key];
  };
  return { client, calls };
}

export const WINE = {
  "variants/111.json": { variant: { id: 111, product_id: 11, price: "3.00" } },
  "products/11.json": { product: { title: "Wine, Grand Cru (18+)" } },
  "products/11/metafields.json": {
    metafields: [{ namespace: "vouch", key: "attributes", value: '{"over18":"true"}' }],
  },
};

export const POSTCARD = {
  "variants/222.json": { variant: { id: 222, product_id: 22, price: "1.00" } },
  "products/22.json": { product: { title: "Postcard" } },
  "products/22/metafields.json": { metafields: [] },
};

export const TX = "0x" + "ab".repeat(32);

export function fakeFacilitator(): FacilitatorClient {
  return {
    getSupported: async () => ({
      kinds: [{ x402Version: 2, scheme: "exact", network: ARC.network }],
      extensions: [],
      signers: {},
    }),
    verify: async () => ({ isValid: true, payer: "0x0000000000000000000000000000000000000001" }),
    settle: async () => ({ success: true, transaction: TX, network: ARC.network }),
  };
}
