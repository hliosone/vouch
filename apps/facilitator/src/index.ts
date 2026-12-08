// Adapted from x402-foundation/x402 examples/typescript/facilitator/basic (Apache-2.0).
// Changes: EVM exact only on Arc Testnet, Vouch checks in onBeforeVerify/onBeforeSettle, activity log, CORS,
// GET /activity and GET /health.
import { ARC } from "@vouch/core";
import { x402Facilitator } from "@x402/core/facilitator";
import {
  PaymentPayload,
  PaymentRequirements,
  SettleResponse,
  VerifyResponse,
} from "@x402/core/types";
import { toFacilitatorEvmSigner } from "@x402/evm";
import { ExactEvmScheme } from "@x402/evm/exact/facilitator";
import dotenv from "dotenv";
import express from "express";
import { fileURLToPath } from "node:url";
import { createWalletClient, defineChain, http, publicActions, type Address, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { activity, persist, record, shortError } from "./activity.js";
import { chainReads } from "./reads.js";
import { vouchCheck, vouchInput } from "./vouch.js";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });
persist(process.env.ACTIVITY_FILE || fileURLToPath(new URL("../../../.vouch/activity.json", import.meta.url)));

// Configuration
const PORT = process.env.PORT || "4020";
const RPC = process.env.ARC_RPC_URL || ARC.rpc;

// Validate required environment variables
if (!process.env.FACILITATOR_PK) {
  console.error("FACILITATOR_PK environment variable is required");
  process.exit(1);
}
if (!process.env.VOUCH_REGISTRY) {
  console.warn("VOUCH_REGISTRY is not set: Vouch payments will be refused, plain payments still work");
}

const arc = defineChain({
  id: ARC.chainId,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  blockExplorers: { default: { name: "Arc Explorer", url: ARC.explorer } },
});

// Initialize the EVM account from private key
const evmAccount = privateKeyToAccount(process.env.FACILITATOR_PK as `0x${string}`);
console.info(`EVM Facilitator account: ${evmAccount.address}`);

// Create a Viem client with both wallet and public capabilities
const viemClient = createWalletClient({
  account: evmAccount,
  chain: arc,
  transport: http(RPC),
}).extend(publicActions);

