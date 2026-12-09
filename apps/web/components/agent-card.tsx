'use client'
import { useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { isAddress, type Address } from 'viem'
import { setupAgent } from '@/lib/account'
import { config } from '@/lib/config'
import { cn } from '@/lib/cn'
import { saveAgent, type Identity, type SavedAgent } from '@/lib/store'
import { useStep } from '@/lib/use-step'
import { AccountView } from './account-view'
import { AgentPass, attrLabel } from './agent-pass'
import { PayeesInput } from './payees-input'
import { guided, useSignGuide } from './sign-guide'
import { Button, Card, Field, Input, Pill, Status } from './ui'

export function AgentCard({ human, identity, agent, onAgent }: { human: Address; identity?: Identity; agent?: SavedAgent; onAgent: (a: SavedAgent) => void }) {
  const [form, setForm] = useState({ signer: '', perTxCap: '10', budget: '30', expiryHours: '24', amount: '2' })
  const [payees, setPayees] = useState<Address[]>(config.merchant ? [config.merchant as Address] : [])
  const keys = Object.keys(identity?.leaves ?? {})
  const [off, setOff] = useState<string[]>([])
  const picked = keys.filter((k) => !off.includes(k))
  const [create, runCreate] = useStep()
  const [tick, setTick] = useState(0)
  const guide = useSignGuide()

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })
  const toggle = (k: string) => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])

  // One permit signature (free), then one transaction to AgentAccountFactoryV2.setup: create, fund and register.
  const onCreate = () =>
    runCreate('Sign the permit, then confirm the transaction...', async () => {
      if (!isAddress(form.signer)) throw new Error('Signer must be an address')
      const leaves = picked.map((k) => identity!.leaves[k])
      const signer = form.signer // narrowed to an address above; the callback below loses the narrowing
      const n = form.amount
      const g = guide.start('Create agent', [
        {
          kind: 'signature',
          title: `Allow funding of ${n} USDC`,
          detail: `Free EIP-2612 permit: lets the Vouch factory move exactly ${n} USDC from your wallet into the new agent account. Valid 15 minutes.`,
        },
        {
          kind: 'transaction',
          title: 'Create the agent',
          detail: 'Transaction to AgentAccountFactoryV2.setup: deploys the smart account with your rules, funds it, registers its ERC-8004 identity and gives you the NFT.',
        },
      ])
      const { account, agentId } = await guided(g, (onStep) => setupAgent(human, signer, { ...form, payees }, leaves, form.amount, onStep))
      const a: SavedAgent = { account, signer: form.signer, agentId, delegatedKeys: picked, funded: form.amount }
      saveAgent(human, a)
      onAgent(a)
      setTick(tick + 1)
      return `Agent #${agentId} is ready`
    })

  const busy = create.tone === 'busy'
  return (
    <Card title="Agent" aside={agent && <Pill tone={agent.agentId ? 'in' : 'accent'}>{agent.agentId ? 'Registered' : 'Not registered'}</Pill>}>
      {agent ? (
        <AccountView human={human} agent={agent} identity={identity} refresh={tick} />
      ) : (
        // Before the account exists, the pass previews the policy being typed.
        <AgentPass name="New agent" attributes={picked.map((k) => attrLabel(k, identity?.attributes[k]))} cap={`${form.perTxCap || '0'} USDC`} budget={`${form.budget || '0'} USDC`} className="mx-auto w-full max-w-[400px] opacity-90" />
      )}

      {!agent && (
        <div className="mt-7 border-t border-line pt-6">
          <h3 className="text-[15px] font-[720] text-ink">New agent</h3>
          <p className="mt-1 text-[13.5px] leading-[1.5] text-muted">One free signature and one transaction create the account, fund it and register the agent.</p>

          <div className="mt-5 grid grid-cols-6 gap-3">
            <Field label="Agent signer" hint="The key your agent signs with" className="col-span-6">
              <Input value={form.signer} onChange={set('signer')} placeholder="0x..." className="w-full" />
            </Field>
            <Field label="Per payment cap" hint="USDC" className="col-span-3 sm:col-span-2">
              <Input value={form.perTxCap} onChange={set('perTxCap')} inputMode="decimal" />
            </Field>
            <Field label="Budget" hint="USDC" className="col-span-3 sm:col-span-2">
              <Input value={form.budget} onChange={set('budget')} inputMode="decimal" />
            </Field>
            <Field label="Expiry" hint="hours" className="col-span-6 sm:col-span-2">
              <Input value={form.expiryHours} onChange={set('expiryHours')} inputMode="numeric" />
            </Field>
            <Field label="Allowed merchants" hint="The agent can only pay these" className="col-span-6">
              <PayeesInput value={payees} onChange={setPayees} />
            </Field>
          </div>

          <fieldset className="mt-4">
            <legend className="mb-2 text-[13px] font-[650] text-muted">Attributes this agent gets</legend>
            {keys.length === 0 && <p className="text-[13px] text-muted">Verify your identity first.</p>}
            <div className="flex flex-wrap gap-2">
              {keys.map((k) => {
                const on = picked.includes(k)
                return (
                  <label
                    key={k}
                    className={cn(
                      'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[14px] font-[650] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent',
                      on ? 'border-accent/50 text-accent' : 'border-line text-muted hover:border-ink/30',
                    )}
                    style={on ? { background: 'color-mix(in srgb, var(--accent) 9%, transparent)' } : undefined}
                  >
                    <input type="checkbox" checked={on} onChange={() => toggle(k)} className="sr-only" />
                    <span className={cn('grid size-4 place-items-center rounded-full border', on ? 'border-accent bg-accent text-on-accent' : 'border-line')} aria-hidden="true">
                      {on && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    {attrLabel(k, identity?.attributes[k])}
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="mt-6 flex flex-wrap items-end gap-3 rounded-[16px] bg-paper p-3 sm:p-4">
            <Field label="Fund with">
              <span className="relative">
                <Input value={form.amount} onChange={set('amount')} inputMode="decimal" aria-label="Amount to fund" className="w-36 bg-surface pr-14" />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-[650] text-muted">USDC</span>
              </span>
            </Field>
            <Button className="min-w-[10rem] flex-1 sm:flex-none" onClick={onCreate} disabled={busy}>
              Create agent
            </Button>
          </div>
        </div>
      )}

      {(create.tone || agent?.funded) && (
        <ul className="mt-6 flex flex-col gap-2.5" aria-label="Setup">
          <Tick label="Account created" done={!!agent} busy={busy} />
          <Tick label={`Funded ${agent?.funded ?? form.amount} USDC`} done={!!agent?.funded} busy={busy} />
          <Tick label={agent?.agentId ? `ERC-8004 identity #${agent.agentId}` : 'ERC-8004 identity'} done={!!agent?.agentId} busy={busy} />
        </ul>
      )}
      <div className="mt-3">
        <Status {...create} />
      </div>
    </Card>
  )
}

/** One line of the setup checklist. All three tick together, when the setup transaction confirms. */
function Tick({ label, done, busy }: { label: string; done: boolean; busy: boolean }) {
  return (
    <li className={cn('flex items-center gap-3 text-[14px] font-[650]', done ? 'text-ink' : 'text-muted')}>
      <span
        className={cn('grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-300', done ? 'border-in bg-in text-on-accent' : busy ? 'border-accent text-accent' : 'border-line')}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : busy ? <Loader2 className="size-3.5 motion-safe:animate-spin" strokeWidth={2.6} aria-hidden="true" /> : null}
      </span>
      {label}
      <span className="sr-only">{done ? ', done' : busy ? ', in progress' : ', not done'}</span>
    </li>
  )
}
