// AttestWriter backed by VouchRegistry on Arc Testnet, signed with the issuer key.
import { ARC, registryAbi } from "@vouch/core";
import { createWalletClient, http, isAddress, publicActions, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { arcTestnet } from "viem/chains";
import type { AttestWriter } from "./sessions.js";

export function viemWriter(o: { pk?: string; registry?: string; rpc?: string }): AttestWriter {
  return {
    async attest(human: Address, root: Hex, expiresAt: bigint) {
      // Checked per call so the service can run (mock flow, UI work) before the contract is deployed.
      if (!o.registry || !isAddress(o.registry)) throw new Error("VOUCH_REGISTRY not set");
      if (!o.pk) throw new Error("ISSUER_PK not set");
      const client = createWalletClient({
        account: privateKeyToAccount(o.pk as Hex),
        chain: arcTestnet,
        transport: http(o.rpc || ARC.rpc),
      }).extend(publicActions);
      const hash = await client.writeContract({ address: o.registry, abi: registryAbi, functionName: "attest", args: [human, root, expiresAt] });
      const receipt = await client.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`attest reverted in ${hash}`);
      return hash;
    },
  };
}
