import { isAddressEqual, type Address, type Hex, type LocalAccount } from "viem";
import type { ClientEvmSigner } from "@x402/evm";
import { ARC, transferTypedData, wrapSignature, type Authorization } from "@vouch/core";

type Message = { to: Address; value: bigint; validAfter: bigint; validBefore: bigint; nonce: Hex };

/**
 * x402 signer for an AgentAccount: x402 sees the account as the payer, the agent key signs, and the account
 * validates the wrapped signature through ERC-1271 against its policy.
 */
export function agentSigner(account: Address, agent: LocalAccount): ClientEvmSigner {
  return {
    address: account,
    async signTypedData({ domain, primaryType, message }) {
      const usdc = typeof domain.verifyingContract === "string" && isAddressEqual(domain.verifyingContract as Address, ARC.usdc);
      if (primaryType !== "TransferWithAuthorization" || !usdc) {
        throw new Error(`agent signs only USDC TransferWithAuthorization, got ${primaryType}`);
      }
      const m = message as Message;
      const auth: Authorization = {
        to: m.to,
        value: BigInt(m.value),
        validAfter: BigInt(m.validAfter),
        validBefore: BigInt(m.validBefore),
        nonce: m.nonce,
      };
      // Rebuild with from = account so the digest is exactly what AgentAccount.isValidSignature recomputes.
      const sig = await agent.signTypedData(transferTypedData(account, auth));
      return wrapSignature(auth, sig);
    },
  };
}