const evmSigner = toFacilitatorEvmSigner({
  getCode: (args: { address: `0x${string}` }) => viemClient.getCode(args),
  address: evmAccount.address,
  readContract: (args: {
    address: `0x${string}`;
    abi: readonly unknown[];
    functionName: string;
    args?: readonly unknown[];
  }) =>
    viemClient.readContract({
      ...args,
      args: args.args || [],
    }),
  verifyTypedData: (args: {
    address: `0x${string}`;
    domain: Record<string, unknown>;
    types: Record<string, unknown>;
    primaryType: string;
    message: Record<string, unknown>;
    signature: `0x${string}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }) => viemClient.verifyTypedData(args as any),
  writeContract: (args: {
    address: `0x${string}`;
    abi: readonly unknown[];
    functionName: string;
    args: readonly unknown[];
  }) =>
    viemClient.writeContract({
      ...args,
      args: args.args || [],
    }),
  sendTransaction: (args: { to: `0x${string}`; data: `0x${string}` }) =>
    viemClient.sendTransaction(args),
  waitForTransactionReceipt: (args: { hash: `0x${string}` }) =>
    viemClient.waitForTransactionReceipt(args),
});

// Vouch: reads go through the same client, the registry address comes from env.
const reads = chainReads(
  viemClient as unknown as PublicClient,
  process.env.VOUCH_REGISTRY as Address | undefined,
  // V1 and V2 factories both deploy AgentAccounts.
  [process.env.AGENT_FACTORY, process.env.AGENT_FACTORY_V2].filter(Boolean) as Address[],
);

type Ctx = { paymentPayload: PaymentPayload; requirements: PaymentRequirements };

async function vouchGate(ctx: Ctx) {
  let reason: string;
  let message: string;
  try {
    const input = vouchInput(ctx.paymentPayload, ctx.requirements);
    if (!input) return;
    const result = await vouchCheck(input, reads);
    if (result.ok) return;
    reason = `vouch:${result.reason}`;
    message = result.message;
  } catch (error) {
    reason = "vouch:UNKNOWN";
    // viem errors carry a one-line shortMessage; the full message is a multi-line report.
    message = (error as { shortMessage?: string }).shortMessage ?? String(error);
  }
  record(ctx, "refused", { reason });
  return { abort: true as const, reason, message };
}

const facilitator = new x402Facilitator()
  .onBeforeVerify(vouchGate)
  .onAfterVerify(async (context) => {
    if (!context.result.isValid) record(context, "refused", { reason: context.result.invalidReason });
  })
  .onVerifyFailure(async (context) => {
    record(context, "refused", { reason: shortError(context.error) });
  })
  .onBeforeSettle(vouchGate)
  .onAfterSettle(async (context) => {
    const { success, errorReason, transaction } = context.result;
    record(context, success ? "paid" : "refused", { reason: errorReason, tx: transaction || undefined });
  })
  .onSettleFailure(async (context) => {
    record(context, "refused", { reason: shortError(context.error) });
  });

// Register the EVM exact scheme on Arc Testnet only
facilitator.register(
  ARC.network,
  new ExactEvmScheme(evmSigner, {
    // AgentAccounts are deployed by AgentAccountFactory before paying, so no ERC-6492 deployment is needed.
    eip6492AllowedFactories: [],
  }),
);

// Initialize Express app
const app = express();
app.use(express.json());

// CORS for the web dashboard
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

/**
 * POST /verify
 * Verify a payment against requirements
 *
 * Note: Vouch checks and activity tracking are handled by lifecycle hooks
 */
app.post("/verify", async (req, res) => {
  const endpointT0 = performance.now();
  try {
    const { paymentPayload, paymentRequirements } = req.body as {
      paymentPayload: PaymentPayload;
      paymentRequirements: PaymentRequirements;
    };

    if (!paymentPayload || !paymentRequirements) {
      return res.status(400).json({
        error: "Missing paymentPayload or paymentRequirements",
      });
    }

    const payloadField: unknown = paymentPayload.payload;
    if (
      typeof payloadField !== "object" ||
      payloadField === null ||
      Array.isArray(payloadField)
    ) {
      return res.status(400).json({
        error: "paymentPayload.payload must be an object",
      });
    }

    const supportedKind = facilitator
      .getSupported()
      .kinds.some(
        (kind) =>
          kind.x402Version === paymentPayload.x402Version &&
          kind.scheme === paymentRequirements.scheme &&
          kind.network === paymentRequirements.network,
      );
    if (!supportedKind) {
      return res.json({
        isValid: false,
        invalidReason: "unsupported_scheme",
      });
    }

    if (
      paymentRequirements.scheme === "exact" &&
      paymentRequirements.network.startsWith("eip155:") &&
      !("authorization" in payloadField) &&
      !("permit2Authorization" in payloadField)
    ) {
      return res.status(400).json({
        error:
          "paymentPayload.payload must include authorization or permit2Authorization",
      });
    }

    const response: VerifyResponse = await facilitator.verify(
      paymentPayload,
      paymentRequirements,
    );

    res.json(response);
  } catch (error) {
    console.error("Verify error:", error);
    res.status(500).json({
      error: shortError(error),
    });
  } finally {
    console.log(
      `/verify completed in ${((performance.now() - endpointT0) / 1000).toFixed(3)}s`,
    );
  }
});

/**
 * POST /settle
 * Settle a payment on-chain
 *
 * Note: onBeforeSettle reruns the Vouch checks, since state can change between verify and settle
 */
app.post("/settle", async (req, res) => {
  const endpointT0 = performance.now();
  try {
    const { paymentPayload, paymentRequirements } = req.body as {
      paymentPayload: PaymentPayload;
      paymentRequirements: PaymentRequirements;
    };

    if (!paymentPayload || !paymentRequirements) {
      return res.status(400).json({
        error: "Missing paymentPayload or paymentRequirements",
      });
    }

    const payloadField: unknown = paymentPayload.payload;
    if (
      typeof payloadField !== "object" ||
      payloadField === null ||
      Array.isArray(payloadField)
    ) {
      return res.status(400).json({
        error: "paymentPayload.payload must be an object",
      });
    }

    const supportedKind = facilitator
      .getSupported()
      .kinds.some(
        (kind) =>
          kind.x402Version === paymentPayload.x402Version &&
          kind.scheme === paymentRequirements.scheme &&
          kind.network === paymentRequirements.network,
      );
    if (!supportedKind) {
      return res.json({
        success: false,
        errorReason: "unsupported_scheme",
        transaction: "",
        network: paymentRequirements.network || "unknown",
      });
    }

    if (
      paymentRequirements.scheme === "exact" &&
      paymentRequirements.network.startsWith("eip155:") &&
      !("authorization" in payloadField) &&
      !("permit2Authorization" in payloadField)
    ) {
      return res.status(400).json({
        error:
          "paymentPayload.payload must include authorization or permit2Authorization",
      });
    }

    const response: SettleResponse = await facilitator.settle(
      paymentPayload,
      paymentRequirements,
    );

    res.json(response);
  } catch (error) {
    console.error("Settle error:", error);

    res.status(500).json({
      error: shortError(error),
    });
  } finally {
    console.log(
      `/settle completed in ${((performance.now() - endpointT0) / 1000).toFixed(3)}s`,
    );
  }
});

/**
 * GET /supported
 * Get supported payment kinds and extensions
 */
app.get("/supported", async (req, res) => {
  try {
    const response = facilitator.getSupported();
    res.json(response);
  } catch (error) {
    console.error("Supported error:", error);
    res.status(500).json({
      error: shortError(error),
    });
  }
});

/**
 * GET /activity
 * Recent payments, newest first
 */
app.get("/activity", (req, res) => {
  res.json(activity());
});

/**
 * GET /health
 */
app.get("/health", (req, res) => {
  res.json({ ok: true, network: ARC.network, signer: evmAccount.address });
});

// Start the server
app.listen(parseInt(PORT), () => {
  console.log(`Facilitator listening on http://localhost:${PORT}`);
});
