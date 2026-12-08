'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import type { Address } from 'viem'
import { addressUrl, arc, connect, errorText } from '@/lib/chain'
import { loadAgent, loadIdentity, type Identity, type SavedAgent } from '@/lib/store'
import { ActivityCard } from './activity-card'
import { AgentCard } from './agent-card'
import { IdentityCard } from './identity-card'
import { Button, Card, HashChip, Status, Wordmark } from './ui'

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
    <main className="mx-auto w-full max-w-[1120px] px-4 pb-16 sm:px-6">
      <header className="flex h-16 items-center justify-between gap-3">
        <Link href="/" aria-label="Vouch, home">
          <Wordmark />
        </Link>
        {human ? <HashChip value={human} href={addressUrl(human)} /> : <Button onClick={onConnect}>Connect wallet</Button>}
      </header>

      {!human ? (
        <Card title="Start" className="mx-auto mt-16 max-w-[480px]">
          <p className="text-[15px] text-muted">Connect MetaMask. Vouch adds Arc Testnet to it if needed.</p>
          <Button className="mt-5" onClick={onConnect}>
            Connect wallet
          </Button>
          <div className="mt-3">
            <Status text={error} tone="error" />
          </div>
        </Card>
      ) : (
        <div key={human} className="mt-4 grid items-start gap-5 lg:grid-cols-2">
          <IdentityCard human={human} identity={identity} onIdentity={onIdentity} />
          {/* On wide screens the agent card takes the right column; identity and activity stack on the left. */}
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <AgentCard human={human} identity={identity} agent={agent} onAgent={setAgent} />
          </div>
          <ActivityCard />
        </div>
      )}
    </main>
  )
}
