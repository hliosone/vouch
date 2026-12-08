// In-memory activity log for the dashboard. Lost on restart, which is fine for a demo facilitator.
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";

export type Activity = {
  time: string;
  payer: string;
  payTo: string;
  amount: string;
  outcome: "paid" | "refused";
  reason?: string;
  tx?: string;
  resource?: string;
};

const MAX = 200;
const log: Activity[] = [];

type Ctx = { paymentPayload: PaymentPayload; requirements: PaymentRequirements };
type Extra = { reason?: string; tx?: string };

export function record(ctx: Ctx, outcome: Activity["outcome"], extra: Extra = {}): void {
  const auth = (ctx.paymentPayload.payload as { authorization?: { from?: string } }).authorization;
  log.unshift({
    time: new Date().toISOString(),
    payer: auth?.from ?? "",
    payTo: ctx.requirements.payTo,
    amount: ctx.requirements.amount,
    outcome,
    ...extra,
    resource: ctx.paymentPayload.resource?.url,
  });
  log.length = Math.min(log.length, MAX);
}

/** Newest first. */
export function activity(): readonly Activity[] {
  return log;
}
