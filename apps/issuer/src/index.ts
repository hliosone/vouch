// Issuer service entry point (port 4022). IDENTITY_MODE=mock (default) or live.
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { createApp } from "./app.js";
import { viemWriter } from "./registry.js";
import { createSessions } from "./sessions.js";
import { createEudiVerifier, createMockVerifier } from "./verifier.js";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const now = () => Date.now();
const mode = process.env.IDENTITY_MODE === "live" ? "live" : "mock";
const verifier =
  mode === "live" ? createEudiVerifier({ now, backend: process.env.EUDI_VERIFIER_URL || undefined }) : createMockVerifier({ now });
const writer = viemWriter({ pk: process.env.ISSUER_PK, registry: process.env.VOUCH_REGISTRY, rpc: process.env.ARC_RPC_URL });

// In live mode a demo identity stays available (ALLOW_DEMO=false turns it off), labelled as such in the dashboard.
const demo = mode === "live" && process.env.ALLOW_DEMO !== "false" ? createSessions({ verifier: createMockVerifier({ now }), writer, now }) : undefined;

const port = Number(process.env.PORT ?? 4022);
createApp(createSessions({ verifier, writer, now }), now, demo).listen(port, () => {
  console.log(`[issuer] listening on :${port}, IDENTITY_MODE=${mode}${mode === "mock" ? " (DEMO identity, no wallet)" : ""}`);
  if (!process.env.VOUCH_REGISTRY) console.log("[issuer] VOUCH_REGISTRY not set: sessions will end in attest_failed");
});
