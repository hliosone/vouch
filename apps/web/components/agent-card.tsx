'use client'
import { useState, type ReactNode } from 'react'
import { Check, Loader2, X } from 'lucide-react'
import { isAddress, type Address } from 'viem'
import { createAccount, fundAccount, registerIdentity } from '@/lib/account'
import { config } from '@/lib/config'
import { cn } from '@/lib/cn'
import { saveAgent, type Identity, type SavedAgent } from '@/lib/store'
import { useStep, type StepState } from '@/lib/use-step'
import { AccountView } from './account-view'
import { AgentPass } from './agent-pass'
import { Button, Card, Field, Input, Pill, Status } from './ui'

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
    <Card title="Agent" aside={agent && <Pill tone={agent.agentId ? 'in' : 'accent'}>{agent.agentId ? 'Registered' : 'Not registered'}</Pill>}>
      {agent ? (
        <AccountView human={human} agent={agent} identity={identity} refresh={tick} />
      ) : (
        // Before the account exists, the pass previews the policy being typed.
        <AgentPass name="New agent" attributes={picked} cap={`${form.perTxCap || '0'} USDC`} budget={`${form.budget || '0'} USDC`} className="mx-auto w-full max-w-[400px] opacity-90" />
      )}

      <div className="mt-7 border-t border-line pt-6">
        <h3 className="text-[15px] font-[720] text-ink">Setup</h3>
        <ol className="mt-5 flex flex-col">
          <Step n={1} title="Create the account" text="A smart account for the agent, with your limits and the attributes it may show." state={create} done={!!agent}>
            {!agent && (
              <>
                <div className="grid gap-3 sm:grid-cols-6">
                  <Field label="Agent signer" hint="The key your agent signs with" className="sm:col-span-6">
                    <Input value={form.signer} onChange={set('signer')} placeholder="0x..." className="w-full" />
                  </Field>
                  <Field label="Per payment cap" hint="USDC" className="sm:col-span-2">
                    <Input value={form.perTxCap} onChange={set('perTxCap')} inputMode="decimal" />
                  </Field>
                  <Field label="Budget" hint="USDC" className="sm:col-span-2">
                    <Input value={form.budget} onChange={set('budget')} inputMode="decimal" />
                  </Field>
                  <Field label="Expiry" hint="hours" className="sm:col-span-2">
                    <Input value={form.expiryHours} onChange={set('expiryHours')} inputMode="numeric" />
                  </Field>
                  <Field label="Payees" hint="Comma separated" className="sm:col-span-6">
                    <Input value={form.payees} onChange={set('payees')} placeholder="0x..., 0x..." />
                  </Field>
                </div>

                <fieldset className="mt-4">
                  <legend className="mb-2 text-[13px] font-[650] text-muted">Delegate attributes</legend>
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
                          {k}
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              </>
            )}
            <Button className="self-start" onClick={onCreate} disabled={!!agent || create.tone === 'busy'}>
              Create account
            </Button>
          </Step>

          <Step n={2} title="Fund it" text="Move USDC from your wallet to the agent account: approve, then fund." state={fund} done={fund.tone === 'ok'} locked={!agent}>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Input value={form.amount} onChange={set('amount')} inputMode="decimal" aria-label="Amount to fund" className="w-36 pr-14" />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-[650] text-muted">USDC</span>
              </div>
              <Button onClick={onFund} disabled={!agent || fund.tone === 'busy'}>
                Fund
              </Button>
            </div>
          </Step>

          <Step n={3} title="Register the agent" text="Mint its ERC-8004 identity and link it to the account, so merchants can look it up." state={register} done={!!agent?.agentId} locked={!agent} last>
            <Button className="self-start" onClick={onRegister} disabled={!agent || !!agent.agentId || register.tone === 'busy'}>
              Register identity
            </Button>
          </Step>
        </ol>
      </div>
    </Card>
  )
}

/** One step of the setup: a node on the rail (number, check, spinner or cross), its title, then its controls. */
function Step({ n, title, text, state, done, locked, last, children }: { n: number; title: string; text: string; state: StepState; done: boolean; locked?: boolean; last?: boolean; children: ReactNode }) {
  const tone = state.tone === 'busy' ? 'busy' : state.tone === 'error' ? 'error' : done ? 'done' : locked ? 'locked' : 'todo'
  const node = {
    busy: 'border-accent text-accent bg-surface',
    error: 'border-alert bg-alert text-on-accent',
    done: 'border-in bg-in text-on-accent',
    locked: 'border-line text-muted bg-surface',
    todo: 'border-accent text-accent bg-surface',
  }[tone]
  return (
    <li className="relative grid grid-cols-[32px_1fr] gap-4 pb-7 last:pb-0">
      {!last && <span aria-hidden="true" className={cn('absolute bottom-0 left-[15.5px] top-9 w-px', done ? 'bg-in/50' : 'bg-line')} />}
      <span className={cn('tabular grid size-8 place-items-center rounded-full border-[1.5px] text-[13px] font-[760]', node)}>
        {tone === 'busy' ? (
          <Loader2 className="size-4 motion-safe:animate-spin" strokeWidth={2.4} aria-hidden="true" />
        ) : tone === 'done' ? (
          <Check className="size-4" strokeWidth={2.8} aria-hidden="true" />
        ) : tone === 'error' ? (
          <X className="size-4" strokeWidth={2.8} aria-hidden="true" />
        ) : (
          n
        )}
        <span className="sr-only">{tone === 'done' ? ', done' : tone === 'busy' ? ', in progress' : tone === 'error' ? ', failed' : ''}</span>
      </span>
      <div className={cn('flex min-w-0 flex-col gap-3', locked && !done && 'opacity-60')}>
        <div className="pt-1">
          <h4 className="text-[15.5px] font-[720] text-ink">{title}</h4>
          <p className="mt-1 text-[13.5px] leading-[1.5] text-muted">{text}</p>
        </div>
        {children}
        <Status {...state} />
      </div>
    </li>
  )
}
