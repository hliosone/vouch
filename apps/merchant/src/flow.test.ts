// The real agent client (signer, vouch extension, @x402/fetch) against this merchant and a fake facilitator.
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { wrapFetchWithPayment, x402Client, x402HTTPClient } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import type { FacilitatorClient } from "@x402/core/server";
import type { PaymentPayload, PaymentRequirements, VerifyResponse } from "@x402/core/types";
import { ARC, buildAttributeTree, type AgentBundle, type VouchPayload } from "@vouch/core";
import { agentSigner } from "../../agent/src/signer.js";
import { vouchExtension } from "../../agent/src/extension.js";
import { outcomeLines } from "../../agent/src/outcome.js";
import { createApp } from "./app.js";

const PAY_TO = "0x1111111111111111111111111111111111111111";
const ACCOUNT = "0x2222222222222222222222222222222222222222";
const TX = `0x${"ab".repeat(32)}`;
const agent = privateKeyToAccount(generatePrivateKey());
const tree = buildAttributeTree("0x5555555555555555555555555555555555555555", [
  { key: "over18", value: "true" },
  { key: "region", value: "EU" },
]);
const bundle: AgentBundle = { account: ACCOUNT, agentId: "9", signer: agent.address, disclosures: tree.disclosures };

let verdict: VerifyResponse = { isValid: true };
const seen: { payload: PaymentPayload; requirements: PaymentRequirements }[] = [];
const facilitator: FacilitatorClient = {
  getSupported: async () => ({ kinds: [{ x402Version: 2, scheme: "exact", network: ARC.network }], extensions: [], signers: {} }),
  verify: async (payload, requirements) => {
    seen.push({ payload, requirements });
    return verdict;
  },
  settle: async () => ({ success: true, transaction: TX, network: ARC.network, payer: ACCOUNT }),
};

let base = "";
let close = () => {};
beforeAll(async () => {
  const server = createApp(facilitator, PAY_TO).listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
afterAll(() => close());

async function pay(path: string) {
  const client = new x402Client()
    .register(ARC.network, new ExactEvmScheme(agentSigner(ACCOUNT, agent)))
    .registerExtension(vouchExtension(bundle))
    .setSpendControls(false);
  const res = await wrapFetchWithPayment(fetch, client)(base + path);
  return new x402HTTPClient(client).processResponse(res);
}

describe("agent pays the merchant", () => {
  it("sends from = account, the agentId and only the region disclosure, and gets the content", async () => {
    verdict = { isValid: true, payer: ACCOUNT };
    seen.length = 0;
    const result = await pay("/api/brief");
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ demo: true });
    expect(outcomeLines(result)).toContain(`tx: ${ARC.explorer}/tx/${TX}`);

    const { payload, requirements } = seen[0];
    expect((payload.payload as { authorization: { from: string } }).authorization.from).toBe(ACCOUNT);
    const vouch = payload.extensions?.vouch as VouchPayload;
    expect(vouch.agentId).toBe("9");
    expect(vouch.disclosures.map((d) => d.key)).toEqual(["region"]);
    expect(requirements.extra?.vouch).toEqual({ requiredAttributes: { region: "EU" } });
  });

  it("shows the vouch reason when the facilitator refuses", async () => {
    verdict = { isValid: false, invalidReason: "vouch:OVER_PER_TX_CAP" };
    const result = await pay("/api/report");
    expect(result.status).toBe(402);
    expect(outcomeLines(result)).toContain("vouch reason: OVER_PER_TX_CAP");
  });
});
