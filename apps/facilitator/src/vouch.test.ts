import { buildAttributeTree, ERC8004_ACCOUNT_KEY, type VouchPayload } from "@vouch/core";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { encodeAbiParameters, zeroHash, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { vouchCheck, vouchInput, type Attestation, type Reads, type VouchInput } from "./vouch.js";

const HUMAN: Address = "0x1111111111111111111111111111111111111111";
const ACCOUNT: Address = "0x2222222222222222222222222222222222222222";
const MERCHANT: Address = "0x3333333333333333333333333333333333333333";
const OTHER: Address = "0x4444444444444444444444444444444444444444";
const NOW = 1_800_000_000n;

const tree = buildAttributeTree(HUMAN, [
  { key: "over18", value: "true" },
  { key: "region", value: "EU" },
]);
const over18 = tree.disclosures.find((d) => d.key === "over18")!;

type World = {
  checkCode: number;
  owner: Address;
  accountAgentId: bigint;
  nftOwner: Address;
  metadata: Hex;
  attestation: Attestation;
  delegated: Hex[];
  fromFactory: boolean;
};

function world(patch: Partial<World> = {}): World {
  return {
    checkCode: 0,
    owner: HUMAN,
    accountAgentId: 7n,
    nftOwner: HUMAN,
    metadata: encodeAbiParameters([{ type: "address" }], [ACCOUNT]),
    attestation: { root: tree.root, expiresAt: NOW + 3600n, revoked: false },
    delegated: [tree.leaves.over18],
    fromFactory: true,
    ...patch,
  };
}

function fakeReads(w: World): Reads {
  return {
    isFactoryAccount: async () => w.fromFactory,
    check: async () => w.checkCode,
    owner: async () => w.owner,
    agentId: async () => w.accountAgentId,
    delegated: async (_, leaf) => w.delegated.includes(leaf),
    attestationOf: async () => w.attestation,
    ownerOf: async () => w.nftOwner,
    getMetadata: async (_, key) => (key === ERC8004_ACCOUNT_KEY ? w.metadata : "0x"),
  };
}

function input(patch: Partial<VouchInput> = {}): VouchInput {
  return {
    payer: ACCOUNT,
    to: MERCHANT,
    value: 5_000_000n,
    validBefore: NOW + 600n,
    required: { over18: "true" },
    vouch: { agentId: "7", disclosures: [over18] },
    ...patch,
  };
}

const run = (w: Partial<World>, i: Partial<VouchInput> = {}) => vouchCheck(input(i), fakeReads(world(w)), NOW);
const reasonOf = async (w: Partial<World>, i: Partial<VouchInput> = {}) => {
  const r = await run(w, i);
  return r.ok ? "OK" : r.reason;
};

describe("vouchCheck", () => {
  it("passes a delegated, attested, identified agent", async () => {
    expect(await run({})).toEqual({ ok: true });
  });

  it("refuses a payer that the factory did not deploy, even with a matching identity", async () => {
    expect(await reasonOf({ fromFactory: false })).toBe("IDENTITY_MISMATCH");
  });

  it("passes with no required attributes", async () => {
    expect(await reasonOf({ delegated: [] }, { required: {} })).toBe("OK");
  });

  it("returns the account.check reason first", async () => {
    expect(await reasonOf({ checkCode: 1, nftOwner: OTHER })).toBe("REVOKED");
    expect(await reasonOf({ checkCode: 4 })).toBe("OVER_PER_TX_CAP");
  });

  it("refuses an NFT owned by someone else", async () => {
    expect(await reasonOf({ nftOwner: OTHER })).toBe("IDENTITY_MISMATCH");
  });

  it("refuses metadata pointing to another account", async () => {
    const metadata = encodeAbiParameters([{ type: "address" }], [OTHER]);
    expect(await reasonOf({ metadata })).toBe("IDENTITY_MISMATCH");
    expect(await reasonOf({ metadata: "0x" })).toBe("IDENTITY_MISMATCH");
  });

  it("refuses an account bound to another agentId", async () => {
    expect(await reasonOf({ accountAgentId: 8n })).toBe("IDENTITY_MISMATCH");
  });

  it("refuses a missing or malformed vouch payload", async () => {
    expect(await reasonOf({}, { vouch: undefined })).toBe("IDENTITY_MISMATCH");
    expect(await reasonOf({}, { vouch: { agentId: "abc", disclosures: [] } })).toBe("IDENTITY_MISMATCH");
  });

  it("refuses a human with no, revoked or expired attestation", async () => {
    const a = world().attestation;
    expect(await reasonOf({ attestation: { root: zeroHash, expiresAt: 0n, revoked: false } })).toBe("NOT_ATTESTED");
    expect(await reasonOf({ attestation: { ...a, revoked: true } })).toBe("NOT_ATTESTED");
    expect(await reasonOf({ attestation: { ...a, expiresAt: NOW - 1n } })).toBe("NOT_ATTESTED");
  });

  it("refuses an absent attribute", async () => {
    expect(await reasonOf({}, { vouch: { agentId: "7", disclosures: [] } })).toBe("MISSING_ATTRIBUTE");
  });

  it("refuses a wrong value", async () => {
    expect(await reasonOf({}, { required: { region: "US" } })).toBe("MISSING_ATTRIBUTE");
    const lie = { ...over18, value: "false" };
    expect(await reasonOf({}, { required: { over18: "false" }, vouch: { agentId: "7", disclosures: [lie] } })).toBe(
      "MISSING_ATTRIBUTE",
    );
  });

  it("refuses a bad proof", async () => {
    const forged = { ...over18, proof: [zeroHash] };
    expect(await reasonOf({}, { vouch: { agentId: "7", disclosures: [forged] } })).toBe("MISSING_ATTRIBUTE");
  });

  it("refuses a valid disclosure that the account was not delegated", async () => {
    expect(await reasonOf({ delegated: [] })).toBe("MISSING_ATTRIBUTE");
  });
});

describe("vouchInput", () => {
  const authorization = {
    from: ACCOUNT,
    to: MERCHANT,
    value: "5000000",
    validAfter: "0",
    validBefore: "1800000600",
    nonce: zeroHash,
  };
  const req = (extra: Record<string, unknown>) =>
    ({ scheme: "exact", network: "eip155:5042002", amount: "5000000", payTo: MERCHANT, extra }) as unknown as PaymentRequirements;
  const pay = (extensions?: Record<string, unknown>) =>
    ({ x402Version: 2, payload: { authorization, signature: "0x" }, extensions }) as unknown as PaymentPayload;
  const vouch: VouchPayload = { agentId: "7", disclosures: [over18] };

  it("skips plain exact payments", () => {
    expect(vouchInput(pay(), req({ name: "USDC" }))).toBeNull();
  });

  it("reads the requirement and the agent payload", () => {
    const i = vouchInput(pay({ vouch }), req({ vouch: { requiredAttributes: { over18: "true" } } }));
    expect(i).toEqual({
      payer: ACCOUNT,
      to: MERCHANT,
      value: 5_000_000n,
      validBefore: 1_800_000_600n,
      required: { over18: "true" },
      vouch,
    });
  });

  it("refuses a Permit2 payload next to a decoy EIP-3009 authorization", () => {
    const decoy = { x402Version: 2, payload: { authorization, signature: "0x", permit2Authorization: { from: OTHER } }, extensions: { vouch } } as unknown as PaymentPayload;
    expect(() => vouchInput(decoy, req({ vouch: { requiredAttributes: {} } }))).toThrow(/Permit2/);
  });

  it("refuses an authorization whose recipient or amount differs from the requirements", () => {
    expect(() => vouchInput(pay({ vouch }), { ...req({}), payTo: OTHER })).toThrow(/recipient/);
    expect(() => vouchInput(pay({ vouch }), { ...req({}), amount: "20000000" })).toThrow(/amount/);
  });

  it("runs the checks when only the payload carries vouch", () => {
    expect(vouchInput(pay({ vouch }), req({}))?.required).toEqual({});
  });
});
