'use client'
import { useState } from 'react'
import { isAddress, type Address } from 'viem'
import { createAccount, fundAccount, registerIdentity } from '@/lib/account'
import { config } from '@/lib/config'
import { saveAgent, type Identity, type SavedAgent } from '@/lib/store'
import { useStep } from '@/lib/use-step'
import { AccountView } from './account-view'
import { Button, Card, Field, Input, Status } from './ui'

function parsePayees(text: string): Address[] {
  const list = text.split(/[\s,]+/).filter(Boolean)
  const bad = list.find((a) => !isAddress(a))
  if (bad) throw new Error(`Not an address: ${bad}`)
  return list as Address[]
}

export function AgentCard({ human, identity, agent, onAgent }: { human: Address; identity?: Identity; agent?: SavedAgent; onAgent: (a: SavedAgent) => void }) {
  const [form, setForm] = useState({ signer: '', perTxCap: '10', budget: '30', expiryHours: '24', payees: config.merchant, amount: '15' })
  const keys = Object.keys(identity?.leaves ?? {})
  const [off, setOff] = useState<string[]>([])
  const picked = keys.filter((k) => !off.includes(k))
  const [create, runCreate] = useStep()
  const [fund, runFund] = useStep()
  const [register, runRegister] = useStep()
  const [tick, setTick] = useState(0)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const toggle = (k: string) => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])
  const update = (a: SavedAgent) => {
    saveAgent(human, a)
    onAgent(a)
    setTick(tick + 1)
  }

  const onCreate = () =>
    runCreate('Creating account...', async () => {
      if (!isAddress(form.signer)) throw new Error('Signer must be an address')
      const leaves = picked.map((k) => identity!.leaves[k])
      const account = await createAccount(human, form.signer, { ...form, payees: parsePayees(form.payees) }, leaves)
      update({ account, signer: form.signer, delegatedKeys: picked })
      return 'Account created'
    })

  const onFund = () =>
    runFund('Approve, then fund...', async () => {
      await fundAccount(human, agent!.account, form.amount)
      setTick(tick + 1)
      return `Funded ${form.amount} USDC`
    })

  const onRegister = () =>
    runRegister('Registering...', async () => {
      const agentId = await registerIdentity(human, agent!.account)
      update({ ...agent!, agentId })
      return `Agent #${agentId}`
    })

  return (
    <Card title="Agent">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Agent signer">
            <Input value={form.signer} onChange={set('signer')} placeholder="0x..." className="w-full" />
          </Field>
        </div>
        <Field label="Per payment cap (USDC)">
          <Input value={form.perTxCap} onChange={set('perTxCap')} inputMode="decimal" />
        </Field>
        <Field label="Budget (USDC)">
          <Input value={form.budget} onChange={set('budget')} inputMode="decimal" />
        </Field>
        <Field label="Expiry (hours)">
          <Input value={form.expiryHours} onChange={set('expiryHours')} inputMode="numeric" />
        </Field>
        <Field label="Payees">
          <Input value={form.payees} onChange={set('payees')} placeholder="0x..., 0x..." />
        </Field>
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-[13px] font-[600] text-muted">Delegate attributes</legend>
        {keys.length === 0 && <p className="text-[13px] text-muted">Verify your identity first.</p>}
        <div className="flex flex-wrap gap-4">
          {keys.map((k) => (
            <label key={k} className="flex items-center gap-2 text-[14px] font-[600]">
              <input type="checkbox" checked={picked.includes(k)} onChange={() => toggle(k)} className="size-4 accent-[var(--ink)]" />
              {k}
            </label>
          ))}
        </div>
      </fieldset>

      <ol className="mt-6 flex flex-col gap-4 border-t border-line pt-5">
        <Step n={1} label="Create account" state={create} onClick={onCreate} disabled={!!agent || create.tone === 'busy'} />
        <li className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <Button onClick={onFund} disabled={!agent || fund.tone === 'busy'}>
              2. Fund
            </Button>
            <Input value={form.amount} onChange={set('amount')} inputMode="decimal" aria-label="Amount to fund" className="w-24" />
            <span className="text-[13px] text-muted">USDC</span>
          </div>
          <Status {...fund} />
        </li>
        <Step n={3} label="Register identity" state={register} onClick={onRegister} disabled={!agent || !!agent.agentId || register.tone === 'busy'} />
      </ol>

      {agent && <AccountView human={human} agent={agent} identity={identity} refresh={tick} />}
    </Card>
  )
}

function Step({ n, label, state, onClick, disabled }: { n: number; label: string; state: ReturnType<typeof useStep>[0]; onClick: () => void; disabled: boolean }) {
  return (
    <li className="flex flex-col gap-2">
      <Button className="self-start" onClick={onClick} disabled={disabled}>
        {n}. {label}
      </Button>
      <Status {...state} />
    </li>
  )
}
