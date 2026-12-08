import { BadgeCheck, ScrollText, Store, type LucideIcon } from 'lucide-react'
import { LinkButton, Wordmark } from '@/components/ui'

const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: BadgeCheck, title: 'Verified human', text: 'An EU wallet proves the owner is over 18. Only a salted root goes on-chain.' },
  { icon: ScrollText, title: 'Policy on-chain', text: 'Per payment cap, budget, expiry and payees, enforced by the agent account.' },
  { icon: Store, title: 'Merchant requirements', text: 'Merchants ask for attributes in x402. The facilitator refuses what does not match.' },
]

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-[960px] flex-col px-5 sm:px-8">
      <header className="flex h-16 items-center">
        <Wordmark />
      </header>
      <section className="flex flex-1 flex-col justify-center py-16">
        <h1 className="text-[56px] font-[740] leading-none tracking-[-0.04em] sm:text-[80px]">Vouch</h1>
        <p className="mt-5 max-w-[34ch] text-[20px] leading-[1.45] text-muted sm:text-[22px]">x402 says how an agent pays. Vouch says whether it may.</p>
        <ul className="mt-12 grid gap-4 sm:grid-cols-3">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[20px] border border-line bg-surface p-5">
              <Icon className="size-5 text-brass" strokeWidth={1.6} aria-hidden="true" />
              <h2 className="mt-4 text-[16px] font-[700]">{title}</h2>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-muted">{text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <LinkButton href="/app">Open the dashboard</LinkButton>
        </div>
      </section>
      <footer className="py-8 text-[13px] text-muted">Arc Testnet</footer>
    </main>
  )
}
