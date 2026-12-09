import type { ReactNode } from 'react'
import { ShopifySection } from '@/components/shopify-section'
import { BadgeCheck, Check, ExternalLink, ScrollText, Tags, X, type LucideIcon } from 'lucide-react'
import { AgentPass } from '@/components/agent-pass'
import { ArcDivider, SiteFooter, SiteHeader } from '@/components/site-chrome'
import { LinkButton, NetworkPill, Pill } from '@/components/ui'
import { X402Strip } from '@/components/x402-strip'
import { cn } from '@/lib/cn'

const TX = 'https://explorer.testnet.arc.io/tx/'

// The three checks of the hero strip, in the same order, each with what it looks like.
const POINTS: { icon: LucideIcon; check: string; title: string; text: string; demo: ReactNode }[] = [
  {
    icon: BadgeCheck,
    check: 'Identity',
    title: 'Verified human',
    text: 'An EU digital identity wallet proves attributes like Over 18 and EU region. Only yes or no predicates go on-chain, as a salted root, never the birth date or the country.',
    demo: (
      <>
        <Pill tone="in">
          <Check className="size-3" strokeWidth={2.8} aria-hidden="true" />
          Over 18
        </Pill>
        <Pill tone="in">
          <Check className="size-3" strokeWidth={2.8} aria-hidden="true" />
          EU region
        </Pill>
        <span className="font-mono text-[12px] text-muted">root 0x9f2c...e41a</span>
      </>
    ),
  },
  {
    icon: Tags,
    check: 'Attributes',
    title: 'Merchant requirements',
    text: 'Each merchant chooses what it requires in its x402 402: Over 18 for age-restricted goods, EU region for EU-only services. The facilitator only settles for an agent that holds them.',
    demo: (
      <>
        <span className="font-mono text-[12px] font-[600] text-ink">402</span>
        <span className="text-[12.5px] text-muted">requires</span>
        <Pill tone="accent">Over 18</Pill>
      </>
    ),
  },
  {
    icon: ScrollText,
    check: 'Policy',
    title: 'Policy on-chain',
    text: 'The agent pays from its own smart account. Cap per payment, budget, payees, expiry and revocation are checked by the contract.',
    demo: (
      <>
        <Pill>10 USDC per payment</Pill>
        <Pill>30 USDC budget</Pill>
        <Pill>24 h</Pill>
      </>
    ),
  },
]

const STEPS = [
  ['Verify', 'An EU identity wallet presents its PID over OpenID4VP. The issuer keeps yes or no predicates (Over 18, EU region) and anchors a salted root in VouchRegistry.'],
  ['Vouch', 'One transaction creates the agent smart account with its spending policy, funds it, and gives it an ERC-8004 identity owned by the human.'],
  ['Pay', 'The agent answers a 402 with a standard EIP-3009 authorization. The facilitator checks identity and attributes; USDC asks the account (ERC-1271) to check the policy.'],
  ['Refuse', 'Over the cap, missing attribute, revoked: refused with the exact reason. Even a direct call to USDC that skips the facilitator reverts.'],
]

const LIVE: { step: string; result: string; ok: boolean; tx?: string }[] = [
  { step: 'Pay 5 USDC for an API that requires EU region', result: 'Paid', ok: true, tx: '0xb977de1a42c14d27a84c5d882e0250f4f532bbf446f550fa818d69160715a4f5' },
  { step: 'Pay 20 USDC with a 10 USDC cap', result: 'OVER_PER_TX_CAP', ok: false },
  { step: 'Buy 18+ wine on Shopify, agent without Over 18', result: 'MISSING_ATTRIBUTE', ok: false },
  { step: 'Buy the same wine, delegated agent', result: 'Paid, order #1011', ok: true, tx: '0xe44fae66bf75c6861607b4c3f2d09b11781c3566e0a137fbc88a38011e62a637' },
  { step: 'Pay after the human revoked the agent', result: 'REVOKED', ok: false },
  { step: 'Call USDC directly, no facilitator', result: 'Reverted on-chain', ok: false, tx: '0xaeb866c4fccee02a4bffe03f64a517c5dc83ded261eb5fdee7ff31d2efc2da5f' },
]

const short = (h: string) => `${h.slice(0, 6)}...${h.slice(-4)}`

