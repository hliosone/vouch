import { ARC, USDC_DOMAIN, VOUCH_EXT, type VouchRequirement } from "@vouch/core";
import type { x402ResourceServer } from "@x402/core/server";
import type { PaymentRequirements } from "@x402/core/types";
import { parseUnits } from "viem";
import type { Variant } from "./shopify.js";

export function toUnits(price: string): string {
  return parseUnits(price, 6).toString();
}

/** x402 exact requirements for one unit of a variant. extra.vouch is authoritative (SPEC.md). */
export function buildAccepts(
  server: x402ResourceServer,
  variant: Pick<Variant, "price" | "requiredAttributes">,
  payTo: string,
): Promise<PaymentRequirements[]> {
  const vouch: VouchRequirement = { requiredAttributes: variant.requiredAttributes };
  return server.buildPaymentRequirements({
    scheme: "exact",
    network: ARC.network,
    payTo,
    price: {
      asset: ARC.usdc,
      amount: toUnits(variant.price),
      extra: { name: USDC_DOMAIN.name, version: USDC_DOMAIN.version },
    },
    extra: { [VOUCH_EXT]: vouch },
  });
}
