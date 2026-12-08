// Facilitator activity feed (apps/facilitator, port 4020, GET /activity).
import type { Address, Hex } from 'viem'
import { config } from './config'

export type ActivityItem = {
  at: number
  status: 'paid' | 'refused'
  amount: string
  payer?: Address
  payee: Address
  reason?: string
  txHash?: Hex
}

export async function fetchActivity(): Promise<ActivityItem[]> {
  const res = await fetch(`${config.facilitatorUrl}/activity`)
  if (!res.ok) throw new Error(`Facilitator: ${res.status}`)
  return res.json() as Promise<ActivityItem[]>
}
