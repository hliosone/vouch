// Facilitator activity feed (apps/facilitator, port 4020, GET /activity). Shape follows apps/facilitator/src/activity.ts.
import { config } from './config'

export type ActivityItem = {
  time: string
  payer: string
  payTo: string
  amount: string
  outcome: 'paid' | 'refused'
  reason?: string
  tx?: string
  resource?: string
}

/** Newest first. */
export async function fetchActivity(): Promise<ActivityItem[]> {
  const res = await fetch(`${config.facilitatorUrl}/activity`)
  if (!res.ok) throw new Error(`Facilitator: ${res.status}`)
  return res.json() as Promise<ActivityItem[]>
}
