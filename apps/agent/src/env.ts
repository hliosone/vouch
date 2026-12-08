import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import type { AgentBundle } from "@vouch/core";
import type { Attestation } from "./attestation.js";

export const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
config({ path: `${ROOT}.env`, quiet: true });

export const AGENT_ROLES = ["AGENT", "AGENT_NODELEG"] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set in .env`);
  return value;
}

export function agentRole(value: string | undefined): AgentRole {
  const role = (value ?? "AGENT").toUpperCase();
  if (!(AGENT_ROLES as readonly string[]).includes(role)) throw new Error(`role must be one of ${AGENT_ROLES.join(", ")}`);
  return role as AgentRole;
}

const VOUCH_DIR = `${ROOT}.vouch`;
export const bundlePath = (role: AgentRole) => `${VOUCH_DIR}/agents/${role}.json`;
const attestationPath = `${VOUCH_DIR}/attestation.json`;

function readJson<T>(path: string): T | null {
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

function writeJson(path: string, data: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

export function readBundle(role: AgentRole): AgentBundle {
  const bundle = readJson<AgentBundle>(bundlePath(role));
  if (!bundle) throw new Error(`no bundle at ${bundlePath(role)}, run: npm run setup -w @vouch/agent`);
  return bundle;
}

export const findBundle = (role: AgentRole) => readJson<AgentBundle>(bundlePath(role));
export const writeBundle = (role: AgentRole, bundle: AgentBundle) => writeJson(bundlePath(role), bundle);

// The salts only exist in the issuer response, so setup keeps them to reuse a still valid attestation.
export const readAttestation = () => readJson<Attestation>(attestationPath);
export const writeAttestation = (a: Attestation) => writeJson(attestationPath, a);
