import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { expect, it } from "vitest";
import { activity, record } from "./activity.js";

const ctx = (n: number) => ({
  paymentPayload: {
    payload: { authorization: { from: "0xpayer" } },
    resource: { url: `https://shop/${n}` },
  } as unknown as PaymentPayload,
  requirements: { payTo: "0xmerchant", amount: String(n) } as PaymentRequirements,
});

it("keeps the newest 200 entries, newest first", () => {
  for (let n = 0; n < 205; n++) record(ctx(n), "paid", { tx: `0x${n}` });
  record(ctx(999), "refused", { reason: "vouch:REVOKED" });

  const log = activity();
  expect(log).toHaveLength(200);
  expect(log[0]).toMatchObject({ payer: "0xpayer", amount: "999", outcome: "refused", reason: "vouch:REVOKED" });
  expect(log[0].resource).toBe("https://shop/999");
  expect(log[1].tx).toBe("0x204");
});
