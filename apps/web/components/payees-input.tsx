'use client'
import { useState } from 'react'
import { isAddress, type Address } from 'viem'
import { Plus, X } from 'lucide-react'
import { config } from '@/lib/config'
import { Button, Input } from './ui'

const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`
const name = (a: string) => (config.merchant && a.toLowerCase() === config.merchant.toLowerCase() ? 'Demo merchant (API and Shopify)' : 'Merchant')

/** The merchants an agent may pay: one row each, add by address, remove with the cross. */
export function PayeesInput({ value, onChange }: { value: Address[]; onChange: (v: Address[]) => void }) {
  const [draft, setDraft] = useState('')
  const valid = isAddress(draft) && !value.some((a) => a.toLowerCase() === draft.toLowerCase())
  const add = () => {
    if (!valid) return
    onChange([...value, draft as Address])
    setDraft('')
  }
  return (
    <div className="flex flex-col gap-2">
      {value.length === 0 && <p className="text-[13px] text-alert">No merchant: the agent cannot pay anyone.</p>}
      {value.map((a) => (
        <div key={a} className="flex items-center justify-between gap-3 rounded-[12px] border border-line px-3 py-2 text-[14px]">
          <span className="min-w-0 truncate">
            <span className="font-[650] text-ink">{name(a)}</span> <span className="font-mono text-[13px] text-muted">{short(a)}</span>
          </span>
          <button type="button" onClick={() => onChange(value.filter((x) => x !== a))} aria-label={`Remove ${a}`} className="rounded-full p-1 text-muted hover:text-alert">
            <X className="size-4" strokeWidth={2} />
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value.trim())} placeholder="Add a merchant address 0x..." spellCheck={false} className="flex-1" />
        <Button variant="secondary" onClick={add} disabled={!valid} aria-label="Add merchant">
          <Plus className="size-4" strokeWidth={2} />
        </Button>
      </div>
    </div>
  )
}
