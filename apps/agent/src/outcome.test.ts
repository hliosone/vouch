import { describe, expect, it } from "vitest";
import { ARC } from "@vouch/core";
import { outcomeLines } from "./outcome.js";

const tx = `0x${"ab".repeat(32)}`;

describe("outcomeLines", () => {
  it("prints the explorer link when settled", () => {
    const lines = outcomeLines({
      status: 200,
      paymentStatus: "settled",
      body: { demo: true },
      header: { success: true, transaction: tx, network: ARC.network },
    });
    expect(lines).toContain("paid: yes");
    expect(lines).toContain(`tx: ${ARC.explorer}/tx/${tx}`);
  });

  it("prints the vouch reason when the facilitator refused at verify", () => {
    const lines = outcomeLines({
      status: 402,
      paymentStatus: "payment_required",
      body: {},
      header: { x402Version: 2, error: "vouch:MISSING_ATTRIBUTE", resource: { url: "x" }, accepts: [] },
    });
    expect(lines).toContain("paid: no");
    expect(lines).toContain("vouch reason: MISSING_ATTRIBUTE");
  });

  it("prints the vouch reason when settlement failed", () => {
    const lines = outcomeLines({
      status: 402,
      paymentStatus: "settle_failed",
      body: {},
      header: { success: false, errorReason: "vouch:REVOKED", transaction: "", network: ARC.network },
    });
    expect(lines).toContain("vouch reason: REVOKED");
  });

  it("prints a non vouch error as is", () => {
    const lines = outcomeLines({
      status: 402,
      paymentStatus: "payment_required",
      body: {},
      header: { x402Version: 2, error: "insufficient_funds", resource: { url: "x" }, accepts: [] },
    });
    expect(lines).toContain("error: insufficient_funds");
  });
});
