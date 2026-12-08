// Client of the issuer service: start a verification session for the human and wait for the attestation.
import type { Address, Hex } from "viem";
import type { Disclosure } from "@vouch/core";

export type Attestation = { root: Hex; disclosures: Disclosure[]; leaves: Record<string, Hex>; attestTx: Hex };
type View = { state: "pending" } | ({ state: "verified" } & Attestation) | { state: "rejected" | "error"; cause: string };

type Deps = { fetch?: typeof fetch; sleep?: (ms: number) => Promise<void>; onLink?: (link: string) => void };

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(`issuer ${res.status}: ${body.error ?? "error"}`);
  return body;
}

export async function requestAttestation(issuerUrl: string, human: Address, deps: Deps = {}): Promise<Attestation> {
  const f = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const session = await json<{ id: string; link: string }>(
    await f(`${issuerUrl}/sessions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ human }),
    }),
  );
  deps.onLink?.(session.link);

  for (;;) {
    const view = await json<View>(await f(`${issuerUrl}/sessions/${session.id}`));
    if (view.state === "verified") {
      const { state: _, ...attestation } = view;
      return attestation;
    }
    if (view.state !== "pending") throw new Error(`attestation ${view.state}: ${view.cause}`);
    await sleep(2000);
  }
}
