// Header and footer, after Zecca's landing/site-chrome.tsx. The landing and the dashboard share the header; the
// dashboard puts the network pill and the wallet in its right-hand slot.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Wordmark } from './ui'

const ADDR = 'https://explorer.testnet.arc.io/address/'

export function SiteHeader({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 backdrop-blur-md" style={{ background: 'color-mix(in srgb, var(--paper) 82%, transparent)' }}>
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label="Vouch, home" className="inline-flex min-h-11 shrink-0 items-center rounded-[10px]">
          <Wordmark />
        </Link>
        <div className="flex min-w-0 items-center gap-1 whitespace-nowrap sm:gap-2">{children}</div>
      </div>
    </header>
  )
}

/** Concentric arcs, the section divider. */
export function ArcDivider() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 sm:px-6" aria-hidden="true">
      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-line" />
        <svg viewBox="0 0 64 20" className="h-5 w-16 text-line" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round">
          <path d="M8 19 A 24 24 0 0 1 56 19" />
          <path d="M18 19 A 14 14 0 0 1 46 19" />
          <path d="M27 19 A 5 5 0 0 1 37 19" stroke="var(--accent)" />
        </svg>
        <span className="h-px flex-1 bg-line" />
      </div>
    </div>
  )
}

const FOOTER_LINKS = [
  { href: ADDR + '0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac', label: 'VouchRegistry' },
  { href: ADDR + '0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a', label: 'AgentAccountFactory' },
]

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-[1120px] px-4 pb-12 pt-4 sm:px-6">
      <ArcDivider />
      <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-3">
          <Wordmark />
          <p className="max-w-[44ch] text-[14px] leading-[1.6] text-muted">Arc Testnet only. Contracts built with Arc Studio.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-[14px] font-[620]">
          <a href="/how-it-works.html" className="inline-flex min-h-11 items-center text-muted hover:text-ink">
            How it works
          </a>
          <Link href="/app" className="inline-flex min-h-11 items-center text-muted hover:text-ink">
            Dashboard
          </Link>
          {FOOTER_LINKS.map((l) => (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-muted hover:text-ink">
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  )
}
