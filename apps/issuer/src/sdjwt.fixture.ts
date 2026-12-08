// Test helper: a hand-made SD-JWT presentation (no signature check happens here, the verifier backend does it).
import { createHash, randomBytes } from "node:crypto";

const json64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const dg = (d: string) => createHash("sha256").update(d, "ascii").digest("base64url");

export function sdJwt(claims: Record<string, unknown>, plain: Record<string, unknown> = {}) {
  const ds = Object.entries(claims).map(([k, v]) => json64([randomBytes(8).toString("base64url"), k, v]));
  const payload = { iss: "https://issuer.test", vct: "urn:eudi:pid:1", _sd_alg: "sha-256", _sd: ds.map(dg), ...plain };
  return `${json64({ alg: "ES256" })}.${json64(payload)}.sig~${ds.join("~")}~kb`;
}

export { json64 };
