// HTTP API: POST /sessions (signed by the human), GET /sessions/:id, GET /health. Plain node:http, CORS open for the web app.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { isAddress, isHex, verifyMessage, type Address, type Hex } from "viem";
import { attestationMessage } from "@vouch/core";
import type { createSessions } from "./sessions.js";

type Sessions = ReturnType<typeof createSessions>;

const MAX_AGE_S = 300;
const MAX_SKEW_S = 60;

export { attestationMessage };

type SessionRequest = { human?: unknown; signature?: unknown; issuedAt?: unknown; mode?: unknown } | null;

async function signedByHuman(body: SessionRequest, human: Address, nowMs: number) {
  const { signature, issuedAt } = body ?? {};
  if (typeof signature !== "string" || !isHex(signature) || !Number.isInteger(issuedAt)) return false;
  const age = Math.floor(nowMs / 1000) - (issuedAt as number);
  if (age > MAX_AGE_S || age < -MAX_SKEW_S) return false;
  const message = attestationMessage(human, issuedAt as number);
  return verifyMessage({ address: human, message, signature: signature as Hex }).catch(() => false);
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    ...(body === undefined ? {} : { "content-type": "application/json" }),
  });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) throw new Error("body too large");
  }
  return JSON.parse(raw);
}

/** `demo`: optional mock sessions next to live ones, for people without an EUDI wallet (POST body mode "demo"). */
export function createApp(sessions: Sessions, now: () => number = Date.now, demo?: Sessions) {
  return createServer(async (req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    try {
      if (req.method === "OPTIONS") return send(res, 204);
      if (req.method === "GET" && path === "/health") return send(res, 200, { ok: true, mode: sessions.mode, demo: !!demo });

      if (req.method === "POST" && path === "/sessions") {
        const body = (await readJson(req).catch(() => null)) as SessionRequest;
        const human = body?.human;
        if (typeof human !== "string" || !isAddress(human)) return send(res, 400, { error: "human must be an address" });
        if (!(await signedByHuman(body, human, now()))) return send(res, 401, { error: "bad or stale human signature" });
        const target = body?.mode === "demo" && demo ? demo : sessions;
        return send(res, 201, await target.create(human));
      }

      const m = /^\/sessions\/([^/]+)$/.exec(path);
      if (req.method === "GET" && m) {
        const view = (await sessions.get(m[1])) ?? (await demo?.get(m[1]));
        return view ? send(res, 200, view) : send(res, 404, { error: "unknown or expired session" });
      }

      send(res, 404, { error: "not found" });
    } catch (e) {
      // e.g. the EUDI verifier backend is down or refused the request
      send(res, 502, { error: (e as Error).message });
    }
  });
}
