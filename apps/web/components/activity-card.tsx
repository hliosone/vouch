'use client'
import { useEffect, useState } from 'react'
import { formatUnits } from 'viem'
import { fetchActivity, type ActivityItem } from '@/lib/activity'
import { txUrl } from '@/lib/chain'
import { cn } from '@/lib/cn'
import { Card, HashChip, short } from './ui'

export function ActivityCard() {
  const [items, setItems] = useState<ActivityItem[]>()
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    const poll = () =>
      fetchActivity()
        .then((list) => {
          setItems(list)
          setOffline(false)
        })
        .catch(() => setOffline(true))
    poll()
    const timer = setInterval(poll, 3000)
    return () => clearInterval(timer)
  }, [])

  return (
    <Card title="Activity" aside={offline && <span className="text-[13px] text-muted">Facilitator offline</span>}>
      {!items?.length ? (
        <p className="text-[14px] text-muted">No payments yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((a, i) => (
            <ActivityRow key={`${a.time}-${i}`} item={a} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const paid = item.outcome === 'paid'
  // Facilitator logs requirements from untrusted /verify bodies, so a bad row must not crash the render.
  const amount = /^\d+$/.test(String(item.amount)) ? formatUnits(BigInt(item.amount), 6) : '?'
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-[14px]">
      <span className={cn('w-16 font-[700]', paid ? 'text-in' : 'text-alert')}>{paid ? 'Paid' : 'Refused'}</span>
      <span className="tabular w-28 font-[650]">{amount} USDC</span>
      <span className="font-mono text-[13px] text-muted">to {short(String(item.payTo ?? ''))}</span>
      {item.reason && <span className="font-mono text-[12.5px] text-alert">{item.reason.replace(/^vouch:/, '')}</span>}
      <span className="ml-auto flex items-center gap-3">
        {item.tx && <HashChip value={item.tx} href={txUrl(item.tx)} />}
        <span className="tabular text-[12.5px] text-muted">{new Date(item.time).toLocaleTimeString()}</span>
      </span>
    </li>
  )
}
