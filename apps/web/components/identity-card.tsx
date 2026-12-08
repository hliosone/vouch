'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import type { Address } from 'viem'
import { txUrl, errorText } from '@/lib/chain'
import { attestationCurrent, getSession, startSession, toIdentity, type Started } from '@/lib/issuer'
import { saveIdentity, type Identity } from '@/lib/store'
import { Button, Card, HashChip, Row, Status } from './ui'

const LABELS: Record<string, string> = { over18: 'Over 18', region: 'Region' }
const show = (v: string) => (v === 'true' ? 'Yes' : v === 'false' ? 'No' : v)

export function IdentityCard({ human, identity, onIdentity }: { human: Address; identity?: Identity; onIdentity: (i: Identity) => void }) {
  const [session, setSession] = useState<Started>()
  const [error, setError] = useState<string>()
  const [current, setCurrent] = useState(true)

  // Another verification for this address (dashboard elsewhere, CLI) replaces the root and voids these disclosures.
  useEffect(() => {
    if (identity) attestationCurrent(human, identity.root).then(setCurrent).catch(() => setCurrent(true))
  }, [human, identity])

  const start = async () => {
    setError(undefined)
    try {
      setSession(await startSession(human))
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
      const id = toIdentity(human, view)
      saveIdentity(human, id)
      onIdentity(id)
    }, 2000)
    return () => clearInterval(timer)
  }, [session, human, onIdentity])

  const pending = !!session
  return (
    <Card title="Identity" aside={identity && (current ? <span className="text-[13px] font-[650] text-in">Verified</span> : <span className="text-[13px] font-[650] text-alert">Outdated</span>)}>
      {identity && !pending ? (
        <div className="flex flex-col gap-1">
          {Object.entries(identity.attributes).map(([k, v]) => (
            <Row key={k} label={LABELS[k] ?? k}>
              {show(v)}
            </Row>
          ))}
          {identity.txHash && (
            <Row label="Attestation">
              <HashChip value={identity.txHash} href={txUrl(identity.txHash)} />
            </Row>
          )}
          {!current && <p className="mt-2 text-[14px] text-alert">This attestation is no longer the one on-chain. Verify again.</p>}
          <Button variant="secondary" className="mt-4 self-start" onClick={start}>
            Verify again
          </Button>
        </div>
      ) : session ? (
        <Pending url={session.link} />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-[14px] text-muted">Prove you are over 18 with your EU wallet. Only predicates are kept, never your birthdate.</p>
          <Button className="self-start" onClick={start}>
            Verify with EU wallet
          </Button>
        </div>
      )}
      <div className="mt-3">
        <Status text={error} tone="error" />
      </div>
    </Card>
  )
}

function Pending({ url }: { url: string }) {
  const [qr, setQr] = useState<string>()
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 240 }).then(setQr)
  }, [url])
  return (
    <div className="flex flex-col items-start gap-4">
      {qr && <img src={qr} alt="Scan with your EU wallet" width={200} height={200} className="rounded-[12px] border border-line" />}
      <a href={url} className="text-[14px] font-[650] underline decoration-line underline-offset-4 hover:decoration-ink">
        Open in wallet on this device
      </a>
      <Status text="Waiting for the wallet..." tone="busy" />
    </div>
  )
}
