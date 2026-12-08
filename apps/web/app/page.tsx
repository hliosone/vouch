import { BadgeCheck, ScrollText, Store, type LucideIcon } from 'lucide-react'
import { LinkButton, Wordmark } from '@/components/ui'

const TX = 'https://explorer.testnet.arc.io/tx/'
const ADDR = 'https://explorer.testnet.arc.io/address/'

const POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: BadgeCheck, title: 'Verified human', text: 'An EU identity wallet proves the owner is over 18 and in the EU. Only a salted Merkle root goes on-chain.' },
  { icon: ScrollText, title: 'Policy on-chain', text: 'The agent pays from its own smart account. Cap per payment, budget, payees, expiry and revocation are checked by the contract.' },
  { icon: Store, title: 'Merchant requirements', text: 'A merchant asks for attributes in its x402 402. The facilitator only settles for an agent that was delegated them.' },
]

const STEPS = [
  ['Verify', 'The human presents their PID with OpenID4VP. The issuer keeps predicates only (over18, region) and writes a salted root to VouchRegistry.'],
  ['Delegate', 'The human creates an AgentAccount with a policy, funds it, registers the agent in ERC-8004 and delegates only some attributes.'],
  ['Pay', 'The agent answers a 402 with a standard EIP-3009 authorization from its account. The USDC contract asks the account (ERC-1271), which checks the policy.'],
  ['Refuse', 'Over the cap, missing attribute, revoked: refused with the exact reason. Even a direct call to USDC that skips the facilitator reverts.'],
]

const LIVE: { step: string; result: string; ok: boolean; tx?: string }[] = [
  { step: 'Pay 5 USDC for an API that requires region EU', result: 'Paid', ok: true, tx: '0xb977de1a42c14d27a84c5d882e0250f4f532bbf446f550fa818d69160715a4f5' },
  { step: 'Pay 20 USDC with a 10 USDC cap', result: 'OVER_PER_TX_CAP', ok: false },
  { step: 'Buy 18+ wine on Shopify, agent without over18', result: 'MISSING_ATTRIBUTE', ok: false },
  { step: 'Buy the same wine, delegated agent', result: 'Paid, order #1011', ok: true, tx: '0xe44fae66bf75c6861607b4c3f2d09b11781c3566e0a137fbc88a38011e62a637' },
  { step: 'Pay after the human revoked the agent', result: 'REVOKED', ok: false },
  { step: 'Call USDC directly, no facilitator', result: 'Reverted on-chain', ok: false, tx: '0xaeb866c4fccee02a4bffe03f64a517c5dc83ded261eb5fdee7ff31d2efc2da5f' },
]

const short = (h: string) => `${h.slice(0, 6)}...${h.slice(-4)}`

export default function Landing() {
  return (
    <main className="mx-auto w-full max-w-[1040px] px-5 sm:px-8">
      <header className="flex h-16 items-center justify-between">
        <Wordmark />
        <nav className="flex gap-5 text-[14px] font-[600] text-muted">
          <a href="/how-it-works.html" className="hover:text-ink">How it works</a>
          <a href="/app" className="hover:text-ink">Dashboard</a>
        </nav>
      </header>

      <section className="py-16 sm:py-24">
        <h1 className="max-w-[16ch] text-[44px] font-[740] leading-[1.02] tracking-[-0.035em] sm:text-[64px]">Permissioned x402 for AI agents on Arc</h1>
        <p className="mt-6 max-w-[52ch] text-[19px] leading-[1.5] text-muted">
          x402 says how an agent pays. Vouch says whether it may: the human proves who they are, delegates attributes and sets the rules, and the agent pays alone in USDC inside them.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <LinkButton href="/app">Open the dashboard</LinkButton>
          <a href="/how-it-works.html" className="inline-flex min-h-11 items-center rounded-[14px] border border-line bg-surface px-5 text-[15px] font-[650] hover:border-accent">
            See the architecture
          </a>
        </div>
        <ul className="mt-14 grid gap-4 sm:grid-cols-3">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-[20px] border border-line bg-surface p-5">
              <Icon className="size-5 text-accent" strokeWidth={1.6} aria-hidden="true" />
              <h2 className="mt-4 text-[16px] font-[700]">{title}</h2>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line py-14">
        <h2 className="text-[28px] font-[720] tracking-[-0.02em]">How it works</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="rounded-[20px] border border-line bg-surface p-5">
              <span className="text-[13px] font-[700] text-accent">Step {i + 1}</span>
              <h3 className="mt-1 text-[17px] font-[700]">{title}</h3>
              <p className="mt-1.5 text-[14.5px] leading-[1.55] text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-line py-14">
        <h2 className="text-[28px] font-[720] tracking-[-0.02em]">Live on Arc Testnet</h2>
        <p className="mt-2 max-w-[60ch] text-[15px] text-muted">One run of the demo. Refusals happen before any transaction, except the last one, which the contract itself rejects.</p>
        <div className="mt-6 overflow-x-auto rounded-[20px] border border-line bg-surface">
          <table className="w-full text-left text-[14.5px]">
            <thead className="text-[13px] text-muted">
              <tr className="border-b border-line">
                <th className="px-5 py-3 font-[600]">Step</th>
                <th className="px-5 py-3 font-[600]">Result</th>
                <th className="px-5 py-3 font-[600]">Transaction</th>
              </tr>
            </thead>
            <tbody>
              {LIVE.map((r) => (
                <tr key={r.step} className="border-b border-line last:border-0">
                  <td className="px-5 py-3">{r.step}</td>
                  <td className={`whitespace-nowrap px-5 py-3 font-[650] ${r.ok ? 'text-in' : 'text-alert'}`}>{r.result}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px]">
                    {r.tx ? <a href={TX + r.tx} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:decoration-ink">{short(r.tx)}</a> : <span className="text-muted">none</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line py-8 text-[13px] text-muted">
        <span>Arc Testnet only</span>
        <a href={ADDR + '0xa513734e1413cac19ecbdb4bc4a2d71dfee47dac'} target="_blank" rel="noreferrer" className="hover:text-ink">VouchRegistry</a>
        <a href={ADDR + '0x6a0cd6ded952d73f5026f4eb6cb2cfef6d8b944a'} target="_blank" rel="noreferrer" className="hover:text-ink">AgentAccountFactory</a>
        <span>Contracts built with Arc Studio</span>
      </footer>
    </main>
  )
}
