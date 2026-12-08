// What setup creates for each agent role: delegated attributes, policy, ERC-8004 URI, funding.
import { parseUnits, type Address, type Hex } from "viem";
import type { Disclosure, Policy } from "@vouch/core";
import type { Attestation } from "./attestation.js";
import type { AgentRole } from "./env.js";

const ATTRS: Record<AgentRole, string[]> = { AGENT: ["over18", "region"], AGENT_NODELEG: ["region"] };
const DEFAULT_FUND: Record<AgentRole, string> = { AGENT: "15", AGENT_NODELEG: "2" };
const usdc = (amount: string) => parseUnits(amount, 6);

export function delegation(role: AgentRole, a: Pick<Attestation, "disclosures" | "leaves">) {
  const disclosures: Disclosure[] = [];
  const leaves: Hex[] = [];
  for (const key of ATTRS[role]) {
    const d = a.disclosures.find((x) => x.key === key);
    if (!d || !a.leaves[key]) throw new Error(`attestation has no ${key} attribute`);
    disclosures.push(d);
    leaves.push(a.leaves[key]);
  }
  return { disclosures, leaves };
}

export function policy(merchant: Address, now: bigint): Policy {
  return { perTxCap: usdc("10"), budget: usdc("30"), expiresAt: now + 86_400n, payees: [merchant] };
}

export function agentURI(name: string, account: Address): string {
  const json = JSON.stringify({ name, account });
  return `data:application/json;base64,${Buffer.from(json).toString("base64")}`;
}

/** USDC moved from the human to the account. Env overrides keep testnet spend minimal. */
export function fundAmount(role: AgentRole, env: Record<string, string | undefined> = process.env): bigint {
  return usdc(env[`${role}_FUND_USDC`] || DEFAULT_FUND[role]);
}
