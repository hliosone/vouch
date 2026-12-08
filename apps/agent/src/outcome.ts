import type { HTTPResourceResponse } from "@x402/core/client";
import { ARC } from "@vouch/core";

/** Readable lines for one paid request: status, the vouch reason if refused, the explorer link if paid. */
export function outcomeLines(r: HTTPResourceResponse): string[] {
  const lines = [`status: ${r.status}`];
  const header = (r.header ?? {}) as { transaction?: string; error?: string; errorReason?: string };
  const paid = r.paymentStatus === "settled";
  lines.push(`paid: ${paid ? "yes" : "no"}`);
  if (paid && header.transaction) lines.push(`tx: ${ARC.explorer}/tx/${header.transaction}`);

  const error = header.errorReason || header.error;
  if (!paid && error) {
    const vouch = /vouch:([A-Z_]+)/.exec(error);
    lines.push(vouch ? `vouch reason: ${vouch[1]}` : `error: ${error}`);
  }
  return lines;
}
