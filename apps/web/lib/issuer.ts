// Client for the issuer service (apps/issuer, port 4022).
import { leafHash, type Disclosure } from '@vouch/core'
import type { Address, Hex } from 'viem'
import { config } from './config'
import type { Identity } from './store'

export type Session = {
  id: string
  url: string
  status: 'pending' | 'verified' | 'failed'
  attributes?: Record<string, string>
  disclosures?: Disclosure[]
  txHash?: Hex
  error?: string
}

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Issuer: ${res.status} ${await res.text()}`)
  return res.json() as Promise<T>
}

export async function startSession(human: Address): Promise<Session> {
  const res = await fetch(`${config.issuerUrl}/sessions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ human }),
  })
  return json<Session>(res)
}

export async function getSession(id: string): Promise<Session> {
  return json<Session>(await fetch(`${config.issuerUrl}/sessions/${id}`))
}

/** Leaves are recomputed locally, so the dashboard does not trust the issuer for what it delegates. */
export function toIdentity(human: Address, s: Session): Identity {
  const disclosures = s.disclosures ?? []
  const leaves = Object.fromEntries(disclosures.map((d) => [d.key, leafHash(human, d)]))
  const attributes = s.attributes ?? Object.fromEntries(disclosures.map((d) => [d.key, d.value]))
  return { attributes, disclosures, leaves, txHash: s.txHash }
}
