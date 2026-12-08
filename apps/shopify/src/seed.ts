// Creates the two demo products if missing and prints their variant ids. Safe to run twice.
import { shopifyFromEnv } from "./env.js";
import type { Shopify } from "./shopify.js";

const DEMO = [
  { title: "Wine, Grand Cru (18+)", price: "3.00", attributes: { over18: "true" } },
  { title: "Postcard", price: "1.00", attributes: null },
];

async function ensureProduct(shopify: Shopify, p: (typeof DEMO)[number]) {
  const found = await shopify(`products.json?title=${encodeURIComponent(p.title)}&fields=id,title,variants`);
  const existing = found.products.find((x: { title: string }) => x.title === p.title);
  if (existing) return { product: existing, created: false };

  const metafields = p.attributes
    ? [{ namespace: "vouch", key: "attributes", type: "json", value: JSON.stringify(p.attributes) }]
    : [];
  const { product } = await shopify("products.json", "POST", {
    product: { title: p.title, status: "active", variants: [{ price: p.price }], metafields },
  });
  return { product, created: true };
}

const shopify = shopifyFromEnv();
for (const p of DEMO) {
  const { product, created } = await ensureProduct(shopify, p);
  console.log(`${created ? "created" : "exists "} ${p.title}: variant ${product.variants[0].id}`);
}
