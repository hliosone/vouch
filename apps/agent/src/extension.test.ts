import { describe, expect, it } from "vitest";
import type { PaymentPayload, PaymentRequired, PaymentRequirements } from "@x402/core/types";
import { ARC, buildAttributeTree, type AgentBundle, type VouchPayload } from "@vouch/core";
import { vouchExtension } from "./extension.js";

const human = "0x1111111111111111111111111111111111111111";
const { disclosures } = buildAttributeTree(human, [
  { key: "over18", value: "true" },
  { key: "region", value: "EU" },
]);
const bundle: AgentBundle = {
  account: "0x2222222222222222222222222222222222222222",
  agentId: "7",
  signer: "0x4444444444444444444444444444444444444444",
  disclosures,
};

function accepted(required?: Record<string, string>): PaymentRequirements {
  return {
    scheme: "exact",
    network: ARC.network,
    asset: ARC.usdc,
    amount: "5000000",
    payTo: "0x3333333333333333333333333333333333333333",
    maxTimeoutSeconds: 300,
    extra: required ? { name: "USDC", version: "2", vouch: { requiredAttributes: required } } : { name: "USDC", version: "2" },
  };
}

const payload = (req: PaymentRequirements): PaymentPayload => ({
  x402Version: 2,
  accepted: req,
  payload: { signature: "0x" },
  extensions: { other: { keep: true } },
});
const required = (req: PaymentRequirements): PaymentRequired => ({ x402Version: 2, resource: { url: "http://x" }, accepts: [req] } as PaymentRequired);

describe("vouchExtension", () => {
  it("adds agentId and only the disclosures the accepted requirement asks for", async () => {
    const req = accepted({ region: "EU" });
    const out = await vouchExtension(bundle).enrichPaymentPayload!(payload(req), required(req));
    const vouch = out.extensions?.vouch as VouchPayload;
    expect(vouch.agentId).toBe("7");
    expect(vouch.disclosures.map((d) => d.key)).toEqual(["region"]);
    expect(out.extensions?.other).toEqual({ keep: true });
  });

  it("sends the agentId with no disclosures when nothing is required", async () => {
    const req = accepted();
    const out = await vouchExtension(bundle).enrichPaymentPayload!(payload(req), required(req));
    expect(out.extensions?.vouch).toEqual({ agentId: "7", disclosures: [] });
  });

  it("uses the key vouch", () => {
    expect(vouchExtension(bundle).key).toBe("vouch");
  });
});
