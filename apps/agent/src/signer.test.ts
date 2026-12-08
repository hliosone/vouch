import { describe, expect, it } from "vitest";
import { recoverTypedDataAddress } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import type { PaymentRequirements } from "@x402/core/types";
import { ARC, transferTypedData, unwrapSignature, type Authorization } from "@vouch/core";
import { agentSigner } from "./signer.js";

const agent = privateKeyToAccount(generatePrivateKey());
const account = "0x2222222222222222222222222222222222222222";
const merchant = "0x3333333333333333333333333333333333333333";

const requirements: PaymentRequirements = {
  scheme: "exact",
  network: ARC.network,
  asset: ARC.usdc,
  amount: "5000000",
  payTo: merchant,
  maxTimeoutSeconds: 300,
  extra: { name: "USDC", version: "2" },
};

describe("agentSigner", () => {
  it("uses the AgentAccount as from and wraps a signature that recovers to the agent key", async () => {
    const result = await new ExactEvmScheme(agentSigner(account, agent)).createPaymentPayload(2, requirements);
    const { authorization, signature } = result.payload as {
      authorization: { from: string; to: string; value: string };
      signature: `0x${string}`;
    };
    expect(authorization.from).toBe(account);

    const { auth, agentSig } = unwrapSignature(signature);
    expect(auth.to).toBe(merchant);
    expect(auth.value).toBe(5_000_000n);
    const recovered = await recoverTypedDataAddress({ ...transferTypedData(account, auth), signature: agentSig });
    expect(recovered).toBe(agent.address);
  });

  it("refuses anything but a USDC TransferWithAuthorization", async () => {
    const signer = agentSigner(account, agent);
    const auth: Authorization = { to: merchant, value: 1n, validAfter: 0n, validBefore: 1n, nonce: `0x${"00".repeat(32)}` };
    const typed = transferTypedData(account, auth);
    await expect(signer.signTypedData({ ...typed, primaryType: "Permit" })).rejects.toThrow();
    await expect(
      signer.signTypedData({ ...typed, domain: { ...typed.domain, verifyingContract: merchant } }),
    ).rejects.toThrow();
  });
});
