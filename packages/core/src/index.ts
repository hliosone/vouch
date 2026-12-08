// Shared interface of every Vouch component: network constants, reason codes, the ERC-1271 signature format of
// AgentAccount, the salted attribute tree and the x402 "vouch" extension. See SPEC.md.
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { decodeAbiParameters, encodeAbiParameters, parseAbi, toHex, type Address, type Hex } from "viem";

export const ARC = {
  chainId: 5042002,
  network: "eip155:5042002",
  // ARC_RPC_URL lets local runs point at an Anvil node with chain id 5042002.
  rpc: (typeof process !== "undefined" && process.env.ARC_RPC_URL) || "https://rpc.testnet.arc.io",
  explorer: "https://explorer.testnet.arc.io",
  usdc: "0x3600000000000000000000000000000000000000",
  erc8004: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
} as const;

export const USDC_DOMAIN = { name: "USDC", version: "2", chainId: ARC.chainId, verifyingContract: ARC.usdc } as const;

// Codes 0 to 9 come from AgentAccount.check(); 10 and up are facilitator checks.
export const Reason = {
  OK: 0,
  REVOKED: 1,
  EXPIRED: 2,
  PAYEE_NOT_ALLOWED: 3,
  OVER_PER_TX_CAP: 4,
  OVER_BUDGET: 5,
  BAD_SIGNER: 6,
  NOT_ATTESTED: 10,
  MISSING_ATTRIBUTE: 11,
  IDENTITY_MISMATCH: 12,
} as const;
export type ReasonName = keyof typeof Reason | "UNKNOWN";

export function reasonName(code: number): ReasonName {
  const hit = Object.entries(Reason).find(([, v]) => v === code);
  return hit ? (hit[0] as ReasonName) : "UNKNOWN";
}

export type Policy = { perTxCap: bigint; budget: bigint; expiresAt: bigint; payees: Address[] };

// ---------------------------------------------------------------- EIP-3009 from an AgentAccount

export type Authorization = { to: Address; value: bigint; validAfter: bigint; validBefore: bigint; nonce: Hex };

/** The USDC TransferWithAuthorization the agent signs, with `from` = its AgentAccount. */
export function transferTypedData(account: Address, a: Authorization) {
  return {
    domain: USDC_DOMAIN,
    types: {
      TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    },
    primaryType: "TransferWithAuthorization",
    message: { from: account, ...a },
  } as const;
}

const WRAP = [
  { type: "address" },
  { type: "uint256" },
  { type: "uint256" },
  { type: "uint256" },
  { type: "bytes32" },
  { type: "bytes" },
] as const;

/** Signature handed to USDC: AgentAccount.isValidSignature decodes it, rebuilds the digest and checks the policy. */
export function wrapSignature(a: Authorization, agentSig: Hex): Hex {
  return encodeAbiParameters(WRAP, [a.to, a.value, a.validAfter, a.validBefore, a.nonce, agentSig]);
}

export function unwrapSignature(sig: Hex): { auth: Authorization; agentSig: Hex } {
  const [to, value, validAfter, validBefore, nonce, agentSig] = decodeAbiParameters(WRAP, sig);
  return { auth: { to, value, validAfter, validBefore, nonce }, agentSig };
}

// ---------------------------------------------------------------- attributes

export const LEAF_TYPES = ["address", "string", "string", "bytes32"];
export type Attribute = { key: string; value: string };
export type Disclosure = { key: string; value: string; salt: Hex; proof: Hex[] };

const randomSalt = (): Hex => toHex(crypto.getRandomValues(new Uint8Array(32)));

/** Salted Merkle tree of one human's attributes. Only `root` goes on-chain; `leaves` are what an AgentAccount delegates. */
export function buildAttributeTree(human: Address, attrs: Attribute[]) {
  const rows = attrs.map((a) => [human, a.key, a.value, randomSalt()]);
  const tree = StandardMerkleTree.of(rows, LEAF_TYPES);
  const disclosures: Disclosure[] = [];
  const leaves: Record<string, Hex> = {};
  for (const [i, row] of tree.entries()) {
    const [, key, value, salt] = row as [Address, string, string, Hex];
    disclosures.push({ key, value, salt, proof: tree.getProof(i) as Hex[] });
    leaves[key] = tree.leafHash(row) as Hex;
  }
  return { root: tree.root as Hex, disclosures, leaves };
}

