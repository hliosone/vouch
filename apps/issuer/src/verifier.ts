// The identity verifier behind one interface: the public EUDI reference verifier (live) or a demo identity (mock).
// From Zecca services/api/src/connectors/identity/verifier.ts. Only predicates leave this module: the presentation
// and its claims are read here and dropped, never logged, stored or returned.
import { randomBytes } from "node:crypto";
import type { Attribute } from "@vouch/core";
import {
  buildPresentationRequest,
  createTransaction,
  DEFAULT_INTENDED_USE_ID,
  DEFAULT_VERIFIER,
  eudiTestCas,
  pollTransaction,
  qrUrl,
  readClaims,
} from "./eudi.js";
import { derivePredicates, type Claims } from "./predicates.js";

export type VerifierStatus =
  | { state: "pending" }
  | { state: "verified"; attrs: Attribute[] }
  | { state: "rejected"; cause: string }
  | { state: "error"; cause: string };

export interface IdentityVerifier {
  readonly mode: "live" | "mock";
  start(): Promise<{ transactionId: string; link: string }>;
  /** `startedAtMs`: when the session was created (the mock answers 3 s later). */
  poll(transactionId: string, startedAtMs: number): Promise<VerifierStatus>;
}

/** DEMO ONLY: the fixed test identity of IDENTITY_MODE=mock. Not a real person. */
export const MOCK_CLAIMS: Claims = { birthdate: "1994-03-12", countries: ["FR"] };
export const MOCK_DELAY_MS = 3_000;

export function createMockVerifier(o: { now: () => number; delayMs?: number }): IdentityVerifier {
  const delay = o.delayMs ?? MOCK_DELAY_MS;
  return {
    mode: "mock",
    async start() {
      const id = `mock_${randomBytes(12).toString("hex")}`;
      const link = qrUrl("eudi-openid4vp", {
        clientId: "x509_san_dns:demo-issuer.vouch.invalid",
        requestUri: `https://demo-issuer.vouch.invalid/request/${id}`,
        requestUriMethod: "get",
      });
      return { transactionId: id, link };
    },
    async poll(_tx, startedAtMs) {
      if (o.now() - startedAtMs < delay) return { state: "pending" };
      return { state: "verified", attrs: derivePredicates(MOCK_CLAIMS, o.now()) };
    },
  };
}

export function createEudiVerifier(o: {
  now: () => number;
  fetch?: typeof fetch;
  backend?: string;
  intendedUseId?: string;
  /** PEM of the CAs sent as issuer_chain. Default: the EU test PID CAs, fetched once. */
  loadCas?: () => Promise<string>;
  log?: (msg: string) => void;
}): IdentityVerifier {
  const f = o.fetch ?? fetch;
  const backend = (o.backend ?? DEFAULT_VERIFIER).replace(/\/+$/, "");
  // EUDIW_EXTRA_ISSUER_CA (base64 PEM) also trusts our test PID issuer (scripts/test-pid-issuer).
  const extra = process.env.EUDIW_EXTRA_ISSUER_CA ? Buffer.from(process.env.EUDIW_EXTRA_ISSUER_CA, "base64").toString("utf8").trim() : "";
  const loadCas = o.loadCas ?? (async () => [await eudiTestCas(f), extra].filter(Boolean).join("\n"));
  const log = o.log ?? ((m: string) => console.log(m));
  const short = (tx: string) => tx.slice(0, 8);

  return {
    mode: "live",
    async start() {
      const chain = await loadCas().catch((e: unknown) => {
        log(`[issuer] EU test CAs not fetched, request goes without them: ${(e as Error).message}`);
        return "";
      });
      const request = buildPresentationRequest({
        nonce: randomBytes(16).toString("base64url"),
        intendedUseId: o.intendedUseId ?? DEFAULT_INTENDED_USE_ID,
        ...(chain.trim() ? { issuerChain: chain.trim() } : {}),
      });
      const t = await createTransaction(f, backend, request);
      log(`[issuer] request ${short(t.transactionId)} created`);
      return { transactionId: t.transactionId, link: qrUrl(process.env.WALLET_SCHEME || "eudi-openid4vp", t) };
    },
    async poll(tx) {
      let r;
      try {
        r = await pollTransaction(f, backend, tx);
      } catch (e) {
        log(`[issuer] ${short(tx)} verifier unreachable: ${(e as Error).message}`);
        return { state: "pending" };
      }
      if (r.state === "pending" || r.state === "rejected") return r;
      if (r.state === "wallet_error") return { state: "error", cause: r.cause };
      let claims: Claims | null = null;
      try {
        claims = readClaims(r.vpToken);
      } catch {
        // unreadable, handled below
      }
      if (!claims) return { state: "error", cause: "unreadable_presentation" };
      log(`[issuer] ${short(tx)} verified`);
      return { state: "verified", attrs: derivePredicates(claims, o.now()) };
    },
  };
}
