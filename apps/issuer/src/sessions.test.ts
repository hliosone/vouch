import { describe, expect, it } from "vitest";
import { leafHash, verifyDisclosure } from "@vouch/core";
import type { Hex } from "viem";
import { createSessions, ATTESTATION_TTL_S, type AttestWriter } from "./sessions.js";
import { createMockVerifier, MOCK_CLAIMS, type IdentityVerifier } from "./verifier.js";

const HUMAN = "0x1111111111111111111111111111111111111111";
const TX = `0x${"ab".repeat(32)}` as Hex;

function fakeWriter() {
  const calls: { human: string; root: Hex; expiresAt: bigint }[] = [];
  const writer: AttestWriter = {
    async attest(human, root, expiresAt) {
      calls.push({ human, root, expiresAt });
      return TX;
    },
  };
  return { writer, calls };
}

function setup(o: { verifier?: IdentityVerifier; writer?: AttestWriter } = {}) {
  const clock = { now: Date.parse("2026-12-08T12:00:00Z") };
  const now = () => clock.now;
  const w = fakeWriter();
  const s = createSessions({ verifier: o.verifier ?? createMockVerifier({ now }), writer: o.writer ?? w.writer, now });
  return { clock, s, calls: w.calls };
}

describe("sessions, mock flow", () => {
  it("pending, then verified with an attestation of the predicate tree", async () => {
    const { clock, s, calls } = setup();
    const { id, link, mode } = await s.create(HUMAN);
    expect(mode).toBe("mock");
    expect(link).toMatch(/^eudi-openid4vp:/);
    expect(await s.get(id)).toEqual({ state: "pending" });

    clock.now += 3_000;
    const v = await s.get(id);
    if (v?.state !== "verified") throw new Error(`expected verified, got ${JSON.stringify(v)}`);
    expect(v.attestTx).toBe(TX);
    expect(v.disclosures.map((d) => [d.key, d.value]).sort()).toEqual([
      ["over18", "true"],
      ["region", "EU"],
    ]);
    for (const d of v.disclosures) {
      expect(verifyDisclosure(v.root, HUMAN, d)).toBe(true);
      expect(v.leaves[d.key]).toBe(leafHash(HUMAN, d));
    }
    expect(calls).toEqual([{ human: HUMAN, root: v.root, expiresAt: BigInt(clock.now / 1000 + ATTESTATION_TTL_S) }]);

    // Later reads return the same result and never attest again.
    expect(await s.get(id)).toEqual(v);
    expect(calls).toHaveLength(1);
  });

  it("concurrent reads attest once", async () => {
    const { clock, s, calls } = setup();
    const { id } = await s.create(HUMAN);
    clock.now += 3_000;
    const [a, b] = await Promise.all([s.get(id), s.get(id)]);
    expect(a).toEqual(b);
    expect(calls).toHaveLength(1);
  });

  it("the session response holds no birthdate or country", async () => {
    const { clock, s } = setup();
    const { id } = await s.create(HUMAN);
    clock.now += 3_000;
    const json = JSON.stringify(await s.get(id));
    for (const secret of [MOCK_CLAIMS.birthdate!, "1994", ...MOCK_CLAIMS.countries, "birthdate", "nationalit"]) {
      expect(json).not.toContain(secret);
    }
  });

  it("a failed attestation is an error, not a verification", async () => {
    const writer: AttestWriter = {
      async attest() {
        throw new Error("VOUCH_REGISTRY not set");
      },
    };
    const { clock, s } = setup({ writer });
    const { id } = await s.create(HUMAN);
    clock.now += 3_000;
    expect(await s.get(id)).toEqual({ state: "error", cause: "attest_failed: VOUCH_REGISTRY not set" });
  });

  it("rejected stays rejected", async () => {
    const verifier: IdentityVerifier = {
      mode: "live",
      start: async () => ({ transactionId: "T", link: "eudi-openid4vp://?x" }),
      poll: async () => ({ state: "rejected", cause: "IssuerCertificateIsNotTrusted" }),
    };
    const { s } = setup({ verifier });
    const { id } = await s.create(HUMAN);
    expect(await s.get(id)).toEqual({ state: "rejected", cause: "IssuerCertificateIsNotTrusted" });
  });

  it("unknown and expired sessions read as null", async () => {
    const { clock, s } = setup();
    expect(await s.get("nope")).toBeNull();
    const { id } = await s.create(HUMAN);
    clock.now += 11 * 60_000;
    expect(await s.get(id)).toBeNull();
  });
});
