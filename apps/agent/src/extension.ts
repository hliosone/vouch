import type { ClientExtension } from "@x402/core/client";
import { VOUCH_EXT, type AgentBundle, type VouchPayload, type VouchRequirement } from "@vouch/core";

/**
 * Adds { agentId, disclosures } to PaymentPayload.extensions.vouch. Only the attributes the accepted requirement
 * asks for are disclosed, so a merchant that needs region never learns over18.
 */
export function vouchExtension(bundle: AgentBundle): ClientExtension {
  return {
    key: VOUCH_EXT,
    async enrichPaymentPayload(payload, paymentRequired) {
      const requirement = (payload.accepted?.extra?.[VOUCH_EXT] ?? paymentRequired.extensions?.[VOUCH_EXT]) as
        | VouchRequirement
        | undefined;
      const keys = Object.keys(requirement?.requiredAttributes ?? {});
      const vouch: VouchPayload = {
        agentId: bundle.agentId,
        disclosures: bundle.disclosures.filter((d) => keys.includes(d.key)),
      };
      return { ...payload, extensions: { ...payload.extensions, [VOUCH_EXT]: vouch } };
    },
  };
}
