// Client for the issuer service (apps/issuer, port 4022). Shapes follow apps/issuer/src/sessions.ts.
import { attestationMessage, leafHash, registryAbi, type Disclosure } from '@vouch/core'
import type { Address, Hex } from 'viem'
import { publicClient, wallet } from './chain'
import { config } from './config'
import type { Identity } from './store'

export type Started = { id: string; link: string; mode: 'live' | 'mock' }

export type SessionView =
  | { state: 'pending' }
  | { state: 'verified'; root: Hex; disclosures: Disclosure[]; leaves: Record<string, Hex>; attestTx: Hex }
  | { state: 'rejected' | 'error'; cause: string }

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`Issuer: ${res.status} ${await res.text()}`)
  return res.json() as Promise<T>
}

/** The issuer only attests an address whose owner signs the attestation message. */
/** `demo` asks for the labelled demo identity, for people without an EUDI wallet. */
export async function startSession(human: Address, demo = false, onStep?: (i: number) => void): Promise<Started> {
  const issuedAt = Math.floor(Date.now() / 1000)
  onStep?.(0)
  const signature = await wallet().signMessage({ account: human, message: attestationMessage(human, issuedAt) })
  const res = await fetch(`${config.issuerUrl}/sessions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ human, issuedAt, signature, ...(demo ? { mode: 'demo' } : {}) }),
  })
  return json<Started>(res)
}

export async function getSession(id: string): Promise<SessionView> {
  return json<SessionView>(await fetch(`${config.issuerUrl}/sessions/${id}`))
}

/** Leaves are recomputed locally, so the dashboard does not trust the issuer for what it delegates. */
export function toIdentity(human: Address, s: Extract<SessionView, { state: 'verified' }>, demo = false): Identity {
  const leaves = Object.fromEntries(s.disclosures.map((d) => [d.key, leafHash(human, d)]))
  const attributes = Object.fromEntries(s.disclosures.map((d) => [d.key, d.value]))
  return { attributes, disclosures: s.disclosures, leaves, txHash: s.attestTx, root: s.root, demo }
}

/** The saved disclosures only prove something while their root is the human's current, valid attestation on-chain. */
export async function attestationCurrent(human: Address, root: Hex | undefined): Promise<boolean> {
  if (!config.registry || !root) return false
  const [onchain, expiresAt, revoked] = await publicClient.readContract({ address: config.registry, abi: registryAbi, functionName: 'attestationOf', args: [human] })
  return onchain === root && !revoked && expiresAt > BigInt(Math.floor(Date.now() / 1000))
}