function Section({ id, title, intro, children, className }: { id: string; title: string; intro?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('mx-auto w-full max-w-[1120px] scroll-mt-16 px-4 py-16 sm:px-6 md:py-24', className)}>
      <h2 id={`${id}-title`} className="max-w-[24ch] text-[30px] font-[740] leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
        {title}
      </h2>
      {intro && <p className="mt-4 max-w-[60ch] text-pretty text-[16px] leading-[1.6] text-muted md:text-[17px]">{intro}</p>}
      <div className="mt-10 md:mt-12">{children}</div>
    </section>
  )
}

/** Concentric hairline arcs behind the pass, lit with the accent from above. */
function ArcBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-[-30%] bottom-[-6%] top-[-14%] [mask-image:radial-gradient(closest-side,black_55%,transparent)]">
      <svg viewBox="0 0 800 520" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 h-full w-full" fill="none" stroke="var(--line)" strokeLinecap="round">
        {[110, 170, 230, 290, 350].map((r, i) => (
          <path key={r} d={`M ${400 - r} 520 A ${r} ${r} 0 0 1 ${400 + r} 520`} strokeWidth={i === 2 ? 1.6 : 1.2} />
        ))}
      </svg>
      <div className="absolute inset-0" style={{ background: 'radial-gradient(50% 45% at 50% 42%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 75%)' }} />
    </div>
  )
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-x-clip">
      <div className="mx-auto grid w-full max-w-[1120px] items-center gap-14 px-4 pb-10 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[1fr_1.02fr] lg:gap-10 lg:pb-16 lg:pt-20">
        <div>
          <NetworkPill />
          <h1 id="hero-title" className="mt-6 max-w-[14ch] text-balance text-[42px] font-[760] leading-[1.02] tracking-[-0.045em] text-ink sm:text-[56px] lg:text-[64px]">
            Your AI agent pays. You vouch for it.
          </h1>
          <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.6] text-muted md:text-[19px]">
            Vouch adds the permission layer x402 is missing: verified attributes merchants can require, delegated per agent, and spending rules enforced on Arc.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/app" className="min-h-12 px-7">
              Open the dashboard
            </LinkButton>
            <LinkButton href="/how-it-works.html" variant="secondary" className="min-h-12 px-6">
              See the architecture
            </LinkButton>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] pb-2" role="img" aria-label="An agent pass for a shopping agent with Over 18 and EU region, a 10 USDC cap per payment and a 30 USDC budget, and an x402 payment passing the identity, attributes and policy checks before it settles on Arc">
          <ArcBackdrop />
          <div className="relative motion-safe:animate-[v-rise_700ms_var(--ease-out-soft)_both]">
            <AgentPass
              name="Shopping agent"
              attributes={['Over 18', 'EU region']}
              cap="10 USDC"
              budget="30 USDC"
              status={{ text: 'Active', tone: 'in' }}
              className="mx-auto w-[94%] -rotate-[4deg] sm:mx-0 sm:w-[82%]"
            />
          </div>
          <X402Strip className="relative z-10 mt-5 ml-auto w-full max-w-[390px] sm:-mt-6 sm:mr-[-4%] motion-safe:animate-[v-pop_450ms_var(--ease-out-soft)_450ms_both]" />
        </div>
      </div>
    </section>
  )
}

