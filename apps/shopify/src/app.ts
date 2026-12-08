import { VOUCH_EXT } from "@vouch/core";
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from "@x402/core/http";
import type { x402ResourceServer } from "@x402/core/server";
import {
  SettleError,
  VerifyError,
  type PaymentPayload,
  type PaymentRequired,
  type PaymentRequirements,
  type ResourceInfo,
  type SettleResponse,
} from "@x402/core/types";
import express, { type NextFunction, type Request, type Response } from "express";
import { placeOrder } from "./order.js";
import { buildAccepts } from "./payment.js";
import { getVariant, listVariants, type Shopify } from "./shopify.js";

export type Deps = { shopify: Shopify; x402: x402ResourceServer; payTo: string; dryRun: boolean };

export function createApp({ shopify, x402, payTo, dryRun }: Deps) {
  const app = express();

  app.use((req, res, next) => {
    res.set({
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "content-type, payment-signature",
      "Access-Control-Expose-Headers": "payment-required, payment-response",
    });
    if (req.method === "OPTIONS") return void res.sendStatus(204);
    next();
  });

  // The facilitator may start after us, so fetch its supported kinds on first use and retry on failure.
  let ready: Promise<void> | undefined;
  const init = () => (ready ??= x402.initialize().catch((e) => ((ready = undefined), Promise.reject(e))));

  app.get("/health", (_req, res) => void res.json({ ok: true, dryRun }));

  app.get("/products", async (_req, res) => void res.json(await listVariants(shopify)));

  app.get("/x402/buy", async (req, res) => {
    const id = String(req.query.variant ?? "");
    if (!/^\d+$/.test(id)) return void res.status(400).json({ error: "query param variant=<id> is required" });

    await init();
    const variant = await getVariant(shopify, id);
    const accepts = await buildAccepts(x402, variant, payTo);
    const resource: ResourceInfo = { url: `${req.protocol}://${req.get("host")}${req.originalUrl}`, description: variant.title };
    const reject = async (error: string) => {
      const required = await x402.createPaymentRequiredResponse(accepts, resource, error, { [VOUCH_EXT]: accepts[0].extra[VOUCH_EXT] });
      send402(res, required);
    };

    const header = req.get("PAYMENT-SIGNATURE");
    if (!header) return reject("payment required");

    const payload = decodeHeader(header);
    if (!payload) return reject("malformed PAYMENT-SIGNATURE header");
    const accepted = x402.findMatchingRequirements(accepts, payload);
    if (!accepted) return reject("payment does not match the requirements");

    const result = await verifyAndSettle(x402, payload, accepted);
    if ("error" in result) return reject(result.error);

    const { settled } = result;
    res.set("PAYMENT-RESPONSE", encodePaymentResponseHeader(settled));
    try {
      const placed = await placeOrder(shopify, id, settled.transaction, dryRun);
      res.json({ ...placed, transaction: settled.transaction });
    } catch (e) {
      // Payment is final on-chain; report the write-back problem without hiding the transaction.
      console.error("[shopify] order write-back failed:", e);
      res.status(500).json({ order: null, shopifyOrderId: null, transaction: settled.transaction, error: String(e) });
    }
  });

  // Shopify or facilitator unreachable or rejecting a call.
  app.use((e: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("[shopify]", e.message);
    res.status(502).json({ error: e.message });
  });

  return app;
}

async function verifyAndSettle(
  x402: x402ResourceServer,
  payload: PaymentPayload,
  accepted: PaymentRequirements,
): Promise<{ settled: SettleResponse } | { error: string }> {
  try {
    const verified = await x402.verifyPayment(payload, accepted);
    if (!verified.isValid) return { error: verified.invalidReason ?? "invalid payment" };
    const settled = await x402.settlePayment(payload, accepted);
    if (!settled.success) return { error: settled.errorReason ?? "settlement failed" };
    return { settled };
  } catch (e) {
    if (e instanceof VerifyError) return { error: e.invalidReason ?? e.message };
    if (e instanceof SettleError) return { error: e.errorReason ?? e.message };
    throw e;
  }
}

function decodeHeader(header: string): PaymentPayload | undefined {
  try {
    return decodePaymentSignatureHeader(header);
  } catch {
    return undefined;
  }
}

function send402(res: Response, required: PaymentRequired) {
  res.status(402).set("PAYMENT-REQUIRED", encodePaymentRequiredHeader(required)).json(required);
}
