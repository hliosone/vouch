import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnvConfig } from '@next/env'
import type { NextConfig } from 'next'

// One .env for the whole monorepo: load the root one, then expose only public values to the browser.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
loadEnvConfig(root)
const env = process.env

const config: NextConfig = {
  transpilePackages: ['@vouch/core'],
  reactStrictMode: true,
  devIndicators: false,
  turbopack: { root },
  env: {
    NEXT_PUBLIC_ISSUER_URL: env.NEXT_PUBLIC_ISSUER_URL || 'http://localhost:4022',
    NEXT_PUBLIC_FACILITATOR_URL: env.NEXT_PUBLIC_FACILITATOR_URL || 'http://localhost:4020',
    NEXT_PUBLIC_VOUCH_REGISTRY: env.NEXT_PUBLIC_VOUCH_REGISTRY || env.VOUCH_REGISTRY || '',
    NEXT_PUBLIC_AGENT_FACTORY: env.NEXT_PUBLIC_AGENT_FACTORY || env.AGENT_FACTORY || '',
    NEXT_PUBLIC_AGENT_FACTORY_V2: env.NEXT_PUBLIC_AGENT_FACTORY_V2 || env.AGENT_FACTORY_V2 || '',
    NEXT_PUBLIC_MERCHANT_ADDRESS: env.NEXT_PUBLIC_MERCHANT_ADDRESS || env.MERCHANT_ADDRESS || '',
  },
}
export default config
