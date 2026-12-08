import { afterEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { attestationMessage, createApp } from "./app.js";
import { createSessions, type AttestWriter } from "./sessions.js";
import { createMockVerifier } from "./verifier.js";

const human = privateKeyToAccount(generatePrivateKey());
const HUMAN = human.address;
const T0 = Date.parse("2026-12-08T12:00:00Z");
const writer: AttestWriter = { attest: async () => `0x${"cd".repeat(32)}` };
let server: Server;

async function start() {
  const clock = { now: T0 };
  const now = () => clock.now;
  server = createApp(createSessions({ verifier: createMockVerifier({ now }), writer, now }), now);
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { clock, base };
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

async function signed(issuedAt = Math.floor(T0 / 1000), signer = human) {
  const signature = await signer.signMessage({ message: attestationMessage(HUMAN, issuedAt) });
  return { human: HUMAN, signature, issuedAt };
}

afterEach(() => new Promise<void>((r) => server.close(() => r())));

describe("issuer HTTP", () => {
  it("routes mode demo to the demo sessions next to live ones", async () => {
    const clock = { now: T0 };
    const now = () => clock.now;
    const live = createSessions({ verifier: { mode: "live", start: async () => ({ transactionId: "t", link: "openid4vp://x" }), poll: async () => ({ state: "pending" }) }, writer, now });
    server = createApp(live, now, createSessions({ verifier: createMockVerifier({ now }), writer, now }));
    await new Promise<void>((r) => server.listen(0, r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ ok: true, mode: "live", demo: true });
    const d = await (await post(`${base}/sessions`, { ...(await signed()), mode: "demo" })).json();
    const l = await (await post(`${base}/sessions`, await signed())).json();
    expect(d.mode).toBe("mock");
    expect(l.mode).toBe("live");
    expect((await fetch(`${base}/sessions/${d.id}`)).status).toBe(200);
  });

  it("health and CORS preflight", async () => {
    const { base } = await start();
    const h = await fetch(`${base}/health`);
    expect(await h.json()).toEqual({ ok: true, mode: "mock", demo: false });
    expect(h.headers.get("access-control-allow-origin")).toBe("*");
    const pre = await fetch(`${base}/sessions`, { method: "OPTIONS" });
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-methods")).toContain("POST");
  });

  it("refuses a bad human address and unknown sessions", async () => {
    const { base } = await start();
    expect((await post(`${base}/sessions`, { ...(await signed()), human: "nope" })).status).toBe(400);
    expect((await post(`${base}/sessions`, "not json")).status).toBe(400);
    expect((await fetch(`${base}/sessions/unknown`)).status).toBe(404);
    expect((await fetch(`${base}/other`)).status).toBe(404);
  });

  it("refuses a session the human did not sign", async () => {
    const { base } = await start();
    const other = privateKeyToAccount(generatePrivateKey());
    expect((await post(`${base}/sessions`, { human: HUMAN })).status).toBe(401);
    expect((await post(`${base}/sessions`, await signed(undefined, other))).status).toBe(401);
    const s = await signed();
    expect((await post(`${base}/sessions`, { ...s, signature: "0x1234" })).status).toBe(401);
    expect((await post(`${base}/sessions`, { ...s, issuedAt: s.issuedAt + 1 })).status).toBe(401);
  });

  it("refuses a stale or future issuedAt", async () => {
    const { base } = await start();
    const t = Math.floor(T0 / 1000);
    expect((await post(`${base}/sessions`, await signed(t - 301))).status).toBe(401);
    expect((await post(`${base}/sessions`, await signed(t + 61))).status).toBe(401);
    expect((await post(`${base}/sessions`, await signed(t - 299))).status).toBe(201);
  });

  it("mock flow end to end", async () => {
    const { clock, base } = await start();
    const created = await post(`${base}/sessions`, await signed());
    expect(created.status).toBe(201);
    const { id, link, mode } = await created.json();
    expect(mode).toBe("mock");
    expect(link).toMatch(/^eudi-openid4vp:/);
    expect(await (await fetch(`${base}/sessions/${id}`)).json()).toEqual({ state: "pending" });
    clock.now += 3_000;
    const v = await (await fetch(`${base}/sessions/${id}`)).json();
    expect(v.state).toBe("verified");
    expect(Object.keys(v).sort()).toEqual(["attestTx", "disclosures", "leaves", "root", "state"]);
    expect(Object.keys(v.leaves).sort()).toEqual(["over18", "region"]);
  });
});
