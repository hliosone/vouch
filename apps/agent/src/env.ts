import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import type { AgentBundle } from "@vouch/core";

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

const agentsDir = `${ROOT}.vouch/agents`;
export const bundlePath = (role: AgentRole) => `${agentsDir}/${role}.json`;

export function readBundle(role: AgentRole): AgentBundle {
  try {
    return JSON.parse(readFileSync(bundlePath(role), "utf8")) as AgentBundle;
  } catch {
    throw new Error(`no bundle at ${bundlePath(role)}, run: npm run setup -w @vouch/agent`);
  }
}

export function writeBundle(role: AgentRole, bundle: AgentBundle) {
  mkdirSync(agentsDir, { recursive: true });
  writeFileSync(bundlePath(role), `${JSON.stringify(bundle, null, 2)}\n`);
}
