// The hero's moving part: one x402 payment, left to right. The agent meets a 402, Vouch checks identity, attributes
// and policy, and the payment settles on Arc. CSS only (globals.css, .x402-*); with reduced motion it shows the end state.
import type { CSSProperties } from 'react'
import { BadgeCheck, Bot, Check, ScrollText, Tags, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

type Node = { label: string; icon?: LucideIcon; text?: string; on: string }

const NODES: Node[] = [
  { label: 'Agent', icon: Bot, on: 'var(--accent)' },
  { label: '402', text: '402', on: 'var(--ink)' },
  { label: 'Identity', icon: BadgeCheck, on: 'var(--in)' },
  { label: 'Attributes', icon: Tags, on: 'var(--in)' },
  { label: 'Policy', icon: ScrollText, on: 'var(--in)' },
  { label: 'Arc', on: 'var(--accent)' },
]

function ArcGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <path d="M4 18 A 8 8 0 0 1 20 18" />
      <path d="M8.5 18 A 3.5 3.5 0 0 1 15.5 18" />
    </svg>
  )
}

export function X402Strip({ className }: { className?: string }) {
  return (
    <figure className={cn('rounded-[20px] border border-line bg-surface p-4 shadow-[var(--shadow-float)] sm:p-5', className)}>
      <figcaption className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-[720] text-ink">x402 payment</span>
        <span className="tabular text-[13px] font-[700] text-ink">
          5.00 <span className="font-[600] text-muted">USDC</span>
        </span>
      </figcaption>

      <div className="relative mt-5">
        {/* The track runs between the first and the last node centre. */}
        <div className="absolute left-[calc(100%/12)] right-[calc(100%/12)] top-[17px] h-[2px] rounded-full bg-line" aria-hidden="true">
          <div className="x402-track h-full rounded-full bg-accent" />
        </div>
        <ol className="relative grid grid-cols-6">
          {NODES.map((n, i) => (
            <li key={n.label} className="flex flex-col items-center gap-2">
              <span
                className="x402-node grid size-9 place-items-center rounded-full border-[1.5px] text-[11px] font-[800]"
                style={{ '--i': i, '--node-on': n.on, background: n.on, borderColor: n.on, color: 'var(--on-accent)' } as CSSProperties}
              >
                {n.icon ? <n.icon className="size-[17px]" strokeWidth={1.9} aria-hidden="true" /> : n.text ?? <ArcGlyph />}
              </span>
              <span className="text-[10.5px] font-[650] text-muted sm:text-[11.5px]">{n.label}</span>
            </li>
          ))}
        </ol>
        <div className="mt-2 grid grid-cols-6">
          <div className="col-span-3 col-start-3 flex flex-col items-center gap-1">
            <span className="h-2 w-[calc(100%-16px)] rounded-b-[6px] border-x border-b border-line" aria-hidden="true" />
            <span className="text-[11px] font-[650] text-muted">Checked by Vouch</span>
          </div>
        </div>
      </div>

      <div className="relative mt-3">
        <p className="x402-wait absolute inset-0 flex items-center gap-2 rounded-[12px] border border-dashed border-line px-3 text-[13px] font-[650] text-muted" aria-hidden="true">
          <span className="size-1.5 rounded-full bg-accent motion-safe:animate-[v-pulse_1.2s_ease-in-out_infinite]" />
          Checking before it pays
        </p>
        <p className="x402-paid flex items-center gap-2 rounded-[12px] px-3 py-2.5 text-[13px] font-[700] text-in" style={{ background: 'color-mix(in srgb, var(--in) 11%, transparent)' }}>
          <Check className="size-4 shrink-0" strokeWidth={2.6} aria-hidden="true" />
          Paid on Arc
          <span className="ml-auto font-mono text-[12px] font-[500] text-muted">0xb977...a4f5</span>
        </p>
      </div>
    </figure>
  )
}
