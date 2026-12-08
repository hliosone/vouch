import express from "express";
import { paymentMiddleware, x402ResourceServer } from "@x402/express";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import type { FacilitatorClient, RoutesConfig } from "@x402/core/server";
import { ARC, type VouchRequirement } from "@vouch/core";

const EU: VouchRequirement = { requiredAttributes: { region: "EU" } };

// accepts[].extra.vouch is what the facilitator enforces; extensions.vouch mirrors it for discovery.
function paidRoute(usdc: number, description: string, vouch: VouchRequirement, payTo: string) {
  return {
    accepts: {
      scheme: "exact",
      network: ARC.network,
      payTo,
      price: {
        asset: ARC.usdc,
        amount: String(usdc * 1_000_000),
        extra: { name: "USDC", version: "2" },
      },
      extra: { vouch },
    },
    description,
    mimeType: "application/json",
    extensions: { vouch },
  } as const;
}

export function routes(payTo: string): RoutesConfig {
  return {
    "GET /api/brief": paidRoute(5, "Demo market brief", EU, payTo),
    "GET /api/report": paidRoute(20, "Demo full report", EU, payTo),
  };
}

export function createApp(facilitator: FacilitatorClient, payTo: string) {
  const server = new x402ResourceServer(facilitator).register(ARC.network, new ExactEvmScheme());
  const app = express();

  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*");
    res.setHeader("Access-Control-Expose-Headers", "PAYMENT-REQUIRED, PAYMENT-RESPONSE");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  app.get("/health", (_req, res) => res.json({ ok: true }));
  app.use(paymentMiddleware(routes(payTo), server));

  app.get("/api/brief", (_req, res) => {
    res.json({ demo: true, title: "EU market brief", body: "Demo content: rates steady, USDC volume up." });
  });
  app.get("/api/report", (_req, res) => {
    res.json({ demo: true, title: "EU full report", body: "Demo content: the long version of the brief." });
  });

  return app;
}
