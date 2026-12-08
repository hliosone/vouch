import { describe, expect, it } from "vitest";
import { requestAttestation } from "./attestation.js";

const human = "0x1111111111111111111111111111111111111111";
const verified = { state: "verified", root: "0xaa", disclosures: [], leaves: { region: "0xbb" }, attestTx: "0xcc" };

function fakeFetch(views: unknown[]) {
  const calls: { url: string; method: string; body?: string }[] = [];
  const fn = async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), method: init?.method ?? "GET", body: init?.body as string | undefined });
    const body = init?.method === "POST" ? { id: "s1", link: "openid4vp://x", mode: "mock" } : views.shift();
    return new Response(JSON.stringify(body), { status: init?.method === "POST" ? 201 : 200 });
  };
  return { fn: fn as typeof fetch, calls };
}

describe("requestAttestation", () => {
  it("creates a session for the human and polls until verified", async () => {
    const { fn, calls } = fakeFetch([{ state: "pending" }, { state: "pending" }, verified]);
    const links: string[] = [];
    const result = await requestAttestation("http://issuer", human, { fetch: fn, sleep: async () => {}, onLink: (l) => links.push(l) });
    expect(result.root).toBe("0xaa");
    expect(result.leaves.region).toBe("0xbb");
    expect(links).toEqual(["openid4vp://x"]);
    expect(calls[0]).toEqual({ url: "http://issuer/sessions", method: "POST", body: JSON.stringify({ human }) });
    expect(calls.slice(1).map((c) => c.url)).toEqual(Array(3).fill("http://issuer/sessions/s1"));
  });

  it("throws when the session is rejected", async () => {
    const { fn } = fakeFetch([{ state: "rejected", cause: "under age" }]);
    await expect(requestAttestation("http://issuer", human, { fetch: fn, sleep: async () => {} })).rejects.toThrow("under age");
  });
});
