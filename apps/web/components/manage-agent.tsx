'use client'
import { useState } from 'react'
import { formatUnits, isAddress, type Address } from 'viem'
import { fundAccount, updatePolicy, withdrawFunds, type AccountState } from '@/lib/account'
import { useStep } from '@/lib/use-step'
import { Button, Field, Input, Status } from './ui'

const usdc = (v: bigint) => formatUnits(v, 6)

/** Owner controls of a live agent: change its rules, add funds, take funds back. */
export function ManageAgent({ human, account, state, onDone }: { human: Address; account: Address; state: AccountState; onDone: () => void }) {
  const left = Math.max(0, Math.round((Number(state.expiresAt) - Date.now() / 1000) / 3600))
  const [form, setForm] = useState({ perTxCap: usdc(state.perTxCap), budget: usdc(state.budget), expiryHours: String(left || 24), payees: state.payees.join(', ') })
  const [amount, setAmount] = useState('1')
  const [rules, runRules] = useStep()
  const [funds, runFunds] = useStep()
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  const onSave = () =>
    runRules('Saving rules...', async () => {
      const payees = form.payees.split(/[\s,]+/).filter(Boolean)
      if (!payees.every((p) => isAddress(p))) throw new Error('Each payee must be an address')
      await updatePolicy(human, account, { ...form, payees: payees as Address[] })
      onDone()
      return 'Rules updated'
    })
  const onFund = () =>
    runFunds(`Adding ${amount} USDC...`, async () => {
      await fundAccount(human, account, amount)
      onDone()
      return `Added ${amount} USDC`
    })
  const onWithdraw = () =>
    runFunds(`Withdrawing ${amount} USDC...`, async () => {
      await withdrawFunds(human, account, amount)
      onDone()
      return `Withdrew ${amount} USDC`
    })

  return (
    <details className="group rounded-[16px] border border-line p-4">
      <summary className="cursor-pointer list-none text-[15px] font-[700] text-ink">
        Manage rules and funds <span className="text-muted group-open:hidden">+</span>
      </summary>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Field label="Per payment (USDC)"><Input inputMode="decimal" value={form.perTxCap} onChange={set('perTxCap')} /></Field>
        <Field label="Budget (USDC)"><Input inputMode="decimal" value={form.budget} onChange={set('budget')} /></Field>
        <Field label="Valid for (hours)"><Input inputMode="numeric" value={form.expiryHours} onChange={set('expiryHours')} /></Field>
        <Field label="Allowed merchants" className="sm:col-span-3"><Input value={form.payees} onChange={set('payees')} spellCheck={false} /></Field>
      </div>
      <Button className="mt-3" onClick={onSave} disabled={rules.tone === 'busy'}>Save rules</Button>
      <Status {...rules} />
      <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <Field label="Amount (USDC)"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-28" /></Field>
        <Button variant="secondary" onClick={onFund} disabled={funds.tone === 'busy'}>Add funds</Button>
        <Button variant="secondary" onClick={onWithdraw} disabled={funds.tone === 'busy'}>Withdraw</Button>
      </div>
      <Status {...funds} />
      <p className="mt-2 text-[13px] text-muted">The budget counts what the agent spent from the funds you added. Withdrawing lowers both.</p>
    </details>
  )
}
