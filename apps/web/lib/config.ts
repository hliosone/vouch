import type { Address } from 'viem'

// Literal process.env.NEXT_PUBLIC_* reads so Next inlines them. Defaults are set in next.config.ts.
export const config = {
  issuerUrl: process.env.NEXT_PUBLIC_ISSUER_URL!,
  facilitatorUrl: process.env.NEXT_PUBLIC_FACILITATOR_URL!,
  registry: (process.env.NEXT_PUBLIC_VOUCH_REGISTRY || undefined) as Address | undefined,
  factory: (process.env.NEXT_PUBLIC_AGENT_FACTORY || undefined) as Address | undefined,
  factoryV2: (process.env.NEXT_PUBLIC_AGENT_FACTORY_V2 || undefined) as Address | undefined,
  merchant: process.env.NEXT_PUBLIC_MERCHANT_ADDRESS ?? '',
}
