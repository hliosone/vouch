import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { shopifyClient } from "./shopify.js";

config({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env"), quiet: true });

export function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}

export const shopifyFromEnv = () => shopifyClient(need("SHOPIFY_SHOP"), need("SHOPIFY_ADMIN_TOKEN"));
