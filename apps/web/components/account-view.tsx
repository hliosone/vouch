'use client'
import { useCallback, useEffect, useState } from 'react'
import { formatUnits, type Address } from 'viem'
import { agentBundle, delegateLeaves, readAccount, setRevoked, type AccountState } from '@/lib/account'
import { addressUrl, agentUrl, errorText } from '@/lib/chain'
import type { Identity, SavedAgent } from '@/lib/store'
import { useStep } from '@/lib/use-step'
import { Button, HashChip, Row, Status } from './ui'

const usdc = (v: bigint) => `${formatUnits(v, 6)} USDC`

function statusOf(s: AccountState) {
  if (s.revoked) return { text: 'Revoked', color: 'text-alert' }
  if (BigInt(Math.floor(Date.now() / 1000)) > s.expiresAt) return { text: 'Expired', color: 'text-alert' }
  return { text: 'Active', color: 'text-in' }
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

  const status = state && statusOf(state)
  return (
    <div className="mt-6 flex flex-col gap-1 border-t border-line pt-5">
      <Row label="Account">
        <HashChip value={agent.account} href={addressUrl(agent.account)} />
      </Row>
      {state && (
        <>
          <Row label="Status">
            <span className={status!.color}>{status!.text}</span>
          </Row>
          <Row label="Balance">{usdc(state.balance)}</Row>
          <Row label="Spent">
            {usdc(state.spent)} of {usdc(state.budget)}
          </Row>
          <Row label="Per payment cap">{usdc(state.perTxCap)}</Row>
          <Row label="Delegated">{state.delegatedKeys.join(', ') || 'None'}</Row>
          {stale.length > 0 && (
            <div className="mt-2 rounded-[14px] border border-line p-3 text-[14px]">
              <p className="text-muted">You verified again, so {stale.join(', ')} must be delegated again for this attestation.</p>
              <Button variant="secondary" className="mt-3" onClick={onRedelegate} disabled={redelegate.tone === 'busy'}>
                Delegate again
              </Button>
              <Status {...redelegate} />
            </div>
          )}
          <Row label="Agent ID">
            {state.agentId === '0' ? (
              'Not registered'
            ) : (
              <a href={agentUrl(state.agentId)} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-2 hover:decoration-ink">
                #{state.agentId}
              </a>
            )}
          </Row>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant={state.revoked ? 'secondary' : 'danger'} onClick={onToggle} disabled={toggle.tone === 'busy'}>
              {state.revoked ? 'Restore' : 'Revoke'}
            </Button>
            <Button variant="secondary" onClick={onCopy} disabled={state.agentId === '0'}>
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
