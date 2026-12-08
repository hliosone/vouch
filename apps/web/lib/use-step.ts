'use client'
import { useState } from 'react'
import { errorText } from './chain'

export type StepState = { tone?: 'busy' | 'ok' | 'error'; text?: string }

/** Runs one async action and keeps a status line for it. */
export function useStep() {
  const [state, setState] = useState<StepState>({})
  const run = async (busy: string, fn: () => Promise<string | void>) => {
    setState({ tone: 'busy', text: busy })
    try {
      setState({ tone: 'ok', text: (await fn()) || 'Done' })
    } catch (e) {
      setState({ tone: 'error', text: errorText(e) })
    }
  }
  return [state, run] as const
}
