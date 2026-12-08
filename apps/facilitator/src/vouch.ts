// The Vouch check run before verify and settle. Pure over an injected Reads, in the order of SPEC.md "Facilitator".
import {
  ERC8004_ACCOUNT_KEY,
  leafHash,
  reasonName,
  verifyDisclosure,
  VOUCH_EXT,
  type ReasonName,
  type VouchPayload,
  type VouchRequirement,
} from "@vouch/core";
import type { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import type { ExactEIP3009Payload } from "@x402/evm";
import { decodeAbiParameters, isAddressEqual, zeroHash, type Address, type Hex } from "viem";

export type Attestation = { root: Hex; expiresAt: bigint; revoked: boolean };

export type Reads = {
  /** True only for an AgentAccount deployed by AgentAccountFactory: its other reads can then be trusted. */
  isFactoryAccount(account: Address): Promise<boolean>;
  check(account: Address, to: Address, value: bigint, validBefore: bigint): Promise<number>;
  owner(account: Address): Promise<Address>;
  agentId(account: Address): Promise<bigint>;
  delegated(account: Address, leaf: Hex): Promise<boolean>;
  attestationOf(human: Address): Promise<Attestation>;
  ownerOf(agentId: bigint): Promise<Address>;
  getMetadata(agentId: bigint, key: string): Promise<Hex>;
};

export type VouchInput = {
  payer: Address;
  to: Address;
  value: bigint;
  validBefore: bigint;
  required: Record<string, string>;
  vouch?: VouchPayload;
};

export type VouchResult = { ok: true } | { ok: false; reason: ReasonName; message: string };

const fail = (reason: ReasonName, message: string): VouchResult => ({ ok: false, reason, message });

/** Null when neither side speaks Vouch: plain exact payments go through unchanged. */
export function vouchInput(payload: PaymentPayload, req: PaymentRequirements): VouchInput | null {
  const requirement = req.extra?.[VOUCH_EXT] as VouchRequirement | undefined;
  const vouch = payload.extensions?.[VOUCH_EXT] as VouchPayload | undefined;
  if (!requirement && !vouch) return null;

  // The exact scheme settles Permit2 whenever that key is present, so a decoy authorization could pass the checks.
  if ("permit2Authorization" in payload.payload) throw new Error("Vouch accepts EIP-3009 only, not Permit2");
  const auth = (payload.payload as Partial<ExactEIP3009Payload>).authorization;
  if (!auth) throw new Error("Vouch needs an EIP-3009 authorization");
  if (!isAddressEqual(auth.to, req.payTo as Address)) throw new Error("authorization recipient differs from payTo");
  if (BigInt(auth.value) !== BigInt(req.amount)) throw new Error("authorization amount differs from the price");
  return {
    payer: auth.from,
    to: auth.to,
    value: BigInt(auth.value),
    validBefore: BigInt(auth.validBefore),
    required: requirement?.requiredAttributes ?? {},
    vouch,
  };
}

export async function vouchCheck(i: VouchInput, reads: Reads, now = BigInt(Math.floor(Date.now() / 1000))) {
  // Every later read comes from the payer's own code, so it must be a real AgentAccount first.
  if (!(await reads.isFactoryAccount(i.payer))) return fail("IDENTITY_MISMATCH", "payer is not a Vouch AgentAccount");
  const code = await reads.check(i.payer, i.to, i.value, i.validBefore);
  if (code !== 0) return fail(reasonName(code), `account policy refused: ${reasonName(code)}`);

  const owner = await reads.owner(i.payer);
  const identity = await checkIdentity(i, owner, reads);
  if (identity) return identity;

  const att = await reads.attestationOf(owner);
  if (att.root === zeroHash) return fail("NOT_ATTESTED", "owner has no attestation");
  if (att.revoked) return fail("NOT_ATTESTED", "owner attestation revoked");
  if (now > att.expiresAt) return fail("NOT_ATTESTED", "owner attestation expired");

  for (const [key, value] of Object.entries(i.required)) {
    const d = i.vouch?.disclosures.find((x) => x.key === key && x.value === value);
    if (!d) return fail("MISSING_ATTRIBUTE", `no disclosure for ${key}=${value}`);
    if (!verifyDisclosure(att.root, owner, d)) return fail("MISSING_ATTRIBUTE", `bad proof for ${key}`);
    if (!(await reads.delegated(i.payer, leafHash(owner, d)))) return fail("MISSING_ATTRIBUTE", `${key} not delegated`);
  }
  return { ok: true } as VouchResult;
}

async function checkIdentity(i: VouchInput, owner: Address, reads: Reads): Promise<VouchResult | null> {
  const id = parseAgentId(i.vouch?.agentId);
  if (id === null) return fail("IDENTITY_MISMATCH", "missing or invalid agentId");

  // ownerOf reverts for an unknown id and empty metadata does not decode: both mean no identity.
  const nftOwner = await reads.ownerOf(id).catch(() => null);
  if (!nftOwner || !isAddressEqual(nftOwner, owner)) return fail("IDENTITY_MISMATCH", "agent NFT not owned by account owner");

  const bound = decodeAccount(await reads.getMetadata(id, ERC8004_ACCOUNT_KEY).catch(() => "0x" as Hex));
  if (!bound || !isAddressEqual(bound, i.payer)) return fail("IDENTITY_MISMATCH", "agent metadata points elsewhere");

  if ((await reads.agentId(i.payer)) !== id) return fail("IDENTITY_MISMATCH", "account bound to another agentId");
  return null;
}

function parseAgentId(s: string | undefined): bigint | null {
  return s && /^\d+$/.test(s) ? BigInt(s) : null;
}

function decodeAccount(bytes: Hex): Address | null {
  try {
    return decodeAbiParameters([{ type: "address" }], bytes)[0];
  } catch {
    return null;
  }
}
