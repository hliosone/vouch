// Thin Shopify Admin REST client and the catalog reads Vouch needs.
export const API_VERSION = "2026-01";

export type Shopify = (path: string, method?: string, body?: unknown) => Promise<any>;

export function shopifyClient(shop: string, token: string): Shopify {
  return async (path, method = "GET", body) => {
    const r = await fetch(`https://${shop}/admin/api/${API_VERSION}/${path}`, {
      method,
      headers: { "X-Shopify-Access-Token": token, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    if (!r.ok) throw new Error(`Shopify ${method} ${path} -> ${r.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : {};
  };
}

export type Variant = {
  id: string;
  productId: string;
  title: string;
  price: string;
  requiredAttributes: Record<string, string>;
};

/** Metafield vouch.attributes, e.g. {"over18":"true"}. Anything malformed means no requirement. */
export function parseAttributes(value: string | undefined): Record<string, string> {
  try {
    const v = JSON.parse(value ?? "");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "string")) as Record<string, string>;
  } catch {
    return {};
  }
}

async function requiredAttributes(shopify: Shopify, productId: string) {
  const { metafields = [] } = await shopify(`products/${productId}/metafields.json?namespace=vouch`);
  return parseAttributes(metafields.find((m: { key: string }) => m.key === "attributes")?.value);
}

export async function getVariant(shopify: Shopify, id: string): Promise<Variant> {
  const { variant } = await shopify(`variants/${id}.json`);
  const productId = String(variant.product_id);
  const [{ product }, attrs] = await Promise.all([
    shopify(`products/${productId}.json?fields=title`),
    requiredAttributes(shopify, productId),
  ]);
  return { id: String(variant.id), productId, title: product.title, price: variant.price, requiredAttributes: attrs };
}

export async function listVariants(shopify: Shopify): Promise<Variant[]> {
  const { products } = await shopify("products.json?limit=50&fields=id,title,variants");
  const lists = await Promise.all(
    products.map(async (p: { id: number; title: string; variants: { id: number; price: string }[] }) => {
      const attrs = await requiredAttributes(shopify, String(p.id));
      return p.variants.map((v) => ({
        id: String(v.id),
        productId: String(p.id),
        title: p.title,
        price: v.price,
        requiredAttributes: attrs,
      }));
    }),
  );
  return lists.flat();
}
