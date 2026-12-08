// Human-side setup for the demo (the dashboard does the same in the UI). Sends real transactions with HUMAN_PK.
// Usage: npm run setup -w @vouch/agent                 attest, then create, fund and register AGENT and AGENT_NODELEG
//        npm run setup -w @vouch/agent -- revoke <ROLE>
//        npm run setup -w @vouch/agent -- restore <ROLE>
//        npm run setup -w @vouch/agent -- topup <ROLE> <USDC>
import { encodeAbiParameters, erc20Abi, formatUnits, isAddressEqual, parseEventLogs, parseUnits, type Address } from "viem";
import { ARC, agentAccountAbi, erc8004Abi, ERC8004_ACCOUNT_KEY, factoryAbi, registryAbi } from "@vouch/core";
import { requestAttestation, type Attestation } from "./attestation.js";
import { humanClient, send, type HumanClient } from "./chain.js";
import { AGENT_ROLES, agentRole, bundlePath, findBundle, need, readAttestation, readBundle, writeAttestation, writeBundle, type AgentRole } from "./env.js";
import { agentURI, delegation, fundAmount, policy } from "./plan.js";

const now = () => BigInt(Math.floor(Date.now() / 1000));

async function attestation(client: HumanClient): Promise<Attestation> {
  const human = client.account.address;
  const cached = readAttestation();
  if (cached) {
    const registry = need("VOUCH_REGISTRY") as Address;
    const [root, expiresAt, revoked] = await client.readContract({ address: registry, abi: registryAbi, functionName: "attestationOf", args: [human] });
    if (root === cached.root && !revoked && expiresAt > now()) {
      console.log("attestation: still valid on-chain, reusing it");
      return cached;
    }
  }
  const issuer = process.env.ISSUER_URL ?? "http://localhost:4022";
  console.log(`attestation: asking ${issuer} for ${human}`);
  const a = await requestAttestation(issuer, human, (message) => client.signMessage({ message }), { onLink: (link) => console.log(`  present your PID: ${link}`) });
  console.log(`  attested: ${ARC.explorer}/tx/${a.attestTx}`);
  writeAttestation(a);
  return a;
}

async function createAccount(client: HumanClient, role: AgentRole, leaves: `0x${string}`[]): Promise<Address> {
  const signer = need(`${role}_ADDRESS`) as Address;
  const merchant = need("MERCHANT_ADDRESS") as Address;
  const factory = need("AGENT_FACTORY") as Address;
  const tx = client.writeContract({ address: factory, abi: factoryAbi, functionName: "create", args: [signer, policy(merchant, now()), leaves] });
  const receipt = await send(client, "create account", tx);
  const [created] = parseEventLogs({ abi: factoryAbi, eventName: "AccountCreated", logs: receipt.logs });
  if (!created) throw new Error("no AccountCreated event");
  return created.args.account;
}

/** Reuses the account of a previous run when it is still ours, and brings its delegation and policy up to date. */
async function reuseAccount(client: HumanClient, account: Address, leaves: `0x${string}`[]): Promise<boolean> {
  const read = { address: account, abi: agentAccountAbi } as const;
  const owner = await client.readContract({ ...read, functionName: "owner" }).catch(() => null);
  if (!owner || !isAddressEqual(owner, client.account.address)) return false;
  console.log(`  reusing account ${account}`);
  for (const leaf of leaves) {
    if (await client.readContract({ ...read, functionName: "delegated", args: [leaf] })) continue;
    await send(client, "delegate leaf", client.writeContract({ ...read, functionName: "setDelegated", args: [leaf, true] }));
  }
  const current = await client.readContract({ ...read, functionName: "policy" });
  if (current.expiresAt <= now()) {
    const merchant = need("MERCHANT_ADDRESS") as Address;
    await send(client, "renew policy", client.writeContract({ ...read, functionName: "setPolicy", args: [policy(merchant, now())] }));
  }
  return true;
}

