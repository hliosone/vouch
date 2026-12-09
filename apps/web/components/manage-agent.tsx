'use client'
import { useState } from 'react'
import { formatUnits, parseUnits, type Address } from 'viem'
import { fundAccount, needsApproval, updatePolicy, withdrawFunds, type AccountState } from '@/lib/account'
import { useStep } from '@/lib/use-step'
import { PayeesInput } from './payees-input'
import { guided, useSignGuide, type Step } from './sign-guide'
import { Button, Field, Input, Status } from './ui'

const usdc = (v: bigint) => formatUnits(v, 6)

/** Owner controls of a live agent: change its rules, add funds, take funds back. */
export function ManageAgent({ human, account, state, onDone }: { human: Address; account: Address; state: AccountState; onDone: () => void }) {
  const left = Math.max(0, Math.round((Number(state.expiresAt) - Date.now() / 1000) / 3600))
  const [form, setForm] = useState({ perTxCap: usdc(state.perTxCap), budget: usdc(state.budget), expiryHours: String(left || 24), })
  const [payees, setPayees] = useState<Address[]>([...state.payees])
  const [amount, setAmount] = useState('1')
  const [rules, runRules] = useStep()
  const [funds, runFunds] = useStep()
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const guide = useSignGuide()

  const onSave = () =>
    runRules('Saving rules...', async () => {
      const merchants = `${payees.length} allowed merchant${payees.length === 1 ? '' : 's'}`
      const g = guide.start('Save rules', [
        {
          kind: 'transaction',
          title: 'Save the new rules',
          detail: `Transaction to your agent account (setPolicy): ${form.perTxCap} USDC per payment cap, ${form.budget} USDC budget, valid ${form.expiryHours} hours from now, ${merchants}. No funds move.`,
        },
      ])
      await guided(g, (onStep) => updatePolicy(human, account, { ...form, payees }, onStep))
      onDone()
      return 'Rules updated'
    })
  const onFund = () =>
    runFunds(`Adding ${amount} USDC...`, async () => {
      // Same allowance rule as fundAccount: approve up to the budget, or the amount when it is larger.
      const value = parseUnits(amount, 6)
      const upTo = usdc(state.budget > value ? state.budget : value)
      const steps: Step[] = []
      if (await needsApproval(human, account, amount))
        steps.push({
          kind: 'transaction',
          title: `Allow the agent account to receive up to ${upTo} USDC`,
          detail: `USDC approve: the agent account may pull up to ${upTo} USDC from your wallet, only when you add funds. Asked once, until that allowance is used up.`,
        })
      steps.push({
        kind: 'transaction',
        title: `Move ${amount} USDC into the agent account`,
        detail: `Transaction to your agent account (fund): pulls ${amount} USDC from your wallet. The agent can spend it only within its rules.`,
      })
      const g = guide.start('Add funds', steps)
      await guided(g, (onStep) => fundAccount(human, account, amount, state.budget, onStep))
      onDone()
      return `Added ${amount} USDC`
    })
  const onWithdraw = () =>
    runFunds(`Withdrawing ${amount} USDC...`, async () => {
      const g = guide.start('Withdraw', [
        {
          kind: 'transaction',
          title: `Withdraw ${amount} USDC`,
          detail: `Transaction to your agent account (withdraw): sends ${amount} USDC from the agent account back to your wallet.`,
        },
      ])
      await guided(g, (onStep) => withdrawFunds(human, account, amount, onStep))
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
        <Field label="Allowed merchants" className="sm:col-span-3"><PayeesInput value={payees} onChange={setPayees} /></Field>
      </div>
      <Button className="mt-3" onClick={onSave} disabled={rules.tone === 'busy'}>Save rules</Button>
      <Status {...rules} />
      <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <Field label="Amount (USDC)"><Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-28" /></Field>
        <Button variant="secondary" onClick={onFund} disabled={funds.tone === 'busy'}>Add funds</Button>
        <Button variant="secondary" onClick={onWithdraw} disabled={funds.tone === 'busy'}>Withdraw</Button>
      </div>
      <Status {...funds} />
      <p className="mt-2 text-[13px] text-muted">The first top-up asks for an allowance up to the budget, the next ones are a single transaction. Spent counts what the agent paid out of the funds you added.</p>
    </details>
  )
}
