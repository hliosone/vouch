// HTTP API: POST /sessions, GET /sessions/:id, GET /health. Plain node:http, CORS open for the web app.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { isAddress } from "viem";
import type { createSessions } from "./sessions.js";

type Sessions = ReturnType<typeof createSessions>;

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

export function createApp(sessions: Sessions) {
  return createServer(async (req, res) => {
    const path = new URL(req.url ?? "/", "http://x").pathname;
    try {
      if (req.method === "OPTIONS") return send(res, 204);
      if (req.method === "GET" && path === "/health") return send(res, 200, { ok: true, mode: sessions.mode });

      if (req.method === "POST" && path === "/sessions") {
        const body = (await readJson(req).catch(() => null)) as { human?: unknown } | null;
        const human = body?.human;
        if (typeof human !== "string" || !isAddress(human)) return send(res, 400, { error: "human must be an address" });
        return send(res, 201, await sessions.create(human));
      }

      const m = /^\/sessions\/([^/]+)$/.exec(path);
      if (req.method === "GET" && m) {
        const view = await sessions.get(m[1]);
        return view ? send(res, 200, view) : send(res, 404, { error: "unknown or expired session" });
      }

      send(res, 404, { error: "not found" });
    } catch (e) {
      // e.g. the EUDI verifier backend is down or refused the request
      send(res, 502, { error: (e as Error).message });
    }
  });
}
