// The agent pass: Zecca's card art (components/landing/card-art.tsx) recut for Vouch. Deep navy, hairline Arc blue
// arcs rising from the lower edge, the wordmark, the agent, the attributes it holds and its limits.
// Sizes are in container units, so the same drawing works in the hero and on the dashboard.
import { cn } from '@/lib/cn'

const ARCS = Array.from({ length: 7 }, (_, i) => 46 + i * 34)
const CX = 456
const CY = 392

function ArcArt({ dim }: { dim?: boolean }) {
  // The fourth arc is the payment path, a shade brighter, with the payment on it.
  const r = ARCS[3]
  const a = (-58 * Math.PI) / 180
  return (
    <svg viewBox="0 0 600 378" className="absolute inset-0 h-full w-full" fill="none" strokeLinecap="round" aria-hidden="true">
      <g stroke={dim ? '#7d8aa8' : '#5b8cff'} strokeWidth={1.3} opacity={dim ? 0.35 : 0.55}>
        {ARCS.map((r) => (
          <path key={r} d={`M ${CX - r} ${CY} A ${r} ${r} 0 0 1 ${CX + r} ${CY}`} />
        ))}
        <path d={`M ${CX} ${CY - ARCS[6] - 18} V ${CY - ARCS[6] - 6}`} />
      </g>
      {!dim && (
        <g>
          <path d={`M ${CX - r} ${CY} A ${r} ${r} 0 0 1 ${CX + r * Math.cos(a)} ${CY + r * Math.sin(a)}`} stroke="#9dbaff" strokeWidth={1.8} />
          <circle cx={CX + r * Math.cos(a)} cy={CY + r * Math.sin(a)} r={5} fill="#cfe0ff" />
          <circle cx={CX + r * Math.cos(a)} cy={CY + r * Math.sin(a)} r={12} stroke="#9dbaff" strokeWidth={1} opacity={0.5} />
        </g>
      )}
    </svg>
  )
}

/** How an attribute reads everywhere: "Over 18", "EU region". Region comes from the PID nationality, EU or NON_EU. */
export function attrLabel(key: string, value?: string) {
  if (key === 'over18') return 'Over 18'
  if (key === 'region') return value === 'NON_EU' ? 'Non-EU region' : 'EU region'
  return value && value !== 'true' ? `${key} ${value}` : key
}

export type PassStatus = { text: string; tone: 'in' | 'alert' }

export function AgentPass({
  name,
  attributes,
  cap,
  budget,
  status,
  className,
}: {
  name: string
  attributes: string[]
  cap: string
  budget: string
  status?: PassStatus
  className?: string
}) {
  const dim = status?.tone === 'alert'
  return (
    <div className={cn('@container', className)}>
      <div
        className="relative aspect-[85.6/54] w-full overflow-hidden rounded-[5.5cqi] text-[#eef2fa] shadow-[0_30px_60px_-28px_rgb(8_20_60/60%),0_10px_20px_-12px_rgb(8_20_60/35%)] ring-1 ring-white/10 transition-[filter] duration-300"
        style={{ background: 'linear-gradient(135deg, #172a5c 0%, #0b1538 52%, #050a1c 100%)', filter: dim ? 'saturate(0.35)' : undefined }}
      >
        <ArcArt dim={dim} />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 18% 8%, rgb(140 175 255 / 22%), transparent 52%)' }} />
        {/* Darkens the arcs under the limits, so the figures stay clear of the line art. */}
        <div className="absolute inset-0" style={{ background: 'radial-gradient(52% 44% at 84% 90%, rgb(5 10 28 / 88%) 30%, transparent)' }} />
        <div className="relative flex h-full flex-col justify-between p-[6cqi]">
          <div className="flex items-start justify-between gap-[3cqi]">
            <span className="flex items-center gap-[1.6cqi]">
              <svg viewBox="0 0 24 24" className="size-[5cqi]" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 17 A 9 9 0 0 1 21 17" stroke="#7fa6ff" strokeWidth={1.8} />
                <path d="M7.5 15.5 L 10.8 18.8 L 16.8 11.6" stroke="#eef2fa" strokeWidth={2.2} />
              </svg>
              <span className="font-display text-[4.2cqi] font-medium uppercase leading-none tracking-[0.26em]">Vouch</span>
            </span>
            {status && (
              <span
                className={cn('inline-flex items-center gap-[1.2cqi] rounded-full px-[2.4cqi] py-[1.2cqi] text-[2.7cqi] font-[700] leading-none', dim ? 'text-[#ffb3a3]' : 'text-[#7fe0bd]')}
                style={{ background: dim ? 'rgb(240 116 92 / 16%)' : 'rgb(76 194 155 / 16%)' }}
              >
                <span className={cn('size-[1.4cqi] rounded-full', dim ? 'bg-[#f0745c]' : 'bg-[#4cc29b]')} />
                {status.text}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <div className="text-[2.4cqi] font-[650] uppercase tracking-[0.16em] text-[#eef2fa]/55">Agent pass</div>
            <div className="mt-[0.8cqi] truncate text-[6.2cqi] font-[720] leading-[1.05] tracking-[-0.02em]">{name}</div>
          </div>

          <div className="flex items-end justify-between gap-[3cqi]">
            <div className="flex min-w-0 flex-wrap gap-[1.4cqi]">
              {attributes.length ? (
                attributes.map((a) => (
                  <span key={a} className="rounded-full border border-[#7fa6ff]/40 bg-[#5b8cff]/15 px-[2.2cqi] py-[1.1cqi] text-[2.6cqi] font-[680] leading-none text-[#dfe8ff]">
                    {a}
                  </span>
                ))
              ) : (
                <span className="text-[2.6cqi] font-[600] text-[#eef2fa]/55">No attributes</span>
              )}
            </div>
            <dl className="flex shrink-0 gap-[4cqi] text-right">
              <div>
                <dt className="text-[2.2cqi] font-[650] uppercase tracking-[0.14em] text-[#eef2fa]/55">Per payment</dt>
                <dd className="tabular mt-[0.6cqi] text-[3.6cqi] font-[700]">{cap}</dd>
              </div>
              <div>
                <dt className="text-[2.2cqi] font-[650] uppercase tracking-[0.14em] text-[#eef2fa]/55">Budget</dt>
                <dd className="tabular mt-[0.6cqi] text-[3.6cqi] font-[700]">{budget}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  )
}
