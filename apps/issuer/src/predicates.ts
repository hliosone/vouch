// Turns the disclosed PID claims into the only facts Vouch keeps: over18 and region.
import type { Attribute } from "@vouch/core";

/** What is read from a presentation, held only long enough to derive the predicates. */
export type Claims = { birthdate: string | null; countries: string[] };

// ISO 3166-1 alpha-2 codes of the 27 EU member states.
const EU = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
]);

export const isEuCountry = (code: string): boolean => EU.has(code.toUpperCase());

// From Zecca services/api/src/connectors/identity/lib.ts.
/** 18 or older at `nowMs`, counted in UTC. 29 February turns 18 on 1 March. Junk or impossible dates are never over 18. */
export function isOver18(birthdate: string, nowMs: number): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthdate ?? "");
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const born = new Date(Date.UTC(y, mo - 1, d));
  if (born.getUTCFullYear() !== y || born.getUTCMonth() !== mo - 1 || born.getUTCDate() !== d) return false;
  // Date.UTC rolls 29 Feb of a non-leap year over to 1 March, which is the rule we want.
  return nowMs >= Date.UTC(y + 18, mo - 1, d);
}

/** Missing claims fail closed: no birthdate is not over 18, no country is not EU. */
export function derivePredicates(c: Claims, nowMs: number): Attribute[] {
  const over18 = c.birthdate !== null && isOver18(c.birthdate, nowMs);
  const eu = c.countries.some(isEuCountry);
  return [
    { key: "over18", value: over18 ? "true" : "false" },
    { key: "region", value: eu ? "EU" : "NON_EU" },
  ];
}
