// Demo: the agent skips the facilitator and submits its signed authorization straight to USDC.
// The AgentAccount refuses it in isValidSignature, so the call reverts on-chain whatever the facilitator does.
// Usage: npm run bypass -w @vouch/agent -- [amountUsdc] [--as ROLE] [--send]
import { createWalletClient, http, parseUnits, publicActions, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet } from "viem/chains";
import { ARC, transferTypedData, wrapSignature } from "@vouch/core";
import { agentRole, need, readBundle } from "./env.js";

const abi = [{
  type: "function", name: "transferWithAuthorization", stateMutability: "nonpayable", outputs: [],
  inputs: ["from", "to", "value", "validAfter", "validBefore", "nonce", "signature"].map((name, i) => ({
    name, type: i < 2 ? "address" : i < 5 ? "uint256" : i === 5 ? "bytes32" : "bytes",
  })),
}] as const;

const argv = process.argv.slice(2);
const at = argv.indexOf("--as");
const role = agentRole(at >= 0 ? argv[at + 1] : "AGENT");
const amount = parseUnits(argv.find((a) => /^\d+(\.\d+)?$/.test(a)) ?? "1", 6);
const bundle = readBundle(role);
const agent = privateKeyToAccount(need(`${role}_PK`) as Hex);
const auth = {
  to: need("MERCHANT_ADDRESS") as Hex,
  value: amount,
  validAfter: 0n,
  validBefore: BigInt(Math.floor(Date.now() / 1000) + 600),
  nonce: toHex(crypto.getRandomValues(new Uint8Array(32))),
};
const signature = wrapSignature(auth, await agent.signTypedData(transferTypedData(bundle.account, auth)));

// The agent pays its own gas here, which is why it never holds USDC in the normal flow; use the facilitator key.
const client = createWalletClient({ account: privateKeyToAccount(need("FACILITATOR_PK") as Hex), chain: arcTestnet, transport: http(process.env.ARC_RPC_URL || ARC.rpc) }).extend(publicActions);
const args = [bundle.account, auth.to, auth.value, auth.validAfter, auth.validBefore, auth.nonce, signature] as const;
console.log(`${role} sends ${amount} base units straight to USDC from ${bundle.account}, no facilitator`);
try {
  await client.simulateContract({ address: ARC.usdc, abi, functionName: "transferWithAuthorization", args });
  console.log("simulation passed: the policy allows it");
} catch (e) {
  console.log(`refused on-chain: ${(e as { shortMessage?: string }).shortMessage ?? String(e).split("\n")[0]}`);
}
if (process.argv.includes("--send")) {
  // Sent anyway (with a gas limit, simulation would block it) so the revert is visible on the explorer.
  const hash = await client.writeContract({ address: ARC.usdc, abi, functionName: "transferWithAuthorization", args, gas: 200_000n });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`tx ${r.status}: ${ARC.explorer}/tx/${hash}`);
}
