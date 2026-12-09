'use client'
import { useCallback, useEffect, useState } from 'react'
import type { Address } from 'viem'
import { addressUrl, arc, connect, errorText } from '@/lib/chain'
import { loadAgent, loadIdentity, type Identity, type SavedAgent } from '@/lib/store'
import { ActivityCard } from './activity-card'
import { AgentCard } from './agent-card'
import { AgentPass } from './agent-pass'
import { IdentityCard } from './identity-card'
import { SignGuideProvider } from './sign-guide'
import { SiteHeader } from './site-chrome'
import { Button, HashChip, NetworkPill, Status } from './ui'

const START = [
  ['Verify once', 'Your EU identity wallet proves Over 18 and EU region. Only a salted proof lands on Arc, never your data.'],
  ['Vouch for your agent', 'One transaction gives it a smart account, your spending rules, the attributes it may show and an ERC-8004 identity.'],
  ['Stay in control', 'It settles x402 payments in USDC on its own. Anything off-policy is refused with the reason, and you can revoke it instantly.'],
] as const

export function Dashboard() {
  const [human, setHuman] = useState<Address>()
  const [identity, setIdentity] = useState<Identity>()
  const [agent, setAgent] = useState<SavedAgent>()
  const [error, setError] = useState<string>()

  const onConnect = async () => {
    setError(undefined)
    try {
      setHuman(await connect())
    } catch (e) {
      setError(errorText(e))
    }
  }

  // Each human address has its own saved identity and agent.
  useEffect(() => {
    if (!human) return
    setIdentity(loadIdentity(human))
    setAgent(loadAgent(human))
  }, [human])

  // Follow account switches in the wallet.
  useEffect(() => {
    const eth = window.ethereum
    if (!eth) return
    const onAccounts = (accounts: Address[]) => setHuman(accounts[0])
    // Every write targets Arc: if the wallet moves to another network, ask it to come back.
    const onChain = (id: string) => {
      if (Number(id) !== arc.id) connect().catch((e) => setError(errorText(e)))
    }
    eth.on('accountsChanged', onAccounts)
    eth.on('chainChanged', onChain)
    return () => {
      eth.removeListener('accountsChanged', onAccounts)
      eth.removeListener('chainChanged', onChain)
    }
  }, [])

  const onIdentity = useCallback((i: Identity) => setIdentity(i), [])

  return (
    <SignGuideProvider>
      <SiteHeader>
        <NetworkPill compact />
        {human ? (
          <HashChip value={human} href={addressUrl(human)} />
        ) : (
          <Button onClick={onConnect} className="px-4 text-[14px]">
            Connect wallet
          </Button>
        )}
      </SiteHeader>

      <main className="mx-auto w-full max-w-[1120px] px-4 pb-20 sm:px-6">
        {!human ? (
          <section aria-labelledby="start-title" className="grid items-center gap-12 py-14 md:py-24 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
            <div>
              <h1 id="start-title" className="max-w-[16ch] text-balance text-[36px] font-[760] leading-[1.05] tracking-[-0.04em] text-ink sm:text-[48px]">
                Vouch for your AI agent
              </h1>
              <p className="mt-5 max-w-[46ch] text-[16px] leading-[1.6] text-muted sm:text-[17px]">It pays merchants on its own, carrying the attributes you vouch for and bound by rules it cannot change.</p>
              <ol className="mt-8 flex flex-col gap-5">
                {START.map(([title, text], i) => (
                  <li key={title} className="grid grid-cols-[28px_1fr] gap-3.5">
                    <span className="tabular grid size-7 place-items-center rounded-full border border-accent/40 text-[12.5px] font-[760] text-accent">{i + 1}</span>
                    <div>
                      <p className="pt-0.5 text-[15.5px] font-[740] text-ink">{title}</p>
                      <p className="mt-1 max-w-[52ch] text-[14px] leading-[1.55] text-muted">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <Button className="mt-9 min-h-12 px-7" onClick={onConnect}>
                Connect wallet
              </Button>
              <div className="mt-3">
                <Status text={error} tone="error" />
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[460px]" aria-hidden="true">
              <div className="absolute inset-[-12%] rounded-full" style={{ background: 'radial-gradient(closest-side, color-mix(in srgb, var(--accent) 14%, transparent), transparent)' }} />
              <AgentPass name="Your agent" attributes={['Over 18', 'EU region']} cap="10 USDC" budget="30 USDC" className="relative -rotate-[3deg] opacity-95" />
            </div>
          </section>
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3 pb-6 pt-8 sm:pt-10">
              <div>
                <h1 className="text-[30px] font-[760] leading-[1.1] tracking-[-0.035em] text-ink sm:text-[36px]">Dashboard</h1>
                <p className="mt-2 max-w-[56ch] text-[15px] text-muted">Verify once, vouch for your agent, and follow every payment it makes or is refused.</p>
              </div>
            </div>
            <div key={human} className="grid items-start gap-5 lg:grid-cols-[1fr_1.12fr]">
              <IdentityCard human={human} identity={identity} onIdentity={onIdentity} />
              {/* On wide screens the agent card takes the right column; identity and activity stack on the left. */}
              <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                <AgentCard human={human} identity={identity} agent={agent} onAgent={setAgent} />
              </div>
              <ActivityCard />
            </div>
          </>
        )}
      </main>
    </SignGuideProvider>
  )
}
