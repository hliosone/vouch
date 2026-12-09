'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Check, IdCard, Smartphone, TriangleAlert, X } from 'lucide-react'
import type { Address } from 'viem'
import { txUrl, errorText } from '@/lib/chain'
import { attestationCurrent, getSession, startSession, toIdentity, type Started } from '@/lib/issuer'
import { saveIdentity, type Identity } from '@/lib/store'
import { guided, useSignGuide } from './sign-guide'
import { Button, Card, HashChip, Pill, Row, Status } from './ui'

const LABELS: Record<string, string> = { over18: 'Over 18', region: 'EU region' }
// Every attribute is a yes or no answer: over18 is true or false, region is EU or NON_EU.
const show = (v: string) => (v === 'true' || v === 'EU' ? 'Yes' : v === 'false' || v === 'NON_EU' ? 'No' : v)
const isNo = (v: string) => v === 'false' || v === 'NON_EU'

export function IdentityCard({ human, identity, onIdentity }: { human: Address; identity?: Identity; onIdentity: (i: Identity) => void }) {
  const [session, setSession] = useState<Started>()
  const [error, setError] = useState<string>()
  const [current, setCurrent] = useState(true)
  const guide = useSignGuide()

  // Another verification for this address (dashboard elsewhere, CLI) replaces the root and voids these disclosures.
  useEffect(() => {
    if (identity) attestationCurrent(human, identity.root).then(setCurrent).catch(() => setCurrent(true))
  }, [human, identity])

  const start = async (title: string, demo = false) => {
    setError(undefined)
    const g = guide.start(title, [
      {
        kind: 'signature',
        title: 'Sign the attestation request',
        detail: 'Proves you own this address so the issuer can attest it. Nothing is spent and no transaction is sent.',
      },
    ])
    try {
      setSession(await guided(g, (onStep) => startSession(human, demo, onStep)))
    } catch (e) {
      setError(errorText(e))
    }
  }

  // Poll the issuer until the wallet presentation is done and the root is attested.
  useEffect(() => {
    if (!session) return
    const timer = setInterval(async () => {
      const view = await getSession(session.id).catch(() => undefined)
      if (!view || view.state === 'pending') return
      setSession(undefined)
      if (view.state !== 'verified') return setError(view.cause || 'Verification failed')
      const id = toIdentity(human, view, session.mode === 'mock')
      saveIdentity(human, id)
      onIdentity(id)
    }, 2000)
    return () => clearInterval(timer)
  }, [session, human, onIdentity])

  const pending = !!session
  const badge =
    identity &&
    (current ? (
      <Pill tone="in">
        <Check className="size-3" strokeWidth={2.8} aria-hidden="true" />
        {identity.demo ? 'Demo identity' : 'Verified with EUDI'}
      </Pill>
    ) : (
      <Pill tone="alert">
        <TriangleAlert className="size-3" strokeWidth={2.4} aria-hidden="true" />
        Outdated
      </Pill>
    ))

  return (
    <Card title="Identity" aside={badge}>
      {identity && !pending ? (
        <div className="flex flex-col">
          <ul className="grid grid-cols-2 gap-2.5">
            {Object.entries(identity.attributes).map(([k, v]) => {
              const no = isNo(v)
              return (
                <li key={k} className="flex items-center gap-3 rounded-[14px] border border-line bg-paper px-3.5 py-3">
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-full ${no ? 'text-muted' : 'text-in'}`}
                    style={{ background: `color-mix(in srgb, var(--${no ? 'muted' : 'in'}) 13%, transparent)` }}
                  >
                    {no ? <X className="size-3.5" strokeWidth={2.6} aria-hidden="true" /> : <Check className="size-3.5" strokeWidth={2.8} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[12.5px] font-[600] text-muted">{LABELS[k] ?? k}</span>
                    <span className="block truncate text-[15px] font-[720] text-ink">{show(v)}</span>
                  </span>
                </li>
              )
            })}
          </ul>
          {identity.txHash && (
            <div className="mt-3">
              <Row label="Attestation">
                <HashChip value={identity.txHash} href={txUrl(identity.txHash)} />
              </Row>
            </div>
          )}
          {!current && (
            <p className="mt-3 flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[14px] font-[550] text-alert" style={{ background: 'color-mix(in srgb, var(--alert) 9%, transparent)' }}>
              <TriangleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              This attestation is no longer the one on-chain. Verify again.
            </p>
          )}
          <Button variant="secondary" className="mt-4 self-start" onClick={() => start('Verify again')}>
            Verify again
          </Button>
        </div>
      ) : session ? (
        <Pending url={session.link} />
      ) : (
        <div className="flex flex-col items-start gap-5 sm:flex-row">
          <span className="grid size-14 shrink-0 place-items-center rounded-[16px] text-accent" style={{ background: 'color-mix(in srgb, var(--accent) 10%, transparent)' }}>
            <IdCard className="size-7" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="flex min-w-0 flex-col items-start gap-3">
            <p className="text-[16px] font-[720] text-ink">Verify once with your EU identity wallet</p>
            <div className="flex flex-wrap gap-2">
              <Pill tone="accent">Over 18</Pill>
              <Pill tone="accent">EU region</Pill>
            </div>
            <p className="text-[14px] leading-[1.55] text-muted">
              Only yes or no answers go on-chain, as a salted root. Never your birth date or your country. Merchants choose which attributes they require, and you pick which ones each agent gets.
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              <Button onClick={() => start('Verify with EU wallet')}>Verify with EU wallet</Button>
              <Button variant="secondary" onClick={() => start('Use a demo identity', true)}>No EUDI wallet? Use a demo identity</Button>
            </div>
          </div>
        </div>
      )}
      <div className="mt-3">
        <Status text={error} tone="error" />
      </div>
    </Card>
  )
}

/** The QR in a scan frame, the same-device link, and the wait. */
function Pending({ url }: { url: string }) {
  const [qr, setQr] = useState<string>()
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 240 }).then(setQr)
  }, [url])
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
      <div className="relative grid size-[212px] shrink-0 place-items-center rounded-[18px] bg-paper p-3">
        {/* Corner brackets of a viewfinder. */}
        {['left-0 top-0 border-l-2 border-t-2 rounded-tl-[18px]', 'right-0 top-0 border-r-2 border-t-2 rounded-tr-[18px]', 'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-[18px]', 'bottom-0 right-0 border-b-2 border-r-2 rounded-br-[18px]'].map((c) => (
          <span key={c} aria-hidden="true" className={`absolute size-7 border-accent ${c}`} />
        ))}
        {qr ? (
          <img src={qr} alt="Scan with your EU wallet" width={184} height={184} className="rounded-[10px] bg-white p-1" />
        ) : (
          <span className="size-[184px] rounded-[10px] bg-line motion-safe:animate-[v-pulse_1.4s_ease-in-out_infinite]" aria-hidden="true" />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-x-5 top-5 h-[2px] rounded-full bg-accent/70 shadow-[0_0_12px_var(--accent)] [--scan:168px] motion-safe:animate-[v-scan_2.8s_ease-in-out_infinite] motion-reduce:hidden"
        />
      </div>
      <div className="flex flex-col items-center gap-3 text-center sm:items-start sm:text-left">
        <p className="text-[16px] font-[720] text-ink">Scan with your EU wallet</p>
        <p className="max-w-[30ch] text-[14px] leading-[1.55] text-muted">Approve the request in your wallet. This page updates on its own once the root is on-chain.</p>
        <a href={url} className="inline-flex min-h-11 items-center gap-2 rounded-[12px] border border-line bg-surface px-3.5 text-[14px] font-[650] text-ink hover:border-ink/30">
          <Smartphone className="size-4" strokeWidth={1.8} aria-hidden="true" />
          Open in wallet on this device
        </a>
        <Status text="Waiting for the wallet..." tone="busy" />
      </div>
    </div>
  )
}
