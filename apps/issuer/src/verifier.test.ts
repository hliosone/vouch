import { describe, expect, it } from "vitest";
import { sdJwt } from "./sdjwt.fixture.js";
import { createEudiVerifier, createMockVerifier } from "./verifier.js";

const NOW = Date.parse("2026-12-08T12:00:00Z");
const tx = { transaction_id: "TX1", client_id: "x509_san_dns:verifier.test", request_uri: "https://verifier.test/r/TX1" };

function backend(answer: (url: string) => { status: number; body: unknown }) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const a = answer(url);
    return { status: a.status, ok: a.status === 200, json: async () => a.body };
  }) as unknown as typeof fetch;
  return { f, calls };
}

const posted = (vpToken: unknown) =>
  backend((url) =>
    url.endsWith("/events")
      ? { status: 200, body: { events: [{ actor: "Wallet", event: "Wallet response posted" }] } }
      : { status: 200, body: { vp_token: vpToken } },
  );

describe("mock verifier", () => {
  it("pending before 3 s, then the demo identity as predicates", async () => {
    let now = NOW;
    const v = createMockVerifier({ now: () => now });
    expect(v.mode).toBe("mock");
    const t = await v.start();
    expect(t.link).toMatch(/^eudi-openid4vp:\/\/\?client_id=/);
    now += 2_999;
    expect(await v.poll(t.transactionId, NOW)).toEqual({ state: "pending" });
    now += 1;
    expect(await v.poll(t.transactionId, NOW)).toEqual({
      state: "verified",
      attrs: [
        { key: "over18", value: "true" },
        { key: "region", value: "EU" },
      ],
    });
  });
});

describe("EUDI verifier", () => {
  it("sends the SD-JWT PID request with TEST-01 and the test CAs; link uses eudi-openid4vp", async () => {
    const b = backend(() => ({ status: 200, body: tx }));
    const v = createEudiVerifier({ fetch: b.f, now: () => NOW, loadCas: async () => "PEM-UT\nPEM-EU" });
    const t = await v.start();
    expect(b.calls[0].url).toBe("https://verifier-backend.eudiw.dev/ui/presentations");
    const body = JSON.parse(String(b.calls[0].init!.body));
    expect(body).toMatchObject({ intended_use_id: "TEST-01", issuer_chain: "PEM-UT\nPEM-EU" });
    expect(body.nonce).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    expect(t.transactionId).toBe("TX1");
    expect(t.link.startsWith("eudi-openid4vp://?client_id=x509_san_dns%3Averifier.test")).toBe(true);
  });

  it("starts without the test CAs when they cannot be fetched", async () => {
    const b = backend(() => ({ status: 200, body: tx }));
    const v = createEudiVerifier({ fetch: b.f, now: () => NOW, loadCas: () => Promise.reject(new Error("offline")), log: () => {} });
    await v.start();
    expect(JSON.parse(String(b.calls[0].init!.body)).issuer_chain).toBeUndefined();
  });

  it("verified: returns predicates only and logs no claim value", async () => {
    const token = sdJwt({ birthdate: "1964-08-12", nationalities: ["DE"] });
    const lines: string[] = [];
    const v = createEudiVerifier({ fetch: posted({ pid: [token] }).f, now: () => NOW, loadCas: async () => "", log: (m) => lines.push(m) });
    expect(await v.poll("TX1", 0)).toEqual({
      state: "verified",
      attrs: [
        { key: "over18", value: "true" },
        { key: "region", value: "EU" },
      ],
    });
    for (const secret of ["1964", "DE", token.slice(0, 20)]) expect(lines.join("\n")).not.toContain(secret);
  });

  it("rejected, wallet error, unreadable presentation, network failure", async () => {
    const opts = { now: () => NOW, loadCas: async () => "", log: () => {} };
    const failed = backend(() => ({ status: 200, body: { events: [{ actor: "Wallet", event: "Wallet failed", cause: "IssuerCertificateIsNotTrusted" }] } }));
    expect(await createEudiVerifier({ ...opts, fetch: failed.f }).poll("T", 0)).toEqual({ state: "rejected", cause: "IssuerCertificateIsNotTrusted" });
    const denied = backend((url) =>
      url.endsWith("/events") ? { status: 200, body: { events: [{ actor: "Wallet", event: "Wallet response posted" }] } } : { status: 200, body: { error: "access_denied" } },
    );
    expect(await createEudiVerifier({ ...opts, fetch: denied.f }).poll("T", 0)).toEqual({ state: "error", cause: "access_denied" });
    expect(await createEudiVerifier({ ...opts, fetch: posted({ pid: [42] }).f }).poll("T", 0)).toEqual({ state: "error", cause: "unreadable_presentation" });
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect(await createEudiVerifier({ ...opts, fetch: down }).poll("T", 0)).toEqual({ state: "pending" });
  });
});
