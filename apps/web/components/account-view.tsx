'use client'
import { useCallback, useEffect, useState } from 'react'
import { Ban, Check, ClipboardCopy, ExternalLink, RotateCcw, TriangleAlert } from 'lucide-react'
import { formatUnits, type Address } from 'viem'
import { agentBundle, delegateLeaves, readAccount, setDelegation, setRevoked, type AccountState } from '@/lib/account'
import { addressUrl, agentUrl, errorText } from '@/lib/chain'
import { saveAgent, type Identity, type SavedAgent } from '@/lib/store'
import { useStep } from '@/lib/use-step'
import { cn } from '@/lib/cn'
import { AgentPass, attrLabel, type PassStatus } from './agent-pass'
import { ManageAgent } from './manage-agent'
import { guided, useSignGuide } from './sign-guide'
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
  const guide = useSignGuide()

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
      const restore = state!.revoked
      const g = guide.start(restore ? 'Restore' : 'Revoke', [
        restore
          ? { kind: 'transaction', title: 'Restore the agent', detail: 'Transaction to your agent account (setRevoked): the agent can pay again, within its rules. No funds move.' }
          : { kind: 'transaction', title: 'Revoke the agent', detail: 'Transaction to your agent account (setRevoked): it refuses every payment until you restore it. Funds stay in the account.' },
      ])
      await guided(g, (onStep) => setRevoked(human, agent.account, !restore, onStep))
      await load()
      return state!.revoked ? 'Restored' : 'Revoked'
    })

  // What the human chose to delegate; kept so a new attestation can be delegated again.
  const [chosen, setChosen] = useState<string[]>(agent.delegatedKeys ?? [])
  const [editing, runEdit] = useStep()
  // Attributes the human delegated that the account does not hold for the current attestation.
  const stale = state ? chosen.filter((k) => identity?.leaves[k] && !state.delegatedKeys.includes(k)) : []

  const onDelegation = (key: string, on: boolean) =>
    runEdit(on ? `Delegating ${key}...` : `Taking back ${key}...`, async () => {
      const g = guide.start(on ? `Delegate ${chip(key)}` : `Take back ${chip(key)}`, [
        on
          ? { kind: 'transaction', title: `Delegate ${chip(key)} to the agent`, detail: `Transaction to your agent account (setDelegated): the agent can prove ${chip(key)} to merchants. Only a yes or no proof, never your data. No funds move.` }
          : { kind: 'transaction', title: `Take ${chip(key)} back`, detail: `Transaction to your agent account (setDelegated): the agent can no longer prove ${chip(key)} to merchants. No funds move.` },
      ])
      await guided(g, (onStep) => setDelegation(human, agent.account, identity!.leaves[key]!, on, onStep))
      const next = on ? [...new Set([...chosen, key])] : chosen.filter((k) => k !== key)
      setChosen(next)
      saveAgent(human, { ...agent, delegatedKeys: next })
      await load()
      return on ? `${chip(key)} delegated` : `${chip(key)} taken back`
    })

  const onRedelegate = () =>
    runRedelegate('Delegating...', async () => {
      const g = guide.start(
        'Delegate again',
        stale.map((k) => ({
          kind: 'transaction' as const,
          title: `Delegate ${chip(k)} again`,
          detail: `Transaction to your agent account (setDelegated): links ${chip(k)} from your new attestation, so the agent can prove it again. No funds move.`,
        })),
      )
      await guided(g, (onStep) => delegateLeaves(human, agent.account, stale.map((k) => identity!.leaves[k]!), onStep))
      await load()
      return 'Delegated'
    })

  const onCopy = async () => {
    const bundle = agentBundle(agent.account, state!, identity?.disclosures ?? [])
    await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2))
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const chip = (k: string) => attrLabel(k, identity?.attributes[k])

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
                <p className="text-[12.5px] font-[600] text-muted">Spent</p>
                <p className="tabular text-[13px] font-[650] text-ink">
                  {usdc(state.spent)} <span className="font-[550] text-muted">of {usdc(state.budget)} budget</span>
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
              <Row label="Delegated">
                <span className="flex flex-wrap justify-end gap-1.5">
                  {Object.keys(identity?.leaves ?? {}).map((k) => {
                    const on = state.delegatedKeys.includes(k)
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={editing.tone === 'busy'}
                        onClick={() => onDelegation(k, !on)}
                        title={on ? `Take ${chip(k)} back from this agent` : `Delegate ${chip(k)} to this agent`}
                        className={`inline-flex min-h-8 items-center gap-1 rounded-full border px-2.5 text-[13px] font-[650] transition-colors disabled:opacity-50 ${on ? 'border-accent bg-accent/10 text-accent hover:bg-accent/20' : 'border-line text-muted hover:border-accent hover:text-accent'}`}
                      >
                        {chip(k)} <span aria-hidden="true">{on ? '×' : '+'}</span>
                      </button>
                    )
                  })}
                </span>
              </Row>
              <Status {...editing} />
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
                You verified again, so {stale.map(chip).join(', ')} must be delegated again for this attestation.
              </p>
              <Button variant="secondary" className="mt-3" onClick={onRedelegate} disabled={redelegate.tone === 'busy'}>
                Delegate again
              </Button>
              <div className="mt-2">
                <Status {...redelegate} />
              </div>
            </div>
          )}

          <ManageAgent human={human} account={agent.account} state={state} onDone={load} />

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
