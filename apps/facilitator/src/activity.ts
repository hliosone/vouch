// Activity log for the dashboard, kept in memory and saved to a JSON file when persist() was called.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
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
let file: string | undefined;

/** Loads the saved log and saves every new entry to `path`. */
export function persist(path: string): void {
  file = path;
  try {
    log.push(...(JSON.parse(readFileSync(path, "utf8")) as Activity[]).slice(0, MAX));
  } catch {
    // No saved log yet.
  }
}

type Ctx = { paymentPayload: PaymentPayload; requirements: PaymentRequirements };
type Extra = { reason?: string; tx?: string };

/** First line of an error, without RPC URLs or call details. */
export const shortError = (e: unknown): string =>
  (e as { shortMessage?: string }).shortMessage ?? (e instanceof Error ? e.message.split("\n")[0]! : String(e));

export function record(ctx: Ctx, outcome: Activity["outcome"], extra: Extra = {}): void {
  const auth = (ctx.paymentPayload.payload as { authorization?: { from?: string } }).authorization;
  log.unshift({
    time: new Date().toISOString(),
    payer: auth?.from ?? "",
    // /verify is public, so only well-formed values reach the dashboard.
    payTo: /^0x[0-9a-fA-F]{40}$/.test(String(ctx.requirements.payTo)) ? ctx.requirements.payTo : "",
    amount: /^\d+$/.test(String(ctx.requirements.amount)) ? ctx.requirements.amount : "0",
    outcome,
    ...extra,
    resource: ctx.paymentPayload.resource?.url,
  });
  log.length = Math.min(log.length, MAX);
  if (file) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(log));
  }
}

/** Newest first. */
export function activity(): readonly Activity[] {
  return log;
}
