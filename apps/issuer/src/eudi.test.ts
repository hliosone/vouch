// Hand-made fixtures only, no real PID data. Adapted from Zecca identity/lib.test.ts.
import { describe, expect, it } from "vitest";
import { json64, sdJwt } from "./sdjwt.fixture.js";
import { buildPresentationRequest, createTransaction, pollTransaction, qrUrl, readClaims, resolveSdJwt } from "./eudi.js";

const fakeFetch = (events: unknown[], result: unknown = {}) =>
  (async (url: string) => ({
    status: 200,
    json: async () => (url.endsWith("/events") ? { events } : result),
  })) as unknown as typeof fetch;

describe("presentation request", () => {
  it("asks birthdate and nationalities as plain SD-JWT claim paths, no names", () => {
    const req = buildPresentationRequest({ nonce: "n", intendedUseId: "TEST-01" });
    const cred = req.dcql_query.credentials[0];
    expect(cred).toMatchObject({ format: "dc+sd-jwt", meta: { vct_values: ["urn:eudi:pid:1"] } });
    expect(cred.claims.map((c) => c.path)).toEqual([["birthdate"], ["nationalities"]]);
    expect(req).toMatchObject({ jar_mode: "by_reference", request_uri_method: "get", response_mode: "direct_post.jwt" });
    expect(req.issuer_chain).toBeUndefined();
    expect(buildPresentationRequest({ nonce: "n", intendedUseId: "T", issuerChain: "PEM" }).issuer_chain).toBe("PEM");
  });

  it("qrUrl builds the wallet deep link", () => {
    const u = qrUrl("eudi-openid4vp", { clientId: "x509_hash:abc", requestUri: "https://v/r/x", requestUriMethod: "get" });
    expect(u).toBe("eudi-openid4vp://?client_id=x509_hash%3Aabc&request_uri=https%3A%2F%2Fv%2Fr%2Fx&request_uri_method=get");
  });
});

describe("readClaims", () => {
  it("reads birthdate and the nationalities array", () => {
    expect(readClaims({ pid: [sdJwt({ birthdate: "1990-01-01", nationalities: ["FR", "CH"] })] })).toEqual({
      birthdate: "1990-01-01",
      countries: ["FR", "CH"],
    });
  });

  it("falls back to nationality, then issuing_country", () => {
    expect(readClaims({ pid: [sdJwt({ birthdate: "1990-01-01", nationality: "DE" })] })?.countries).toEqual(["DE"]);
    expect(readClaims({ pid: [sdJwt({ birthdate: "1990-01-01", issuing_country: "PT" })] })?.countries).toEqual(["PT"]);
  });

  it("missing claims read as null and empty", () => {
    expect(readClaims({ pid: [sdJwt({ given_name: "x" })] })).toEqual({ birthdate: null, countries: [] });
  });

  it("only selectively disclosed values count", () => {
    const t = sdJwt({}, { birthdate: "2000-01-01", nationalities: ["FR"] });
    expect(readClaims({ pid: [t] })).toEqual({ birthdate: null, countries: [] });
    const forged = `${t.split("~")[0]}~${json64(["s", "birthdate", "1900-01-01"])}~`;
    expect(resolveSdJwt(forged).birthdate).toBeUndefined();
  });

  it("no SD-JWT presentation reads as null", () => {
    expect(readClaims({ pid: [42] })).toBeNull();
    expect(readClaims(undefined)).toBeNull();
  });
});

describe("verifier backend client", () => {
  it("pollTransaction: pending, verified, rejected, wallet_error", async () => {
    expect(await pollTransaction(fakeFetch([]), "b", "t")).toEqual({ state: "pending" });
    const posted = [{ actor: "Wallet", event: "Wallet response posted" }];
    expect(await pollTransaction(fakeFetch(posted, { vp_token: { pid: ["x~"] } }), "b", "t")).toEqual({
      state: "verified",
      vpToken: { pid: ["x~"] },
    });
    expect((await pollTransaction(fakeFetch(posted, { error: "access_denied" }), "b", "t")).state).toBe("wallet_error");
    const bad = [{ actor: "Wallet", event: "Wallet failed", cause: "IssuerCertificateIsNotTrusted" }];
    expect(await pollTransaction(fakeFetch(bad), "b", "t")).toEqual({ state: "rejected", cause: "IssuerCertificateIsNotTrusted" });
  });

  it("createTransaction posts the request; throws on non-200", async () => {
    const ok = (async () => ({
      status: 200,
      json: async () => ({ transaction_id: "T", client_id: "C", request_uri: "https://v/r/T" }),
    })) as unknown as typeof fetch;
    expect(await createTransaction(ok, "https://v", {})).toEqual({ transactionId: "T", clientId: "C", requestUri: "https://v/r/T", requestUriMethod: "get" });
    const bad = (async () => ({ status: 400, json: async () => ({ error: "invalid" }) })) as unknown as typeof fetch;
    await expect(createTransaction(bad, "https://v", {})).rejects.toThrow(/400/);
  });
});
