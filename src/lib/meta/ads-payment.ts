import "server-only";
import { adsLeadsGraph, metaRecord, type AdsLeadsContext } from "./ads-leads-context";

/**
 * Billing page of exactly this ad account (and its business), so the owner never lands on another account that the
 * browser remembered. There Meta shows the payment method and the account currency.
 */
export function adsBillingUrl(adAccountId: string, businessId?: string | null) {
  const asset = adAccountId.replace(/^act_/, "");
  const params = new URLSearchParams({ asset_id: asset, ...(businessId && /^\d+$/.test(businessId) ? { business_id: businessId } : {}) });
  return `https://business.facebook.com/billing_hub/payment_settings/?${params}`;
}

// A funding reference proves neither that it is a card nor that a charge will succeed.
// Never return the reference, any payment details or a provider exception to callers.
export async function checkAdsPayment(ctx: AdsLeadsContext) {
  const url = adsBillingUrl(ctx.adAccountId ?? "");
  const unknown = { state: "unknown", label: "Conferir pagamento", message: "Não foi possível confirmar a cobrança. Confira a forma de pagamento desta conta na Meta.", url, currency: null as string | null } as const;
  try {
    const info = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,account_status,currency,is_prepay_account,funding_source" }, false);
    if (info.id !== ctx.adAccountId || !ctx.adAccountId) return unknown;
    // Business that owns the account: opens the billing page already in the right business. Optional.
    const business = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "business" }, false).then(r => String(metaRecord(r.business).id ?? "")).catch(() => "");
    const link = adsBillingUrl(ctx.adAccountId, business);
    const currency = typeof info.currency === "string" ? info.currency : null;
    const base = { url: link, currency };
    if (Number(info.account_status) !== 1) {
      if (!Number(info.account_status)) return { ...unknown, ...base };
      return { state: "restricted", label: "Conta de anúncios bloqueada", message: "A conta de anúncios não está ativa na Meta. Abra a conta e veja o que a Meta pede para liberar.", ...base } as const;
    }
    // Creation from the panel needs an account billed in reais; say it plainly instead of a generic payment warning.
    const notBrl = currency && currency !== "BRL";
    const currencyNote = notBrl ? ` Esta conta cobra em ${currency === "USD" ? "dólar (USD)" : currency}; para criar campanhas pelo painel ela precisa ser em reais (BRL). Na página de pagamento da conta, em Moeda, a Meta permite trocar para Real (ela cria uma conta nova em reais com as mesmas configurações).` : "";
    if (info.is_prepay_account === true)
      return { state: "prepaid", label: notBrl ? `Conta em ${currency}: mude para reais` : "Conta pré-paga: confira o saldo", message: "Conta pré-paga. Confira o saldo na Meta." + currencyNote, ...base } as const;
    if (typeof info.funding_source === "string" && /^[1-9]\d*$/.test(info.funding_source.trim()))
      return { state: "on_file", label: notBrl ? `Conta em ${currency}: mude para reais` : "Pagamento ok", message: "Forma de pagamento identificada. A Meta valida a cobrança." + currencyNote, ...base } as const;
    // Only a missing field means "no payment method"; any other unreadable value stays unknown.
    if (info.funding_source !== undefined && info.funding_source !== null) return { ...unknown, ...base, message: unknown.message + currencyNote };
    return { state: "missing", label: notBrl ? `Conta em ${currency} e sem cartão` : "Falta cartão ou forma de pagamento",
      message: "A conta de anúncios ainda não tem cartão ou outra forma de pagamento. Abra a conta na Meta e adicione." + currencyNote, ...base } as const;
  } catch {
    return unknown;
  }
}

/** Payment activity (charges and invoices) of exactly this ad account, on Meta's billing hub. */
export function adsActivityUrl(adAccountId: string, businessId?: string | null) {
  return adsBillingUrl(adAccountId, businessId).replace("/payment_settings/", "/payment_activity/");
}
const cents = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n / 100 : null; };
const fundingTypes: Record<string, string> = { "1": "Cartão de crédito ou débito", "2": "Saldo pré-pago (Facebook)", "4": "Cupom ou crédito de anúncio", "8": "Débito direto", "12": "Pix ou boleto (pré-pago)", "20": "Fatura mensal (linha de crédito)" };

/**
 * Money side of the ad account in one place: spent so far, spending limit, amount due, this month's spend and the
 * payment type (never the card number or any payment details). Charges, invoices and receipts stay on Meta's
 * billing hub, which has no documented API edge; the summary links straight to it.
 */
export async function readAdsPaymentSummary(ctx: AdsLeadsContext) {
  const status = await checkAdsPayment(ctx);
  const info = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,name,currency,account_status,amount_spent,spend_cap,balance,is_prepay_account,funding_source_details,business" }, false).catch(() => ({} as Record<string, unknown>));
  const fallback = info.funding_source_details ? null : await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,name,currency,account_status,amount_spent,spend_cap,balance,is_prepay_account" }, false).catch(() => null);
  const a = fallback ?? info;
  const month = await adsLeadsGraph(ctx, `${ctx.adAccountId}/insights`, { date_preset: "this_month", fields: "spend" }, false).catch(() => ({}));
  const monthRow = metaRecord(Array.isArray(metaRecord(month).data) ? (metaRecord(month).data as unknown[])[0] : null);
  const business = String(metaRecord(info.business).id ?? "");
  const type = String(metaRecord(info.funding_source_details).type ?? "");
  const spendCap = cents(a.spend_cap), spent = cents(a.amount_spent);
  return {
    accountName: typeof a.name === "string" ? a.name : ctx.adAccountId,
    currency: typeof a.currency === "string" ? a.currency : "BRL",
    status,
    amountSpent: spent,
    spendCap: spendCap && spendCap > 0 ? spendCap : null,
    capLeft: spendCap && spendCap > 0 && spent !== null ? Math.max(0, spendCap - spent) : null,
    balance: cents(a.balance),
    monthSpend: monthRow.spend !== undefined ? Number(monthRow.spend) || 0 : null,
    prepaid: a.is_prepay_account === true,
    paymentType: fundingTypes[type] ?? (type ? "Outra forma de pagamento" : null),
    settingsUrl: adsBillingUrl(ctx.adAccountId, business),
    activityUrl: adsActivityUrl(ctx.adAccountId, business),
  };
}
