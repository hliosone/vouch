'use client'
// Base pieces adapted from Zecca (components/zecca/bits.tsx, landing/parts.tsx).
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Check, Copy, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] px-5 text-[15px] font-[680] transition-[opacity,background-color,border-color,box-shadow] duration-150'
const VARIANT = {
  primary: 'bg-accent text-on-accent shadow-[0_8px_20px_-10px_color-mix(in_srgb,var(--accent)_70%,transparent)] hover:opacity-90 disabled:opacity-40 disabled:shadow-none',
  secondary: 'border border-line bg-surface text-ink hover:border-ink/30 disabled:opacity-50',
  danger: 'border border-alert/40 bg-surface text-alert hover:bg-alert/5 disabled:opacity-50',
}
type Variant = keyof typeof VARIANT

export function Button({ variant = 'primary', className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={cn(BUTTON, VARIANT[variant], className)} {...rest} />
}

export function LinkButton({ href, variant = 'primary', className, children }: { href: string; variant?: 'primary' | 'secondary'; className?: string; children: ReactNode }) {
  // Static pages in public/ are not routes: a plain link loads them.
  if (href.endsWith('.html'))
    return (
      <a href={href} className={cn(BUTTON, VARIANT[variant], className)}>
        {children}
      </a>
    )
  return (
    <Link href={href} className={cn(BUTTON, VARIANT[variant], className)}>
      {children}
    </Link>
  )
}

/** The mark: an arc over a check. The arc is Arc, the check is the vouch. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('size-[22px] shrink-0', className)} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 17 A 9 9 0 0 1 21 17" stroke="var(--accent)" strokeWidth={1.8} />
      <path d="M7.5 15.5 L 10.8 18.8 L 16.8 11.6" stroke="currentColor" strokeWidth={2.2} />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-ink', className)}>
      <Mark />
      <span className="font-display text-[15px] font-medium uppercase leading-none tracking-[0.24em]">Vouch</span>
    </span>
  )
}

export function Card({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-[22px] border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6', className)}>
      <header className="mb-5 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-[17px] font-[740] tracking-[-0.01em] text-ink">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

const TINT = { accent: 'accent', in: 'in', alert: 'alert', muted: 'muted' } as const
export type Tone = keyof typeof TINT

/** A soft tinted pill: status, attribute, reason. */
export function Pill({ tone = 'muted', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  const color = { accent: 'text-accent', in: 'text-in', alert: 'text-alert', muted: 'text-ink/75' }[tone]
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-[680] leading-none', color, className)}
      style={{ background: `color-mix(in srgb, var(--${TINT[tone]}) ${tone === 'muted' ? 10 : 12}%, transparent)` }}
    >
      {children}
    </span>
  )
}

/** Where everything runs: Arc Testnet, with a live dot. */
export function NetworkPill({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3 text-[12.5px] font-[650] text-ink', className)}>
      <span className="relative grid size-2 place-items-center" aria-hidden="true">
        <span className="absolute size-2 rounded-full bg-in motion-safe:animate-[v-pulse_2.4s_ease-in-out_infinite]" />
        <span className="size-1.5 rounded-full bg-in" />
      </span>
      {/* Compact: the dot only below sm, the name stays for screen readers. */}
      <span className={cn(compact && 'max-sm:sr-only')}>Arc Testnet</span>
    </span>
  )
}

export function Field({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5 text-[13px] font-[650] text-muted', className)}>
      <span className="flex items-baseline justify-between gap-2">
        {label}
        {hint && <span className="text-[12px] font-[550] text-muted/80">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        'min-h-11 min-w-0 rounded-[12px] border border-line bg-paper px-3 font-mono text-[14px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted/60 focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_18%,transparent)]',
        props.className,
      )}
    />
  )
}

/** Label and value on one line. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 text-[14px]">
      <span className="text-muted">{label}</span>
      <span className="tabular min-w-0 truncate text-right font-[650]">{children}</span>
    </div>
  )
}

export function short(s: string, head = 6, tail = 4) {
  return s.length <= head + tail + 1 ? s : `${s.slice(0, head)}...${s.slice(-tail)}`
}

/** A hash or address in monospace with a copy button and an optional explorer link. */
export function HashChip({ value, href, className }: { value: string; href?: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(value).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-surface py-0.5 pl-3 pr-1 font-mono text-[12.5px] text-ink', className)} title={value}>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="whitespace-nowrap underline decoration-line underline-offset-2 hover:decoration-ink">
          {short(value)}
        </a>
      ) : (
        <span className="whitespace-nowrap">{short(value)}</span>
      )}
      <button type="button" onClick={copy} aria-label={`Copy ${value}`} className="grid size-7 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink">
        {copied ? <Check className="size-3.5 text-in" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  )
}

/** Status line under an action: muted while working, green when done, red on error. */
export function Status({ text, tone }: { text?: string; tone?: 'ok' | 'error' | 'busy' }) {
  if (!text) return null
  const color = tone === 'ok' ? 'text-in' : tone === 'error' ? 'text-alert' : 'text-muted'
  return (
    <p className={cn('flex items-start gap-1.5 break-words text-[13px] font-[550]', color)} role={tone === 'error' ? 'alert' : 'status'}>
      {tone === 'busy' && <Loader2 className="mt-[1px] size-3.5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />}
      {tone === 'ok' && <Check className="mt-[1px] size-3.5 shrink-0" strokeWidth={2.6} aria-hidden="true" />}
      <span className="min-w-0">{text}</span>
    </p>
  )
}
