// Vouch Reads backed by Arc Testnet view calls.
import { agentAccountAbi, ARC, erc8004Abi, registryAbi } from "@vouch/core";
import { getContractAddress, isAddressEqual, type Address, type PublicClient } from "viem";
import type { Reads } from "./vouch.js";

/** Factory accounts are CREATE addresses of a factory: nonces 1 to (current nonce - 1). Positives are cached. */
function factoryAccounts(client: PublicClient, factories: Address[]) {
  const known = new Set<string>();
  return async (account: Address) => {
    if (!factories.length) throw new Error("AGENT_FACTORY is not set");
    if (known.has(account.toLowerCase())) return true;
    for (const factory of factories) {
      const nonce = await client.getTransactionCount({ address: factory });
      for (let n = 1; n < nonce; n++) {
        const a = getContractAddress({ from: factory, nonce: BigInt(n) });
        known.add(a.toLowerCase());
        if (isAddressEqual(a, account)) return true;
      }
    }
    return false;
  };
}

export function chainReads(client: PublicClient, registry: Address | undefined, factories: Address[]): Reads {
  const account = (address: Address) => ({ address, abi: agentAccountAbi }) as const;
  const nft = { address: ARC.erc8004, abi: erc8004Abi } as const;

  return {
    isFactoryAccount: factoryAccounts(client, factories),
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
