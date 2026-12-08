// Vouch Reads backed by Arc Testnet view calls.
import { agentAccountAbi, ARC, erc8004Abi, registryAbi } from "@vouch/core";
import type { Address, PublicClient } from "viem";
import type { Reads } from "./vouch.js";

export function chainReads(client: PublicClient, registry: Address | undefined): Reads {
  const account = (address: Address) => ({ address, abi: agentAccountAbi }) as const;
  const nft = { address: ARC.erc8004, abi: erc8004Abi } as const;

  return {
    check: (a, to, value, validBefore) =>
      client.readContract({ ...account(a), functionName: "check", args: [to, value, validBefore] }),
    owner: (a) => client.readContract({ ...account(a), functionName: "owner" }),
    agentId: (a) => client.readContract({ ...account(a), functionName: "agentId" }),
    delegated: (a, leaf) => client.readContract({ ...account(a), functionName: "delegated", args: [leaf] }),
    attestationOf: async (human) => {
      if (!registry) throw new Error("VOUCH_REGISTRY is not set");
      const [root, expiresAt, revoked] = await client.readContract({
        address: registry,
        abi: registryAbi,
        functionName: "attestationOf",
        args: [human],
      });
      return { root, expiresAt, revoked };
    },
    ownerOf: (id) => client.readContract({ ...nft, functionName: "ownerOf", args: [id] }),
    getMetadata: (id, key) => client.readContract({ ...nft, functionName: "getMetadata", args: [id, key] }),
  };
}
