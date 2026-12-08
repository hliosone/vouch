// One-transaction agent setup through AgentAccountFactoryV2: a free EIP-2612 permit signature, then setup().
// Usage: npm run quick-setup -w @vouch/agent -- <ROLE> <USDC>   (uses the cached attestation from `setup`)
import { erc20Abi, parseEventLogs, parseSignature, parseUnits, type Address } from "viem";
import { ARC, factoryV2Abi, permitTypes, USDC_DOMAIN } from "@vouch/core";
import { humanClient, send } from "./chain.js";
import { agentRole, bundlePath, need, readAttestation, writeBundle } from "./env.js";
import { delegation, policy } from "./plan.js";

const [roleArg, usdc = "0.01"] = process.argv.slice(2);
const role = agentRole(roleArg);
const client = humanClient();
const human = client.account.address;
const factory = need("AGENT_FACTORY_V2") as Address;
const signer = need(`${role}_ADDRESS`) as Address;
const att = readAttestation();
if (!att) throw new Error("no cached attestation: run `npm run setup -w @vouch/agent` once");

const amount = parseUnits(usdc, 6);
const deadline = BigInt(Math.floor(Date.now() / 1000) + 900);
const nonce = await client.readContract({ address: ARC.usdc, abi: [...erc20Abi, { type: "function", name: "nonces", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] }] as const, functionName: "nonces", args: [human] });
const sig = parseSignature(await client.signTypedData({ domain: USDC_DOMAIN, types: permitTypes, primaryType: "Permit", message: { owner: human, spender: factory, value: amount, nonce, deadline } }));

const { leaves, disclosures } = delegation(role, att);
// The account address is only known inside setup(), so the card holds the name; "vouch.account" metadata binds it.
const uri = `data:application/json;base64,${Buffer.from(JSON.stringify({ name: role })).toString("base64")}`;
const v = sig.v !== undefined ? Number(sig.v) : sig.yParity + 27;
const receipt = await send(client, `setup with ${usdc} USDC`, client.writeContract({
  address: factory,
  abi: factoryV2Abi,
  functionName: "setup",
  args: [signer, policy(need("MERCHANT_ADDRESS") as Address, BigInt(Math.floor(Date.now() / 1000))), leaves, uri, amount, deadline, v, sig.r, sig.s],
}));
const [ev] = parseEventLogs({ abi: factoryV2Abi, eventName: "AgentSetUp", logs: receipt.logs });
if (!ev) throw new Error("no AgentSetUp event");
writeBundle(role, { account: ev.args.account, agentId: ev.args.agentId.toString(), signer, disclosures });
console.log(`  account ${ev.args.account}, agent #${ev.args.agentId}, bundle ${bundlePath(role)}`);
