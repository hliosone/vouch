import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { hashTypedData, recoverTypedDataAddress, type Hex } from "viem";
import {
  Reason,
  reasonName,
  wrapSignature,
  unwrapSignature,
  buildAttributeTree,
  verifyDisclosure,
  leafHash,
  transferTypedData,
} from "./index.js";

const human = "0x080980ad12eae2b4c0290AF6EF377D3670411C9E";
const account = "0x1111111111111111111111111111111111111111";
const agent = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const auth = {
  to: "0x7c9E8D9e5E1B191f5C63E64695001D742f379e34",
  value: 5_000_000n,
  validAfter: 0n,
  validBefore: 1_900_000_000n,
  nonce: `0x${"ab".repeat(32)}`,
} as const;

describe("reasons", () => {
  it("maps codes to names", () => {
    expect(reasonName(Reason.OVER_PER_TX_CAP)).toBe("OVER_PER_TX_CAP");
    expect(reasonName(99)).toBe("UNKNOWN");
  });
});

describe("ERC-1271 signature wrapping", () => {
  it("round-trips the authorization and the agent signature", async () => {
    const td = transferTypedData(account, auth);
    const agentSig = await agent.signTypedData(td);
    const wrapped = wrapSignature(auth, agentSig);
    expect((wrapped.length - 2) / 2).not.toBe(65); // x402 routes non-65-byte sigs to the bytes overload
    const u = unwrapSignature(wrapped);
    expect(u.auth).toEqual(auth);
    expect(u.agentSig).toBe(agentSig);
    expect(await recoverTypedDataAddress({ ...td, signature: u.agentSig })).toBe(agent.address);
    expect(hashTypedData(td)).toMatch(/^0x[0-9a-f]{64}$/);
  });
});

describe("attribute tree", () => {
  const attrs = [
    { key: "over18", value: "true" },
    { key: "region", value: "EU" },
  ];

  it("verifies each disclosure against the root", () => {
    const t = buildAttributeTree(human, attrs);
    for (const d of t.disclosures) expect(verifyDisclosure(t.root, human, d)).toBe(true);
  });

  it("rejects a changed value, another human or a wrong salt", () => {
    const t = buildAttributeTree(human, attrs);
    const d = t.disclosures.find((x) => x.key === "region")!;
    expect(verifyDisclosure(t.root, human, { ...d, value: "US" })).toBe(false);
    expect(verifyDisclosure(t.root, account, d)).toBe(false);
    expect(verifyDisclosure(t.root, human, { ...d, salt: `0x${"00".repeat(32)}` as Hex })).toBe(false);
  });

  it("salts every leaf so equal attributes of two humans differ", () => {
    const a = buildAttributeTree(human, attrs);
    const b = buildAttributeTree(human, attrs);
    expect(a.root).not.toBe(b.root);
    expect(leafHash(human, a.disclosures[0]!)).toBe(a.leaves.over18);
  });
});