export function leafHash(human: Address, d: Pick<Disclosure, "key" | "value" | "salt">): Hex {
  return StandardMerkleTree.of([[human, d.key, d.value, d.salt]], LEAF_TYPES).root as Hex;
}

export function verifyDisclosure(root: Hex, human: Address, d: Disclosure): boolean {
  try {
    return StandardMerkleTree.verify(root, LEAF_TYPES, [human, d.key, d.value, d.salt], d.proof);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- x402 extension "vouch"

export const VOUCH_EXT = "vouch";
/** In PaymentRequired.extensions.vouch: attributes the merchant requires, e.g. { over18: "true" }. */
export type VouchRequirement = { requiredAttributes: Record<string, string> };
/** In PaymentPayload.extensions.vouch: the agent's ERC-8004 id and the disclosures it was delegated. */
export type VouchPayload = { agentId: string; disclosures: Disclosure[] };

/** EIP-191 message the human signs to start an attestation, so nobody can attest an address they do not control. */
export const attestationMessage = (human: string, issuedAt: number) => `Vouch attestation for ${human} at ${issuedAt}`;

/** What the human hands to an agent. The agent key stays in .env. */
export type AgentBundle = { account: Address; agentId: string; signer: Address; disclosures: Disclosure[] };

/** ERC-8004 metadata key whose value is abi.encode(agentAccount). */
export const ERC8004_ACCOUNT_KEY = "vouch.account";

// ---------------------------------------------------------------- ABIs

export const agentAccountAbi = parseAbi([
  "struct Policy { uint256 perTxCap; uint256 budget; uint64 expiresAt; address[] payees; }",
  "function owner() view returns (address)",
  "function signer() view returns (address)",
  "function revoked() view returns (bool)",
  "function funded() view returns (uint256)",
  "function spent() view returns (uint256)",
  "function agentId() view returns (uint256)",
  "function delegated(bytes32 leaf) view returns (bool)",
  "function policy() view returns (Policy)",
  "function check(address to, uint256 value, uint256 validBefore) view returns (uint8)",
  "function isValidSignature(bytes32 hash, bytes signature) view returns (bytes4)",
  "function setPolicy(Policy p)",
  "function setSigner(address signer)",
  "function setDelegated(bytes32 leaf, bool on)",
  "function setAgentId(uint256 agentId)",
  "function setRevoked(bool on)",
  "function fund(uint256 amount)",
  "function withdraw(uint256 amount)",
]);

export const factoryAbi = parseAbi([
  "struct Policy { uint256 perTxCap; uint256 budget; uint64 expiresAt; address[] payees; }",
  "function create(address signer, Policy p, bytes32[] delegatedLeaves) returns (address)",
  "event AccountCreated(address indexed owner, address indexed account, address signer)",
]);

/** One-transaction setup: register the ERC-8004 agent, deploy and fund the account (EIP-2612 permit), bind both. */
export const factoryV2Abi = parseAbi([
  "struct Policy { uint256 perTxCap; uint256 budget; uint64 expiresAt; address[] payees; }",
  "function setup(address signer, Policy p, bytes32[] delegatedLeaves, string agentURI, uint256 amount, uint256 deadline, uint8 v, bytes32 r, bytes32 s) returns (address account, uint256 agentId)",
  "event AccountCreated(address indexed owner, address indexed account, address signer)",
  "event AgentSetUp(address indexed account, uint256 indexed agentId)",
]);

/** EIP-2612 permit on Arc USDC, signed by the human so the factory can fund the account in the same transaction. */
export const permitTypes = {
  Permit: [
    { name: "owner", type: "address" },
    { name: "spender", type: "address" },
    { name: "value", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const registryAbi = parseAbi([
  "function issuer() view returns (address)",
  "function attest(address human, bytes32 root, uint64 expiresAt)",
  "function revoke(address human)",
  "function attestationOf(address human) view returns (bytes32 root, uint64 expiresAt, bool revoked)",
]);

export const erc8004Abi = parseAbi([
  "function register(string agentURI) returns (uint256)",
  "function setMetadata(uint256 agentId, string key, bytes value)",
  "function getMetadata(uint256 agentId, string key) view returns (bytes)",
  "function ownerOf(uint256 agentId) view returns (address)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
]);
