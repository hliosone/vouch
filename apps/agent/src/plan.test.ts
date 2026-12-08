import { describe, expect, it } from "vitest";
import { buildAttributeTree, leafHash } from "@vouch/core";
import { agentURI, delegation, fundAmount, policy } from "./plan.js";

const human = "0x1111111111111111111111111111111111111111";
const merchant = "0x3333333333333333333333333333333333333333";
const tree = buildAttributeTree(human, [
  { key: "over18", value: "true" },
  { key: "region", value: "EU" },
]);

describe("plan", () => {
  it("delegates over18 and region to AGENT, region only to AGENT_NODELEG", () => {
    const full = delegation("AGENT", tree);
    expect(full.disclosures.map((d) => d.key).sort()).toEqual(["over18", "region"]);
    expect(full.leaves).toEqual(full.disclosures.map((d) => leafHash(human, d)));

    const noleg = delegation("AGENT_NODELEG", tree);
    expect(noleg.disclosures.map((d) => d.key)).toEqual(["region"]);
    expect(noleg.leaves).toEqual([tree.leaves.region]);
  });

  it("fails when the attestation lacks a delegated attribute", () => {
    expect(() => delegation("AGENT", { ...tree, disclosures: tree.disclosures.filter((d) => d.key !== "over18") })).toThrow(
      "over18",
    );
  });

  it("builds the demo policy: 10 per tx, 30 budget, 24 h, merchant only", () => {
    expect(policy(merchant, 1000n)).toEqual({
      perTxCap: 10_000_000n,
      budget: 30_000_000n,
      expiresAt: 1000n + 86_400n,
      payees: [merchant],
    });
  });

  it("encodes the agent URI as base64 JSON", () => {
    const uri = agentURI("AGENT", merchant);
    expect(uri.startsWith("data:application/json;base64,")).toBe(true);
    const json = JSON.parse(Buffer.from(uri.split(",")[1], "base64").toString());
    expect(json).toEqual({ name: "AGENT", account: merchant });
  });

  it("reads fund amounts from env with small defaults", () => {
    expect(fundAmount("AGENT", {})).toBe(15_000_000n);
    expect(fundAmount("AGENT_NODELEG", {})).toBe(2_000_000n);
    expect(fundAmount("AGENT", { AGENT_FUND_USDC: "0.5" })).toBe(500_000n);
  });
});
