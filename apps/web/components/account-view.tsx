'use client'
import { useCallback, useEffect, useState } from 'react'
import { Ban, Check, ClipboardCopy, ExternalLink, RotateCcw, TriangleAlert } from 'lucide-react'
import { formatUnits, type Address } from 'viem'
import { agentBundle, delegateLeaves, readAccount, setRevoked, type AccountState } from '@/lib/account'
import { addressUrl, agentUrl, errorText } from '@/lib/chain'
import type { Identity, SavedAgent } from '@/lib/store'
import { useStep } from '@/lib/use-step'
import { cn } from '@/lib/cn'
import { AgentPass, type PassStatus } from './agent-pass'
import { Button, HashChip, Row, Status } from './ui'

const usdc = (v: bigint) => `${formatUnits(v, 6)} USDC`

function statusOf(s: AccountState): PassStatus {
  if (s.revoked) return { text: 'Revoked', tone: 'alert' }
  if (BigInt(Math.floor(Date.now() / 1000)) > s.expiresAt) return { text: 'Expired', tone: 'alert' }
  return { text: 'Active', tone: 'in' }
}

export function AccountView({ human, agent, identity, refresh }: { human: Address; agent: SavedAgent; identity?: Identity; refresh: number }) {
  const [state, setState] = useState<AccountState>()
  const [error, setError] = useState<string>()
  const [toggle, runToggle] = useStep()
  const [redelegate, runRedelegate] = useStep()
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    try {
      setState(await readAccount(agent.account, identity?.leaves ?? {}))
      setError(undefined)
    } catch (e) {
      setError(errorText(e))
    }
  }, [agent.account, identity])

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [load, refresh])

  const onToggle = () =>
    runToggle(state!.revoked ? 'Restoring...' : 'Revoking...', async () => {
      await setRevoked(human, agent.account, !state!.revoked)
      await load()
      return state!.revoked ? 'Restored' : 'Revoked'
    })

  // Attributes the human delegated that the account does not hold for the current attestation.
  const stale = state ? (agent.delegatedKeys ?? []).filter((k) => identity?.leaves[k] && !state.delegatedKeys.includes(k)) : []

  const onRedelegate = () =>
    runRedelegate('Delegating...', async () => {
      await delegateLeaves(human, agent.account, stale.map((k) => identity!.leaves[k]!))
      await load()
      return 'Delegated'
    })

  const onCopy = async () => {
    const bundle = agentBundle(agent.account, state!, identity?.disclosures ?? [])
    await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  // On the pass an attribute reads with its value when it has one: "region EU", but plain "over18".
  const chip = (k: string) => {
    const v = identity?.attributes[k]
    return v && v !== 'true' ? `${k} ${v}` : k
  }

  const status = state && statusOf(state)
  const used = state && state.budget > 0n ? Math.min(100, Number((state.spent * 1000n) / state.budget) / 10) : 0
  return (
    <div className="flex flex-col gap-5">
      {state ? (
        <AgentPass
          name={state.agentId === '0' ? 'Unregistered agent' : `Agent #${state.agentId}`}
          attributes={state.delegatedKeys.map(chip)}
          cap={usdc(state.perTxCap)}
          budget={usdc(state.budget)}
          status={status}
          className="mx-auto w-full max-w-[460px]"
        />
      ) : (
        <div className="mx-auto aspect-[85.6/54] w-full max-w-[460px] rounded-[25px] bg-line motion-safe:animate-[v-pulse_1.6s_ease-in-out_infinite]" aria-label="Loading the agent account" />
      )}

      {state && (
        <>
          <div className="grid gap-x-6 gap-y-4 rounded-[18px] border border-line bg-paper p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <p className="text-[12.5px] font-[600] text-muted">Balance</p>
              <p className="tabular mt-1 text-[26px] font-[760] leading-none tracking-[-0.02em] text-ink">
                {formatUnits(state.balance, 6)} <span className="text-[14px] font-[650] text-muted">USDC</span>
              </p>
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[12.5px] font-[600] text-muted">Budget</p>
                <p className="tabular text-[13px] font-[650] text-ink">
                  {usdc(state.spent)} <span className="font-[550] text-muted">of {usdc(state.budget)}</span>
                </p>
              </div>
              <div
                className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-line"
                role="meter"
                aria-label="Budget spent"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(used)}
              >
                <div className={cn('h-full rounded-full transition-[width] duration-500', used >= 90 ? 'bg-alert' : 'bg-accent')} style={{ width: `${used}%` }} />
              </div>
            </div>
            <div className="flex flex-col sm:col-span-2">
              <Row label="Status">
                <span className={status!.tone === 'in' ? 'text-in' : 'text-alert'}>{status!.text}</span>
              </Row>
              <Row label="Per payment cap">{usdc(state.perTxCap)}</Row>
              <Row label="Delegated">{state.delegatedKeys.join(', ') || 'None'}</Row>
              <Row label="Agent ID">
                {state.agentId === '0' ? (
                  <span className="text-muted">Not registered</span>
                ) : (
                  <a href={agentUrl(state.agentId)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline decoration-line underline-offset-2 hover:decoration-ink">
                    #{state.agentId}
                    <ExternalLink className="size-3.5 text-muted" strokeWidth={2} aria-hidden="true" />
                  </a>
                )}
              </Row>
              <Row label="Account">
                <HashChip value={agent.account} href={addressUrl(agent.account)} />
              </Row>
            </div>
          </div>

          {stale.length > 0 && (
            <div className="rounded-[16px] p-4 text-[14px]" style={{ background: 'color-mix(in srgb, var(--alert) 8%, transparent)' }}>
              <p className="flex items-start gap-2.5 font-[550] text-ink">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-alert" strokeWidth={2} aria-hidden="true" />
                You verified again, so {stale.join(', ')} must be delegated again for this attestation.
              </p>
              <Button variant="secondary" className="mt-3" onClick={onRedelegate} disabled={redelegate.tone === 'busy'}>
                Delegate again
              </Button>
              <div className="mt-2">
                <Status {...redelegate} />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant={state.revoked ? 'secondary' : 'danger'} onClick={onToggle} disabled={toggle.tone === 'busy'}>
              {state.revoked ? <RotateCcw className="size-4" strokeWidth={2} aria-hidden="true" /> : <Ban className="size-4" strokeWidth={2} aria-hidden="true" />}
              {state.revoked ? 'Restore' : 'Revoke'}
            </Button>
            <Button variant="secondary" onClick={onCopy} disabled={state.agentId === '0'} title={state.agentId === '0' ? 'Register the agent first' : undefined}>
              {copied ? <Check className="size-4 text-in" strokeWidth={2.4} aria-hidden="true" /> : <ClipboardCopy className="size-4" strokeWidth={1.9} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy agent bundle'}
            </Button>
          </div>
          <Status {...toggle} />
        </>
      )}
      <Status text={error} tone="error" />
    </div>
  )
}
