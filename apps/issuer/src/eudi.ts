// Client for the public EUDI reference verifier backend (OpenID4VP 1.0 + DCQL) and the reading of what it returns.
// From Zecca services/api/src/connectors/identity/lib.ts, cut down to SD-JWT, birthdate and nationality.
// The backend already verified signatures, holder binding and the nonce; this only reads the disclosed values.
import { createHash, X509Certificate } from "node:crypto";
import type { Claims } from "./predicates.js";

export const PID_VCT = "urn:eudi:pid:1";
export const DEFAULT_VERIFIER = "https://verifier-backend.eudiw.dev";
/** The public backend refuses transactions without one; TEST-01 is the one it advertises. */
export const DEFAULT_INTENDED_USE_ID = "TEST-01";

/** EU test PID issuer CAs, sent as issuer_chain so test PIDs are trusted. */
export const EUDI_TEST_CAS = [
  "https://preprod.pki.eudiw.dev/aia/PIDIssuerCA02-UT.cacert.pem",
  "https://preprod.pki.eudiw.dev/aia/PIDIssuerCA02-EU.cacert.pem",
];

// Plain claim paths, no claim_sets: some wallets answer "credential missing" to claim_sets.
const REQUESTED = ["birthdate", "nationalities"];

export function buildPresentationRequest(o: { nonce: string; intendedUseId: string; issuerChain?: string }) {
  return {
    dcql_query: {
      credentials: [
        { id: "pid", format: "dc+sd-jwt", meta: { vct_values: [PID_VCT] }, claims: REQUESTED.map((c) => ({ path: [c] })) },
      ],
    },
    nonce: o.nonce,
    jar_mode: "by_reference",
    request_uri_method: "get",
    response_mode: "direct_post.jwt",
    profile: "openid4vp",
    intended_use_id: o.intendedUseId,
    ...(o.issuerChain ? { issuer_chain: o.issuerChain } : {}),
  };
}

export type Transaction = { transactionId: string; clientId: string; requestUri: string; requestUriMethod: string };

