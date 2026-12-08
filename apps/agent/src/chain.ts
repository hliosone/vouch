import { createWalletClient, http, publicActions, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet } from "viem/chains";
import { ARC } from "@vouch/core";
import { need } from "./env.js";

/** Wallet of the human (HUMAN_PK) on Arc Testnet. */
export function humanClient() {
  const account = privateKeyToAccount(need("HUMAN_PK") as Hex);
  return createWalletClient({ account, chain: arcTestnet, transport: http(process.env.ARC_RPC_URL || ARC.rpc) }).extend(publicActions);
}
export type HumanClient = ReturnType<typeof humanClient>;

/** Waits for the receipt, fails on revert and prints the explorer link. */
export async function send(client: HumanClient, label: string, tx: Promise<Hex>) {
  const hash = await tx;
  const receipt = await client.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error(`${label} reverted: ${ARC.explorer}/tx/${hash}`);
  console.log(`  ${label}: ${ARC.explorer}/tx/${hash}`);
  return receipt;
}
