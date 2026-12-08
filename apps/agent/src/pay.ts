// Usage: npm run pay -w @vouch/agent -- <url> [--as AGENT|AGENT_NODELEG]
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";
import { wrapFetchWithPayment, x402Client, x402HTTPClient } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { ARC } from "@vouch/core";
import { agentRole, need, readBundle } from "./env.js";
import { agentSigner } from "./signer.js";
import { vouchExtension } from "./extension.js";
import { outcomeLines } from "./outcome.js";

function parseArgs(argv: string[]) {
  const url = argv.find((a, i) => !a.startsWith("--") && argv[i - 1] !== "--as");
  if (!url) throw new Error("usage: pay <url> [--as AGENT|AGENT_NODELEG]");
  const as = argv.indexOf("--as");
  return { url, role: agentRole(as >= 0 ? argv[as + 1] : undefined) };
}

async function main() {
  const { url, role } = parseArgs(process.argv.slice(2));
  const bundle = readBundle(role);
  const agent = privateKeyToAccount(need(`${role}_PK`) as Hex);

  // The AgentAccount policy is the real spend control, so the client does not cap amounts itself.
  const client = new x402Client()
    .register(ARC.network, new ExactEvmScheme(agentSigner(bundle.account, agent)))
    .registerExtension(vouchExtension(bundle))
    .setSpendControls(false);

  console.log(`${role} pays from ${bundle.account} (agent ${bundle.agentId})`);
  console.log(`GET ${url}`);
  const response = await wrapFetchWithPayment(fetch, client)(url);
  const result = await new x402HTTPClient(client).processResponse(response);
  for (const line of outcomeLines(result)) console.log(line);
  if (result.status === 200) console.log("body:", JSON.stringify(result.body));
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