function Checks() {
  return (
    <Section id="checks" title="Three checks before any USDC moves" intro="A plain x402 agent pays whoever asks. A Vouch agent only pays when the person behind it is verified, it holds the attributes the merchant requires, and its policy allows it.">
      <ul className="grid overflow-hidden rounded-[24px] border border-line bg-surface shadow-[var(--shadow-card)] md:grid-cols-3">
        {POINTS.map(({ icon: Icon, check, title, text, demo }, i) => (
          <li key={title} className={cn('flex flex-col p-6 sm:p-7', i > 0 && 'border-t border-line md:border-l md:border-t-0')}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full text-in" style={{ background: 'color-mix(in srgb, var(--in) 11%, transparent)' }}>
                <Icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span className="text-[13px] font-[680] text-muted">{check}</span>
            </div>
            <h3 className="mt-5 text-[18px] font-[740] tracking-[-0.01em] text-ink">{title}</h3>
            <p className="mt-2 flex-1 text-[14.5px] leading-[1.6] text-muted">{text}</p>
            <div className="mt-6 flex min-h-12 flex-wrap items-center gap-2 rounded-[14px] bg-paper px-3 py-2.5">{demo}</div>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function Steps() {
  return (
    <Section
      id="how"
      title="How it works"
      intro={
        <>
          From one wallet presentation to payments your agent makes alone.{' '}
          <a href="/how-it-works.html" className="font-[650] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
            Open the full explainer
          </a>
        </>
      }
    >
      <ol className="relative grid gap-8 lg:grid-cols-4 lg:gap-6">
        {/* The track: down the left on a phone, across the top on wide screens. */}
        <span aria-hidden="true" className="absolute bottom-6 left-[21px] top-6 w-px bg-line lg:bottom-auto lg:left-6 lg:right-6 lg:top-[22px] lg:h-px lg:w-auto" />
        {STEPS.map(([title, text], i) => {
          const refuse = i === STEPS.length - 1
          return (
            <li key={title} className="relative grid content-start grid-cols-[44px_1fr] gap-4 lg:grid-cols-1">
              <span
                className={cn('grid size-11 place-items-center rounded-full border-[1.5px] bg-surface text-[15px] font-[760] tabular', refuse ? 'border-alert/50 text-alert' : 'border-accent/50 text-accent')}
              >
                {i + 1}
              </span>
              <div className="lg:pr-2">
                <h3 className="text-[18px] font-[740] tracking-[-0.01em] text-ink lg:mt-1">{title}</h3>
                <p className="mt-1.5 text-[14.5px] leading-[1.6] text-muted">{text}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

function Live() {
  return (
    <Section id="live" title="Live on Arc Testnet" intro="One run of the demo. Refusals happen before any transaction, except the last one, which the contract itself rejects.">
      <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
          <span className="text-[13px] font-[680] text-muted">Demo run</span>
          <span className="text-[13px] font-[650] text-muted">
            <span className="text-in">2 paid</span>, <span className="text-alert">4 refused</span>
          </span>
        </div>
        <ul className="divide-y divide-line">
          {LIVE.map((r) => (
            <li key={r.step} className="grid grid-cols-[32px_1fr] items-start gap-x-3 gap-y-2 px-5 py-4 sm:px-6 md:grid-cols-[32px_1fr_auto_150px] md:items-center md:gap-x-5">
              <span
                className={cn('grid size-8 place-items-center rounded-full', r.ok ? 'text-in' : 'text-alert')}
                style={{ background: `color-mix(in srgb, var(--${r.ok ? 'in' : 'alert'}) 12%, transparent)` }}
              >
                {r.ok ? <Check className="size-4" strokeWidth={2.6} aria-label="Paid" /> : <X className="size-4" strokeWidth={2.6} aria-label="Refused" />}
              </span>
              <p className="pt-1 text-[15px] leading-[1.45] text-ink md:pt-0">{r.step}</p>
              <div className="col-start-2 flex flex-wrap items-center justify-between gap-3 md:contents">
                <Pill tone={r.ok ? 'in' : 'alert'} className={cn(!r.ok && r.result.includes('_') && 'font-mono text-[11.5px]')}>
                  {r.result}
                </Pill>
                <span className="md:text-right">
                  {r.tx ? (
                    <a href={TX + r.tx} target="_blank" rel="noreferrer" title={r.tx} className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[13px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                      {short(r.tx)}
                      <ExternalLink className="size-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-[13px] text-muted">No transaction</span>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  )
}

export default function Landing() {
  return (
    <>
      <SiteHeader>
        <a href="/how-it-works.html" className="hidden min-h-11 items-center rounded-[12px] px-3 text-[14.5px] font-[620] text-muted hover:text-ink min-[400px]:inline-flex">
          How it works
        </a>
        <LinkButton href="/app" className="px-4 text-[14px]">
          Open the dashboard
        </LinkButton>
      </SiteHeader>
      <main>
        <Hero />
        <Checks />
        <ArcDivider />
        <Steps />
        <ArcDivider />
        <ShopifySection />
        <ArcDivider />
        <Live />
      </main>
      <SiteFooter />
    </>
  )
}
