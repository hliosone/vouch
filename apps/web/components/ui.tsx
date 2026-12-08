'use client'
// Base pieces adapted from Zecca (components/zecca/bits.tsx, landing/parts.tsx).
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/cn'

const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] px-5 text-[15px] font-[680] transition-[opacity,background-color,border-color] duration-150'
const VARIANT = {
  primary: 'bg-accent text-on-accent hover:opacity-90 disabled:opacity-40',
  secondary: 'border border-line bg-surface text-ink hover:border-ink/30 disabled:opacity-50',
  danger: 'border border-alert/40 bg-surface text-alert hover:bg-alert/5 disabled:opacity-50',
}
type Variant = keyof typeof VARIANT

export function Button({ variant = 'primary', className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={cn(BUTTON, VARIANT[variant], className)} {...rest} />
}

export function LinkButton({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(BUTTON, VARIANT.primary, className)}>
      {children}
    </Link>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return <span className={cn('font-display text-[16px] font-medium uppercase leading-none tracking-[0.22em]', className)}>Vouch</span>
}

export function Card({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-5 sm:p-6', className)}>
      <header className="mb-5 flex items-center justify-between gap-3">
        <h2 className="label-caps text-muted">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-[13px] font-[600] text-muted">
      {label}
      {children}
    </label>
  )
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn('min-h-11 rounded-[12px] border border-line bg-paper px-3 font-mono text-[14px] text-ink outline-none focus:border-accent', props.className)} />
}

/** Label and value on one line. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-4 text-[14px]">
      <span className="text-muted">{label}</span>
      <span className="tabular min-w-0 truncate text-right font-[600]">{children}</span>
    </div>
  )
}

export function short(s: string, head = 6, tail = 4) {
  return s.length <= head + tail + 1 ? s : `${s.slice(0, head)}...${s.slice(-tail)}`
}

/** A hash or address in monospace with a copy button and an optional explorer link. */
export function HashChip({ value, href }: { value: string; href?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(value).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface py-0.5 pl-3 pr-1 font-mono text-[12.5px]" title={value}>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:decoration-ink">
          {short(value)}
        </a>
      ) : (
        short(value)
      )}
      <button type="button" onClick={copy} aria-label={`Copy ${value}`} className="grid size-7 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink">
        {copied ? <Check className="size-3.5 text-in" /> : <Copy className="size-3.5" />}
      </button>
    </span>
  )
}

/** Status line under an action: muted while working, green when done, red on error. */
export function Status({ text, tone }: { text?: string; tone?: 'ok' | 'error' | 'busy' }) {
  if (!text) return null
  const color = tone === 'ok' ? 'text-in' : tone === 'error' ? 'text-alert' : 'text-muted'
  return <p className={cn('text-[13px] break-words', color)}>{text}</p>
}