async function fund(client: HumanClient, role: AgentRole, account: Address) {
  const funded = await client.readContract({ address: account, abi: agentAccountAbi, functionName: "funded" });
  if (funded > 0n) return console.log(`  already funded with ${formatUnits(funded, 6)} USDC`);
  const amount = fundAmount(role);
  const balance = await client.readContract({ address: ARC.usdc, abi: erc20Abi, functionName: "balanceOf", args: [client.account.address] });
  if (balance < amount) throw new Error(`human has ${formatUnits(balance, 6)} USDC, needs ${formatUnits(amount, 6)}`);
  await send(client, "approve", client.writeContract({ address: ARC.usdc, abi: erc20Abi, functionName: "approve", args: [account, amount] }));
  await send(client, `fund ${formatUnits(amount, 6)} USDC`, client.writeContract({ address: account, abi: agentAccountAbi, functionName: "fund", args: [amount] }));
}

/** ERC-8004 identity. setAgentId is the last step, so a non-zero agentId means the whole step is done. */
async function register(client: HumanClient, role: AgentRole, account: Address): Promise<bigint> {
  const existing = await client.readContract({ address: account, abi: agentAccountAbi, functionName: "agentId" });
  if (existing !== 0n) {
    console.log(`  already registered as agent ${existing}`);
    return existing;
  }
  const id = { address: ARC.erc8004, abi: erc8004Abi } as const;
  const receipt = await send(client, "register", client.writeContract({ ...id, functionName: "register", args: [agentURI(role, account)] }));
  const logs = parseEventLogs({ abi: erc8004Abi, eventName: "Registered", logs: receipt.logs });
  const event = logs.find((l) => isAddressEqual(l.address, ARC.erc8004));
  if (!event) throw new Error("no Registered event");
  const agentId = event.args.agentId;
  const value = encodeAbiParameters([{ type: "address" }], [account]);
  await send(client, "set metadata", client.writeContract({ ...id, functionName: "setMetadata", args: [agentId, ERC8004_ACCOUNT_KEY, value] }));
  await send(client, "set agent id", client.writeContract({ address: account, abi: agentAccountAbi, functionName: "setAgentId", args: [agentId] }));
  return agentId;
}

async function setupAgent(client: HumanClient, role: AgentRole, att: Attestation) {
  console.log(`${role}:`);
  const { disclosures, leaves } = delegation(role, att);
  const signer = need(`${role}_ADDRESS`) as Address;
  const previous = findBundle(role);
  const reused = previous ? await reuseAccount(client, previous.account, leaves) : false;
  const account = reused && previous ? previous.account : await createAccount(client, role, leaves);
  // Saved before the next steps so a rerun after a failure resumes with this account.
  writeBundle(role, { account, agentId: "0", signer, disclosures });

  await fund(client, role, account);
  const agentId = await register(client, role, account);
  writeBundle(role, { account, agentId: agentId.toString(), signer, disclosures });
  console.log(`  bundle: ${bundlePath(role)}`);
}

async function setRevoked(client: HumanClient, role: AgentRole, on: boolean) {
  const { account } = readBundle(role);
  console.log(`${role}: ${on ? "revoke" : "restore"} ${account}`);
  await send(client, on ? "revoke" : "restore", client.writeContract({ address: account, abi: agentAccountAbi, functionName: "setRevoked", args: [on] }));
}

/** Adds USDC to an agent account, e.g. before replaying the demo. */
async function topUp(client: HumanClient, role: AgentRole, usdc: string) {
  const { account } = readBundle(role);
  const amount = parseUnits(usdc, 6);
  await send(client, "approve", client.writeContract({ address: ARC.usdc, abi: erc20Abi, functionName: "approve", args: [account, amount] }));
  await send(client, `fund ${usdc} USDC`, client.writeContract({ address: account, abi: agentAccountAbi, functionName: "fund", args: [amount] }));
}

async function main() {
  const [command, role, amount] = process.argv.slice(2);
  const client = humanClient();
  if (command === "revoke" || command === "restore") return setRevoked(client, agentRole(role), command === "revoke");
  if (command === "topup") return topUp(client, agentRole(role), amount ?? "5");
  if (command) throw new Error("usage: setup [revoke|restore <ROLE> | topup <ROLE> <USDC>]");

  console.log(`human ${client.account.address}`);
  const att = await attestation(client);
  for (const r of AGENT_ROLES) await setupAgent(client, r, att);
}

main().catch((error) => {
  console.error(`error: ${(error as { shortMessage?: string }).shortMessage ?? (error instanceof Error ? error.message : String(error))}`);
  process.exit(1);
});
