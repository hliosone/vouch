// What the dashboard keeps in localStorage, per human address. Disclosures never leave the browser except in a bundle.
import type { Address, Hex } from 'viem'
import type { Disclosure } from '@vouch/core'

export type Identity = { attributes: Record<string, string>; disclosures: Disclosure[]; leaves: Record<string, Hex>; txHash?: Hex; root?: Hex; demo?: boolean }
/** `delegatedKeys`: the attributes the human chose to delegate, kept so a new attestation can be delegated again.
 *  `funded`: the USDC amount the one-transaction setup put in, for the setup checklist. */
export type SavedAgent = { account: Address; signer: Address; agentId?: string; delegatedKeys?: string[]; funded?: string }

const key = (human: Address, what: string) => `vouch:${human.toLowerCase()}:${what}`

function load<T>(human: Address, what: string): T | undefined {
  const raw = localStorage.getItem(key(human, what))
  return raw ? (JSON.parse(raw) as T) : undefined
}

function save(human: Address, what: string, value: unknown) {
  localStorage.setItem(key(human, what), JSON.stringify(value))
}

export const loadIdentity = (human: Address) => load<Identity>(human, 'identity')
export const saveIdentity = (human: Address, v: Identity) => save(human, 'identity', v)
export const loadAgent = (human: Address) => load<SavedAgent>(human, 'agent')
export const saveAgent = (human: Address, v: SavedAgent) => save(human, 'agent', v)
