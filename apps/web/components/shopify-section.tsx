import { Check, X } from 'lucide-react'

// Shopify mark from Simple Icons (CC0). Shopify is a trademark of Shopify Inc.; shown to say Vouch works with it.
function ShopifyMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#95BF47"
        d="M15.337 23.979l7.216-1.561s-2.604-17.613-2.625-17.73c-.018-.116-.114-.192-.211-.192s-1.929-.136-1.929-.136-1.275-1.274-1.439-1.411c-.045-.037-.075-.057-.121-.074l-.914 21.104h.023zM11.71 11.305s-.81-.424-1.774-.424c-1.447 0-1.504.906-1.504 1.141 0 1.232 3.24 1.715 3.24 4.629 0 2.295-1.44 3.76-3.406 3.76-2.354 0-3.54-1.465-3.54-1.465l.646-2.086s1.245 1.066 2.28 1.066c.675 0 .975-.545.975-.932 0-1.619-2.654-1.694-2.654-4.359-.034-2.237 1.571-4.416 4.827-4.416 1.257 0 1.875.361 1.875.361l-.945 2.715-.02.01zM11.17.83c.136 0 .271.038.405.135-.984.465-2.064 1.639-2.508 3.992-.656.213-1.293.405-1.889.578C7.697 3.75 8.951.84 11.17.84V.83zm1.235 2.949v.135c-.754.232-1.583.484-2.394.736.466-1.777 1.333-2.645 2.085-2.971.193.501.309 1.176.309 2.1zm.539-2.234c.694.074 1.141.867 1.429 1.755-.349.114-.735.231-1.158.366v-.252c0-.752-.096-1.371-.271-1.871v.002zm2.992 1.289c-.02 0-.06.021-.078.021s-.289.075-.714.21c-.423-1.233-1.176-2.37-2.508-2.37h-.115C12.135.209 11.669 0 11.265 0 8.159 0 6.675 3.877 6.21 5.846c-1.194.365-2.063.636-2.16.674-.675.213-.694.232-.772.87-.075.462-1.83 14.063-1.83 14.063L15.009 24l.927-21.166z"
      />
    </svg>
  )
}

const STEPS = [
  ['Set a rule per product', 'In the Shopify admin, each product gets a "Vouch required attributes" field: Over 18 for wine, EU region for an EU-only eSIM, nothing for a postcard.'],
  ['Agents buy over x402', 'The Vouch pay service turns the product into an x402 offer with its price in USDC and its rule. The facilitator checks the agent before any money moves.'],
  ['The order is marked paid', 'Once settled on Arc, the order is completed in Shopify with the transaction link in its note. No checkout change, no card fees.'],
]

const ORDERS: { item: string; rule: string; agent: string; ok: boolean; result: string }[] = [
  { item: 'Wine, Grand Cru', rule: 'Over 18', agent: 'agent with Over 18', ok: true, result: 'Order #1014 paid' },
  { item: 'EU travel eSIM', rule: 'EU region', agent: 'agent with a non-EU region', ok: false, result: 'MISSING_ATTRIBUTE' },
  { item: 'Wine, Grand Cru', rule: 'Over 18', agent: 'agent without Over 18', ok: false, result: 'MISSING_ATTRIBUTE' },
]

/** Landing section: the merchant side, through the Shopify plugin. */
export function ShopifySection() {
  return (
    <section id="shopify" aria-labelledby="shopify-title" className="mx-auto w-full max-w-[1120px] scroll-mt-16 px-4 py-16 sm:px-6 md:py-24">
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div>
          <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] font-[650] text-ink">
            <ShopifyMark className="size-5" />
            Shopify plugin
          </div>
          <h2 id="shopify-title" className="mt-5 max-w-[20ch] text-[30px] font-[740] leading-[1.1] tracking-[-0.03em] text-ink md:text-[40px]">
            Merchants sell to agents from the store they already run
          </h2>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-[1.6] text-muted md:text-[17px]">
            Vouch ships a pay service for Shopify. Any x402 API can use the same checks through our facilitator.
          </p>
          <ol className="mt-8 flex flex-col gap-5">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-[13px] font-[750] text-accent">{i + 1}</span>
                <div>
                  <p className="text-[16px] font-[700] text-ink">{title}</p>
                  <p className="mt-1 text-[14.5px] leading-[1.55] text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-line bg-surface p-5 shadow-[0_18px_48px_-22px_rgb(20_30_60/30%)]">
            <div className="flex items-center gap-2 text-[13px] font-[650] text-muted">
              <ShopifyMark className="size-4" />
              Product metafields
            </div>
            <p className="mt-3 text-[15px] font-[700] text-ink">Wine, Grand Cru (18+)</p>
            <div className="mt-3 rounded-[12px] border border-line bg-paper px-3 py-2.5">
              <p className="text-[12.5px] font-[650] text-muted">Vouch required attributes</p>
              <p className="mt-1 font-mono text-[13.5px] text-ink">{'{ "over18": "true" }'}</p>
            </div>
          </div>
          <div className="rounded-[20px] border border-line bg-surface p-5">
            <p className="text-[13px] font-[650] text-muted">Agent purchases, live on Arc Testnet</p>
            <ul className="mt-3 flex flex-col divide-y divide-line">
              {ORDERS.map((o) => (
                <li key={o.item + o.agent} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-[14.5px] font-[650] text-ink">{o.item}</p>
                    <p className="text-[13px] text-muted">
                      requires {o.rule}, {o.agent}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-[700] ${o.ok ? 'bg-in/10 text-in' : 'bg-alert/10 text-alert'}`}>
                    {o.ok ? <Check className="size-3.5" strokeWidth={2.6} /> : <X className="size-3.5" strokeWidth={2.6} />}
                    {o.result}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
