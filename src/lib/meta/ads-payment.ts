import "server-only";
import { adsLeadsGraph, type AdsLeadsContext } from "./ads-leads-context";

// A funding reference proves neither that it is a card nor that a charge will succeed.
// Never return the reference, any payment details or a provider exception to callers.
export async function checkAdsPayment(ctx: AdsLeadsContext) {
  const unknown = { state: "unknown", message: "Não foi possível confirmar a cobrança. Confira a forma de pagamento na Meta." } as const;
  try {
    const info = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,account_status,is_prepay_account,funding_source" }, false);
    if (info.id !== ctx.adAccountId || !ctx.adAccountId) return unknown;
    if (Number(info.account_status) !== 1) {
      if (!Number(info.account_status)) return unknown;
      return { state: "restricted", message: "A conta de anúncios não está ativa. Verifique as restrições na Meta." } as const;
    }
    if (info.is_prepay_account === true)
      return { state: "prepaid", message: "Conta pré-paga. Confira o saldo e faça a ativação na Meta." } as const;
    if (typeof info.funding_source === "string" && /^[1-9]\d*$/.test(info.funding_source.trim()))
      return { state: "on_file", message: "Forma de pagamento identificada. A Meta valida a cobrança." } as const;
    return unknown;
  } catch {
    return unknown;
  }
}
