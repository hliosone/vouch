import { describe, expect, it } from "vitest";
import { viemWriter } from "./registry.js";

const HUMAN = "0x1111111111111111111111111111111111111111";
const ROOT = `0x${"00".repeat(32)}` as const;

describe("viemWriter", () => {
  it("refuses to attest before the registry and issuer key are configured", async () => {
    await expect(viemWriter({}).attest(HUMAN, ROOT, 1n)).rejects.toThrow("VOUCH_REGISTRY not set");
    await expect(viemWriter({ registry: HUMAN }).attest(HUMAN, ROOT, 1n)).rejects.toThrow("ISSUER_PK not set");
  });
});
