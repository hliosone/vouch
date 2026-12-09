'use client'
// A small card at the bottom right that says, before MetaMask opens, what it is about to ask and why.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, PenLine, Send, TriangleAlert, X } from 'lucide-react'
import { errorText } from '@/lib/chain'
import { cn } from '@/lib/cn'

export type Step = { kind: 'signature' | 'transaction'; title: string; detail: string }
export type SignController = { at(i: number): void; done(): void; fail(message: string): void }

type Guide = { id: number; title: string; steps: Step[]; at: number; phase: 'run' | 'done' | 'fail' | 'leaving'; message?: string }

const TAG = { signature: 'Free signature, no gas', transaction: 'Transaction, about 0.002 USDC gas' } as const

const Ctx = createContext<{ start: (title: string, steps: Step[]) => SignController } | null>(null)

export function useSignGuide() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useSignGuide needs a SignGuideProvider')
  return ctx
}

/** Runs `fn` with the guide following it: done when it resolves, the error shown when it throws (and rethrown). */
export async function guided<T>(g: SignController, fn: (onStep: (i: number) => void) => Promise<T>): Promise<T> {
  try {
    const out = await fn((i) => g.at(i))
    g.done()
    return out
  } catch (e) {
    g.fail(errorText(e))
    throw e
  }
}

export function SignGuideProvider({ children }: { children: ReactNode }) {
  const [guide, setGuide] = useState<Guide>()
  const seq = useRef(0)
  const timers = useRef<number[]>([])

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  useEffect(() => clear, [])

  const start = useCallback((title: string, steps: Step[]): SignController => {
    clear()
    const id = ++seq.current
    setGuide({ id, title, steps, at: -1, phase: 'run' })
    // A newer action replaces this one: its late calls change nothing.
    const update = (fn: (g: Guide) => Guide) => setGuide((g) => (g && g.id === id ? fn(g) : g))
    return {
      at: (i) => update((g) => ({ ...g, at: i })),
      done: () => {
        update((g) => ({ ...g, at: g.steps.length, phase: 'done' }))
        timers.current.push(
          window.setTimeout(() => update((g) => ({ ...g, phase: 'leaving' })), 2500),
          window.setTimeout(() => setGuide((g) => (g && g.id === id ? undefined : g)), 2800),
        )
      },
      fail: (message) => update((g) => ({ ...g, phase: 'fail', message })),
    }
  }, [])

  return (
    <Ctx.Provider value={{ start }}>
      {children}
      {guide && <GuideCard guide={guide} onClose={() => setGuide(undefined)} />}
    </Ctx.Provider>
  )
}

function GuideCard({ guide, onClose }: { guide: Guide; onClose: () => void }) {
  const { title, steps, phase, message } = guide
  // Before the first wallet request the first step is current, still being prepared.
  const current = Math.max(guide.at, 0)
  const ok = phase === 'done' || phase === 'leaving'
  return (
    <aside
      aria-label="What MetaMask will ask"
      className={cn(
        'fixed inset-x-3 bottom-3 z-50 max-h-[70svh] overflow-y-auto rounded-[20px] border border-line bg-surface p-4 shadow-[var(--shadow-float)] transition-opacity duration-300 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]',
        'motion-safe:animate-[v-rise_0.35s_var(--ease-out-soft)]',
        phase === 'leaving' && 'opacity-0',
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-caps text-muted">{ok ? 'Done' : phase === 'fail' ? 'Stopped' : `Step ${Math.min(current + 1, steps.length)} of ${steps.length}`}</p>
          <h2 className="mt-1 text-[15px] font-[740] leading-[1.3] text-ink">{title}</h2>
        </div>
        {phase === 'fail' && (
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink">
            <X className="size-4" strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </header>

      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((s, i) => {
          const done = ok || i < current
          const now = !ok && i === current
          const failed = now && phase === 'fail'
          const Icon = s.kind === 'signature' ? PenLine : Send
          return (
            <li
              key={i}
              aria-current={now ? 'step' : undefined}
              className={cn('rounded-[14px] border p-3 transition-colors', now ? (failed ? 'border-alert/40' : 'border-accent/45') : 'border-transparent', !done && !now && 'opacity-55')}
              style={now ? { background: `color-mix(in srgb, var(--${failed ? 'alert' : 'accent'}) 7%, transparent)` } : undefined}
            >
              <div className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'tabular mt-px grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] text-[12px] font-[760]',
                    done ? 'border-in bg-in text-on-accent' : failed ? 'border-alert text-alert' : now ? 'border-accent text-accent motion-safe:animate-[v-ring_1.8s_ease-out_infinite]' : 'border-line text-muted',
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : failed ? <X className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <div className="min-w-0">
                  <p className={cn('text-[14px] font-[700] leading-[1.35]', done || now ? 'text-ink' : 'text-muted')}>
                    {s.title}
                    <span className="sr-only">{done ? ', done' : now ? ', current step' : ', next'}</span>
                  </p>
                  <p className={cn('mt-1 inline-flex items-center gap-1 text-[12px] font-[650]', s.kind === 'signature' ? 'text-in' : 'text-muted')}>
                    <Icon className="size-3" strokeWidth={2.2} aria-hidden="true" />
                    {TAG[s.kind]}
                  </p>
                  <p className="mt-1 text-[13px] leading-[1.45] text-muted">{s.detail}</p>
                  {now && phase === 'run' && (
                    <p className="mt-2 text-[13px] font-[700] text-accent" role="status">
                      {guide.at < 0 ? 'Preparing the request...' : s.kind === 'signature' ? 'Confirm in MetaMask' : 'Confirm in MetaMask, then Arc settles it'}
                    </p>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      {ok && (
        <p className="mt-3 flex items-center gap-1.5 text-[13.5px] font-[700] text-in" role="status">
          <Check className="size-4" strokeWidth={2.6} aria-hidden="true" />
          All done
        </p>
      )}
      {phase === 'fail' && (
        <p className="mt-3 flex items-start gap-2 break-words text-[13px] font-[600] text-alert" role="alert">
          <TriangleAlert className="mt-px size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="min-w-0">{message}</span>
        </p>
      )}
    </aside>
  )
}
