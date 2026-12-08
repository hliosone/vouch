// In-memory verification sessions. On a verified presentation: build the salted predicate tree and attest its root.
import { randomBytes } from "node:crypto";
import { buildAttributeTree, type Disclosure } from "@vouch/core";
import type { Address, Hex } from "viem";
import type { IdentityVerifier } from "./verifier.js";

export const ATTESTATION_TTL_S = 30 * 24 * 3600;
export const SESSION_TTL_MS = 10 * 60_000;

/** Writes VouchRegistry.attest and resolves with the tx hash once mined. */
export interface AttestWriter {
  attest(human: Address, root: Hex, expiresAt: bigint): Promise<Hex>;
}

export type SessionView =
  | { state: "pending" }
  | { state: "verified"; root: Hex; disclosures: Disclosure[]; leaves: Record<string, Hex>; attestTx: Hex }
  | { state: "rejected" | "error"; cause: string };

type Session = { human: Address; tx: string; startedAt: number; view: SessionView; work?: Promise<SessionView> };

export function createSessions(o: { verifier: IdentityVerifier; writer: AttestWriter; now: () => number; ttlMs?: number }) {
  const ttl = o.ttlMs ?? SESSION_TTL_MS;
  const sessions = new Map<string, Session>();
  const expired = (s: Session) => o.now() - s.startedAt > ttl;

  async function step(s: Session): Promise<SessionView> {
    const r = await o.verifier.poll(s.tx, s.startedAt);
    if (r.state !== "verified") return r;
    const t = buildAttributeTree(s.human, r.attrs);
    const expiresAt = BigInt(Math.floor(o.now() / 1000) + ATTESTATION_TTL_S);
    try {
      const attestTx = await o.writer.attest(s.human, t.root, expiresAt);
      return { state: "verified", ...t, attestTx };
    } catch (e) {
      return { state: "error", cause: `attest_failed: ${(e as Error).message}` };
    }
  }

  return {
    mode: o.verifier.mode,

    async create(human: Address) {
      for (const [id, s] of sessions) if (expired(s)) sessions.delete(id);
      const { transactionId, link } = await o.verifier.start();
      const id = randomBytes(16).toString("hex");
      sessions.set(id, { human, tx: transactionId, startedAt: o.now(), view: { state: "pending" } });
      return { id, link, mode: o.verifier.mode };
    },

    /** Polls the verifier while pending. One poll at a time per session, so a human is attested once. */
    async get(id: string): Promise<SessionView | null> {
      const s = sessions.get(id);
      if (!s || expired(s)) {
        sessions.delete(id);
        return null;
      }
      if (s.view.state !== "pending") return s.view;
      s.work ??= step(s).then((view) => {
        s.view = view;
        s.work = undefined;
        return view;
      });
      return s.work;
    },
  };
}
