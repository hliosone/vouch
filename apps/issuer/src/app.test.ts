import { afterEach, describe, expect, it } from "vitest";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "./app.js";
import { createSessions, type AttestWriter } from "./sessions.js";
import { createMockVerifier } from "./verifier.js";

const HUMAN = "0x1111111111111111111111111111111111111111";
const writer: AttestWriter = { attest: async () => `0x${"cd".repeat(32)}` };
let server: Server;

async function start() {
  const clock = { now: Date.parse("2026-12-08T12:00:00Z") };
  const now = () => clock.now;
  server = createApp(createSessions({ verifier: createMockVerifier({ now }), writer, now }));
  await new Promise<void>((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { clock, base };
}

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

afterEach(() => new Promise<void>((r) => server.close(() => r())));

describe("issuer HTTP", () => {
  it("health and CORS preflight", async () => {
    const { base } = await start();
    const h = await fetch(`${base}/health`);
    expect(await h.json()).toEqual({ ok: true, mode: "mock" });
    expect(h.headers.get("access-control-allow-origin")).toBe("*");
    const pre = await fetch(`${base}/sessions`, { method: "OPTIONS" });
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-methods")).toContain("POST");
  });

  it("refuses a bad human address and unknown sessions", async () => {
    const { base } = await start();
    expect((await post(`${base}/sessions`, { human: "nope" })).status).toBe(400);
    expect((await post(`${base}/sessions`, "not json")).status).toBe(400);
    expect((await fetch(`${base}/sessions/unknown`)).status).toBe(404);
    expect((await fetch(`${base}/other`)).status).toBe(404);
  });

  it("mock flow end to end", async () => {
    const { clock, base } = await start();
    const created = await post(`${base}/sessions`, { human: HUMAN });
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