export async function createTransaction(f: typeof fetch, backend: string, body: unknown): Promise<Transaction> {
  const res = await f(`${backend}/ui/presentations`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, string | undefined>;
  if (res.status !== 200) throw new Error(`EUDI verifier refused the transaction: ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  return {
    transactionId: String(json.transaction_id),
    clientId: String(json.client_id),
    requestUri: String(json.request_uri),
    requestUriMethod: json.request_uri_method ?? "get",
  };
}

/** Wallet deep link. The EUDI reference wallet registers eudi-openid4vp. */
export function qrUrl(scheme: string, t: Omit<Transaction, "transactionId">): string {
  const q = new URLSearchParams({ client_id: t.clientId, request_uri: t.requestUri, request_uri_method: t.requestUriMethod });
  return `${scheme}://?${q.toString()}`;
}

type VerifierEvent = { actor?: string; event?: string; cause?: string };

export type PollResult =
  | { state: "pending" }
  | { state: "verified"; vpToken: Record<string, unknown> }
  | { state: "rejected"; cause: string }
  | { state: "wallet_error"; cause: string };

/**
 * Events first, then the result (asking for the result early makes the backend log noise):
 * no wallet event beyond "Request object retrieved" -> pending; "Wallet response posted" -> read the result;
 * any other wallet event -> rejected.
 */
export async function pollTransaction(f: typeof fetch, backend: string, tx: string): Promise<PollResult> {
  const id = encodeURIComponent(tx);
  const evRes = await f(`${backend}/ui/presentations/${id}/events`);
  if (evRes.status !== 200) return { state: "pending" };
  const ev = (await evRes.json().catch(() => ({}))) as { events?: VerifierEvent[] };
  const last = (ev.events ?? []).filter((e) => e.actor === "Wallet" && e.event !== "Request object retrieved").at(-1);
  if (!last) return { state: "pending" };
  if (last.event !== "Wallet response posted") return { state: "rejected", cause: String(last.cause ?? last.event) };
  const res = await f(`${backend}/ui/presentations/${id}`);
  const result = (await res.json().catch(() => ({}))) as { vp_token?: Record<string, unknown>; error?: string };
  if (res.status !== 200) return { state: "pending" };
  if (result.vp_token) return { state: "verified", vpToken: result.vp_token };
  return { state: "wallet_error", cause: String(result.error ?? "no vp_token") };
}

// ---------------------------------------------------------------- reading the claims

const b64json = (s: string): unknown => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** Minimal SD-JWT resolution: only disclosures whose digest the signed payload lists count. */
export function resolveSdJwt(token: string): Record<string, Json> {
  const parts = token.split("~");
  const payload = b64json(parts[0].split(".")[1]) as Record<string, Json>;
  const alg = String(payload._sd_alg ?? "sha-256").replace("-", "");
  const byDigest = new Map<string, Json[]>();
  for (const d of parts.slice(1).filter(Boolean)) {
    try {
      const decoded = b64json(d);
      if (Array.isArray(decoded)) byDigest.set(createHash(alg).update(d, "ascii").digest("base64url"), decoded as Json[]);
    } catch {
      // the trailing KB-JWT, or junk
    }
  }
  const isLeaf = (v: Json) => v === null || typeof v !== "object";
  const resolve = (node: Json, shown: boolean): Json => {
    if (Array.isArray(node)) {
      return node.flatMap((el) => {
        const dgst = el && typeof el === "object" && !Array.isArray(el) ? el["..."] : undefined;
        if (typeof dgst !== "string") return !shown && isLeaf(el) ? [] : [resolve(el, shown)];
        const d = byDigest.get(dgst);
        return d && d.length === 2 ? [resolve(d[1], true)] : [];
      });
    }
    if (node && typeof node === "object") {
      const out: Record<string, Json> = {};
      for (const [k, v] of Object.entries(node)) if (k !== "_sd" && k !== "_sd_alg" && (shown || !isLeaf(v))) out[k] = resolve(v, shown);
      for (const dgst of Array.isArray(node._sd) ? node._sd : []) {
        const d = typeof dgst === "string" ? byDigest.get(dgst) : undefined;
        if (d && d.length === 3) out[String(d[1])] = resolve(d[2], true);
      }
      return out;
    }
    return node;
  };
  return resolve(payload, false) as Record<string, Json>;
}

const codes = (v: Json | undefined): string[] =>
  ([] as Json[]).concat(v ?? []).filter((c): c is string => typeof c === "string" && c.length > 0);

/** Birthdate and nationality codes from a verified vp_token `{ pid: [sd-jwt] }`; null when no SD-JWT is there. */
export function readClaims(vpToken: Record<string, unknown> | null | undefined): Claims | null {
  for (const presentations of Object.values(vpToken ?? {})) {
    for (const p of ([] as unknown[]).concat(presentations)) {
      if (typeof p !== "string" || !p.includes("~")) continue;
      const c = resolveSdJwt(p);
      const countries = [c.nationalities, c.nationality, c.issuing_country].map(codes).find((l) => l.length) ?? [];
      return { birthdate: typeof c.birthdate === "string" ? c.birthdate : null, countries };
    }
  }
  return null;
}

// ---------------------------------------------------------------- trust: issuer_chain

let caPem: Promise<string> | undefined;
/** The EUDI test CAs as one PEM string, fetched once (retried after a failure). */
export function eudiTestCas(f: typeof fetch = fetch): Promise<string> {
  caPem ??= Promise.all(
    EUDI_TEST_CAS.map(async (u) => {
      const r = await f(u);
      if (!r.ok) throw new Error(`${u} -> ${r.status}`);
      return new X509Certificate(Buffer.from(await r.arrayBuffer())).toString().trim();
    }),
  )
    .then((pems) => pems.join("\n"))
    .catch((e: unknown) => {
      caPem = undefined;
      throw e;
    });
  return caPem;
}
