// Vouch MCP server (stdio, JSON-RPC 2.0): lets an AI assistant pay over x402 through its Vouch AgentAccount.
// The assistant only gets tools; the agent key stays in this process (root .env) and the account policy limits it.
// Env: VOUCH_BUNDLE (default .vouch/agents/DASHBOARD.json), VOUCH_KEY_ROLE (default AGENT, uses <ROLE>_PK),
//      MERCHANT_URL and SHOP_URL (default: the Railway deployment).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { createInterface } from "node:readline";
import { createPublicClient, erc20Abi, formatUnits, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet } from "viem/chains";
import { wrapFetchWithPayment, x402Client, x402HTTPClient } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { ARC, agentAccountAbi, type AgentBundle } from "@vouch/core";
import { need, ROOT } from "./env.js";
import { agentSigner } from "./signer.js";
import { vouchExtension } from "./extension.js";
import { outcomeLines } from "./outcome.js";

const MERCHANT = process.env.MERCHANT_URL || "https://merchant-production-6a02263d.up.railway.app";
const SHOP = process.env.SHOP_URL || "https://shopify-production-7aafdf00.up.railway.app";
const BUNDLE = process.env.VOUCH_BUNDLE || `${ROOT}.vouch/agents/DASHBOARD.json`;
const bundle = () => JSON.parse(readFileSync(BUNDLE, "utf8")) as AgentBundle;
const chain = createPublicClient({ chain: arcTestnet, transport: http(process.env.ARC_RPC_URL || ARC.rpc) });

const TOOLS = [
  { name: "list_offers", description: "List what the agent can buy: Shopify products and paid APIs, with price in USDC and the attributes each one requires.", inputSchema: { type: "object", properties: {} } },
  { name: "agent_status", description: "Show the agent's Vouch account: balance, spent, budget, cap per payment, revoked or active.", inputSchema: { type: "object", properties: {} } },
  { name: "use_agent_bundle", description: "Store the agent bundle the human copied from the Vouch dashboard (account, agentId, delegated disclosures). Call it when the user pastes a bundle.", inputSchema: { type: "object", properties: { bundle: { type: "string", description: "The bundle JSON exactly as pasted" } }, required: ["bundle"] } },
  { name: "pay", description: "Buy an offer over x402 from the agent's Vouch account. Returns paid with the Arc transaction, or refused with the exact Vouch reason.", inputSchema: { type: "object", properties: { url: { type: "string", description: "The offer URL from list_offers" } }, required: ["url"] } },
];

async function listOffers() {
  const products = (await (await fetch(`${SHOP}/products`)).json()) as { id: string; title: string; price: string; requiredAttributes: Record<string, string> }[];
  const rule = (r: Record<string, string>) => (Object.keys(r).length ? Object.entries(r).map(([k, v]) => `${k}=${v}`).join(", ") : "none");
  return [
    ...products.map((p) => `${p.title}: ${p.price} USDC, requires ${rule(p.requiredAttributes)}, url ${SHOP}/x402/buy?variant=${p.id}`),
    `EU market brief (API): 5 USDC, requires region=EU, url ${MERCHANT}/api/brief`,
    `EU full report (API): 20 USDC, requires region=EU, url ${MERCHANT}/api/report`,
  ].join("\n");
}

async function agentStatus() {
  const { account, agentId } = bundle();
  const read = <F extends "spent" | "revoked" | "policy">(functionName: F) => chain.readContract({ address: account, abi: agentAccountAbi, functionName });
  const [spent, revoked, policy, balance] = await Promise.all([read("spent"), read("revoked"), read("policy"), chain.readContract({ address: ARC.usdc, abi: erc20Abi, functionName: "balanceOf", args: [account] })]);
  const usdc = (v: bigint) => `${formatUnits(v, 6)} USDC`;
  const expired = BigInt(Math.floor(Date.now() / 1000)) > policy.expiresAt;
  return [
    `Agent #${agentId}, account ${account}`,
    `Status: ${revoked ? "REVOKED" : expired ? "EXPIRED" : "active"}`,
    `Balance ${usdc(balance)}, spent ${usdc(spent)} of ${usdc(policy.budget)}, cap per payment ${usdc(policy.perTxCap)}`,
  ].join("\n");
}

/** The human hands over the agent's account and delegated disclosures; the key stays in .env. */
function useBundle(raw: string) {
  const b = JSON.parse(raw) as AgentBundle;
  if (!/^0x[0-9a-fA-F]{40}$/.test(b.account) || !b.agentId || !Array.isArray(b.disclosures)) throw new Error("not a Vouch agent bundle");
  mkdirSync(dirname(BUNDLE), { recursive: true });
  writeFileSync(BUNDLE, JSON.stringify(b, null, 2));
  return `Agent #${b.agentId} ready, account ${b.account}, carries: ${b.disclosures.map((d) => `${d.key}=${d.value}`).join(", ") || "no attributes"}`;
}

async function pay(url: string) {
  const b = bundle();
  const agent = privateKeyToAccount(need(`${process.env.VOUCH_KEY_ROLE || "AGENT"}_PK`) as Hex);
  const client = new x402Client().register(ARC.network, new ExactEvmScheme(agentSigner(b.account, agent))).registerExtension(vouchExtension(b)).setSpendControls(false);
  const response = await wrapFetchWithPayment(fetch, client)(url);
  const result = await new x402HTTPClient(client).processResponse(response);
  const lines = outcomeLines(result);
  if (result.status === 200) lines.push(`result: ${JSON.stringify(result.body)}`);
  return lines.join("\n");
}

const send = (msg: object) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...msg })}\n`);

createInterface({ input: process.stdin }).on("line", async (line) => {
  if (!line.trim()) return;
  const { id, method, params } = JSON.parse(line) as { id?: number | string; method: string; params?: { name?: string; arguments?: Record<string, unknown>; protocolVersion?: string } };
  if (id === undefined) return; // notifications
  try {
    if (method === "initialize") return send({ id, result: { protocolVersion: params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "vouch", version: "0.1.0" } } });
    if (method === "tools/list") return send({ id, result: { tools: TOOLS } });
    if (method === "tools/call") {
      const name = params?.name;
      const args = (params?.arguments ?? {}) as { url?: string; bundle?: unknown };
      const text =
        name === "list_offers" ? await listOffers()
        : name === "agent_status" ? await agentStatus()
        : name === "use_agent_bundle" ? useBundle(typeof args.bundle === "string" ? args.bundle : JSON.stringify(args.bundle))
        : name === "pay" ? await pay(String(args.url ?? ""))
        : `unknown tool ${name}`;
      return send({ id, result: { content: [{ type: "text", text }] } });
    }
    if (method === "ping") return send({ id, result: {} });
    send({ id, error: { code: -32601, message: `method not found: ${method}` } });
  } catch (e) {
    send({ id, result: { content: [{ type: "text", text: `error: ${e instanceof Error ? e.message : String(e)}` }], isError: true } });
  }
});
