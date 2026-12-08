'use client'
import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { formatUnits } from 'viem'
import { fetchActivity, type ActivityItem } from '@/lib/activity'
import { txUrl } from '@/lib/chain'
import { cn } from '@/lib/cn'
import { Card, HashChip, Pill, short } from './ui'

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
    <Card title="Activity" aside={offline && <Pill tone="muted">Facilitator offline</Pill>}>
      {!items?.length ? (
        <div className="rounded-[16px] border border-dashed border-line px-5 py-8 text-center">
          <p className="text-[14.5px] font-[650] text-ink">No payments yet.</p>
          <p className="mt-1 text-[13.5px] text-muted">Payments and refusals from your agent show up here as they happen.</p>
        </div>
      ) : (
        <ol className="relative">
          <span aria-hidden="true" className="absolute bottom-4 left-[15.5px] top-4 w-px bg-line" />
          {/* Newest first. Keys count from the oldest, so only a new payment mounts, and only it fades in. */}
          {items.map((a, i) => (
            <ActivityRow key={`${a.time}-${items.length - i}`} item={a} fresh={i === 0} />
          ))}
        </ol>
      )}
    </Card>
  )
}

function ActivityRow({ item, fresh }: { item: ActivityItem; fresh: boolean }) {
  const paid = item.outcome === 'paid'
  // Facilitator logs requirements from untrusted /verify bodies, so a bad row must not crash the render.
  const amount = /^\d+$/.test(String(item.amount)) ? formatUnits(BigInt(item.amount), 6) : '?'
  return (
    <li className={cn('relative grid grid-cols-[32px_1fr_auto] items-start gap-x-3 py-3', fresh && 'motion-safe:animate-[v-fade-in_500ms_var(--ease-out-soft)_both]')}>
      <span
        className={cn('relative grid size-8 place-items-center rounded-full ring-4 ring-surface', paid ? 'text-in' : 'text-alert')}
        style={{ background: `color-mix(in srgb, var(--${paid ? 'in' : 'alert'}) 14%, var(--surface))` }}
      >
        {paid ? <Check className="size-4" strokeWidth={2.6} aria-hidden="true" /> : <X className="size-4" strokeWidth={2.6} aria-hidden="true" />}
      </span>
      <div className="min-w-0 pt-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
          <span className={cn('font-[740]', paid ? 'text-in' : 'text-alert')}>{paid ? 'Paid' : 'Refused'}</span>
          <span className="font-mono text-[12.5px] text-muted">to {short(String(item.payTo ?? ''))}</span>
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {item.reason && (
            <Pill tone="alert" className="font-mono text-[11.5px]">
              {item.reason.replace(/^vouch:/, '')}
            </Pill>
          )}
          {item.tx && <HashChip value={item.tx} href={txUrl(item.tx)} />}
          <span className="tabular text-[12.5px] text-muted">{new Date(item.time).toLocaleTimeString()}</span>
        </div>
      </div>
      <span className={cn('tabular whitespace-nowrap pt-0.5 text-right text-[15px] font-[740]', paid ? 'text-ink' : 'text-muted')}>
        {amount} <span className="text-[12px] font-[600] text-muted">USDC</span>
      </span>
    </li>
  )
}
