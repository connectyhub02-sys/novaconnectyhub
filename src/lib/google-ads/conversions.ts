import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadGoogleAdsSettings } from "./automation";
import { auditGoogleAds, loadGoogleAds, type GoogleAdsContext } from "./client";
import { validId } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), scope = "https://www.googleapis.com/auth/datamanager";
export const conversionKinds = {
  lead: { label: "Contato pelo site", hint: "Conta quando a pessoa pede contato na sua página. Usa a tag do Google.", create: { type: "WEBPAGE", category: "SUBMIT_LEAD_FORM", countingType: "ONE_PER_CLICK" } },
  sale: { label: "Venda da loja", hint: "Recebe do painel o valor das vendas pagas que vieram do Google.", create: { type: "UPLOAD_CLICKS", category: "PURCHASE", countingType: "MANY_PER_CLICK" } },
} as const;
export type ConversionKind = keyof typeof conversionKinds;
const categories: Record<string, string> = { PURCHASE: "Compra", SUBMIT_LEAD_FORM: "Contato", PHONE_CALL_LEAD: "Ligação", SIGNUP: "Cadastro", BEGIN_CHECKOUT: "Pedido iniciado", ADD_TO_CART: "Carrinho", PAGE_VIEW: "Visita", CONTACT: "Contato", REQUEST_QUOTE: "Orçamento", BOOK_APPOINTMENT: "Agendamento", IMPORTED_LEAD: "Lead", QUALIFIED_LEAD: "Lead qualificado", CONVERTED_LEAD: "Lead que comprou", GET_DIRECTIONS: "Rota no mapa", DEFAULT: "Outra", DOWNLOAD: "Download", ENGAGEMENT: "Interação", STORE_VISIT: "Visita à loja" };
const origins: Record<string, string> = { WEBPAGE: "Tag no site", AD_CALL: "Telefone do anúncio", UPLOAD_CLICKS: "Enviada pelo painel", LEAD_FORM_SUBMIT: "Formulário do Google", GOOGLE_ANALYTICS_4_PURCHASE: "Google Analytics", GOOGLE_ANALYTICS_4_CUSTOM: "Google Analytics", WEBSITE_CALL: "Telefone do site", CLICK_TO_CALL: "Clique para ligar", GOOGLE_HOSTED: "Google" };
export type Conversion = { id: string; resource: string; name: string; category: string; origin: string; type: string; primary: boolean; enabled: boolean; ours: boolean; count: number; value: number };
export async function listConversions(ctx: GoogleAdsContext): Promise<Conversion[]> {
  const [rows, numbers] = await Promise.all([
    ctx.search("SELECT conversion_action.id, conversion_action.resource_name, conversion_action.name, conversion_action.status, conversion_action.category, conversion_action.type, conversion_action.primary_for_goal, conversion_action.owner_customer FROM conversion_action WHERE conversion_action.status != 'REMOVED' LIMIT 200"),
    ctx.search("SELECT segments.conversion_action, metrics.all_conversions, metrics.all_conversions_value FROM customer WHERE segments.date DURING LAST_30_DAYS").catch(() => []),
  ]);
  const by = new Map(numbers.map(r => [s(r.segments?.conversionAction), r.metrics]));
  return rows.map(r => { const c = r.conversionAction, m = by.get(s(c.resourceName)); return { id: s(c.id), resource: s(c.resourceName), name: s(c.name), type: s(c.type), category: categories[s(c.category)] ?? "Outra", origin: origins[s(c.type)] ?? "Google", primary: c.primaryForGoal === true, enabled: c.status === "ENABLED", ours: s(c.ownerCustomer) === `customers/${ctx.customerId}`, count: Number(m?.allConversions) || 0, value: Number(m?.allConversionsValue) || 0 }; });
}
export async function createConversion(ctx: GoogleAdsContext, actorId: string, kind: ConversionKind, primary: boolean) {
  const k = conversionKinds[kind]; if (!k) throw Error("Tipo de conversão inválido.");
  const name = `ConnectyHub · ${k.label}`;
  if ((await listConversions(ctx)).some(c => c.name === name)) throw Error("Esta conversão já existe na conta.");
  const [resource] = await ctx.mutate([{ conversionActionOperation: { create: { name, status: "ENABLED", primaryForGoal: primary, valueSettings: { defaultValue: 0, defaultCurrencyCode: "BRL", alwaysUseDefaultValue: false }, ...k.create } } }]);
  if (kind === "sale") { const r = await ctx.client.from("google_ads_settings").upsert({ organization_id: ctx.organizationId, sales_conversion_action: resource, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "organization_id" }); if (r.error) throw Error("A conversão foi criada, mas não ficou ligada às vendas. Atualize a tela."); }
  await auditGoogleAds(ctx, actorId, "conversion", { name, kind, resource }); return { ok: true };
}
/** "Primary" conversions are the ones Google pursues when a campaign optimizes for conversions. */
export async function setPrimary(ctx: GoogleAdsContext, actorId: string, id: string, primary: boolean) {
  await ctx.mutate([{ conversionActionOperation: { updateMask: "primaryForGoal", update: { resourceName: ctx.path(`conversionActions/${validId(id)}`), primaryForGoal: primary } } }]);
  await auditGoogleAds(ctx, actorId, "conversion", { ids: [id], primary }); return { ok: true };
}

/* ---------- Sales back to Google ---------- */
export const salesAvailable = (scopes: string[]) => process.env.GOOGLE_DATA_MANAGER_ENABLED === "true" && scopes.includes(scope);
/** Google click id kept with the checkout; only called for visitors who allowed Google measurement. */
export async function saveCheckoutClick(client: SupabaseClient, input: { organizationId: string; sessionId: string; kind: "gclid" | "gbraid" | "wbraid"; clickId: string }) {
  const session = await client.from("sales_catalog_payment_sessions").select("id").eq("organization_id", input.organizationId).eq("id", input.sessionId).maybeSingle(); if (!session.data) throw Error("Pedido não encontrado.");
  const r = await client.from("google_ads_sales").upsert({ organization_id: input.organizationId, session_id: input.sessionId, click_kind: input.kind, click_id: input.clickId }, { onConflict: "organization_id,session_id", ignoreDuplicates: true }); if (r.error) throw Error("Não foi possível registrar.");
}
export function saleEvent(row: { click_kind: string; click_id: string; order_id: string; value: number; currency: string; paid_at: string }) {
  return { adIdentifiers: { [row.click_kind]: row.click_id }, transactionId: row.order_id, conversionValue: Number(row.value), currency: row.currency || "BRL", eventTimestamp: new Date(row.paid_at).toISOString(), eventSource: "WEB" };
}
/** Finds paid orders that started from a Google click. Then, where the company turned it on, tells Google the value. */
export async function runGoogleSales(client: SupabaseClient) {
  const waiting = await client.from("google_ads_sales").select("id,organization_id,session_id").eq("status", "waiting").gte("created_at", new Date(Date.now() - 60 * 86400000).toISOString()).order("next_attempt_at").limit(200); if (waiting.error) throw Error("Falha ao abrir as vendas.");
  let ready = 0, sent = 0, failed = 0;
  for (const w of waiting.data ?? []) {
    const pay = await client.from("sales_catalog_payment_sessions").select("order_id,status,currency,paid_at").eq("organization_id", w.organization_id).eq("id", w.session_id).maybeSingle();
    const order = pay.data?.status === "approved" && pay.data.order_id ? await client.from("sales_catalog_orders").select("id,total,payment_status").eq("organization_id", w.organization_id).eq("id", pay.data.order_id).maybeSingle() : null;
    if (!order?.data || !(Number(order.data.total) > 0)) { await client.from("google_ads_sales").update({ next_attempt_at: new Date().toISOString() }).eq("id", w.id); continue; }
    await client.from("google_ads_sales").update({ status: "ready", order_id: order.data.id, value: Number(order.data.total), currency: pay.data!.currency || "BRL", paid_at: pay.data!.paid_at ?? new Date().toISOString() }).eq("id", w.id).eq("status", "waiting"); ready++;
  }
  if (process.env.GOOGLE_DATA_MANAGER_ENABLED !== "true") return { ready, sent, failed };
  const jobs = await client.from("google_ads_sales").select("*").in("status", ["ready", "failed"]).lt("attempts", 6).lte("next_attempt_at", new Date().toISOString()).order("created_at").limit(100), contexts = new Map<string, Promise<{ ctx: GoogleAdsContext; action: string } | null>>();
  for (const job of jobs.data ?? []) {
    const org = String(job.organization_id);
    if (!contexts.has(org)) contexts.set(org, (async () => { const set = await loadGoogleAdsSettings(client, org); if (!set.sales || !set.salesAction) return null; const ctx = await loadGoogleAds(client, org); return salesAvailable(ctx.scopes) && set.salesAction.startsWith(`customers/${ctx.customerId}/`) ? { ctx, action: set.salesAction.split("/").pop()! } : null; })().catch(() => null));
    const to = await contexts.get(org)!; if (!to) continue;
    const claim = await client.from("google_ads_sales").update({ status: "sending", attempts: job.attempts + 1 }).eq("id", job.id).eq("attempts", job.attempts).select("id").maybeSingle(); if (!claim.data) continue;
    try {
      const account = { accountType: "GOOGLE_ADS", accountId: to.ctx.customerId };
      const r = await fetch("https://datamanager.googleapis.com/v1/events:ingest", { method: "POST", redirect: "error", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${to.ctx.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ destinations: [{ operatingAccount: account, ...(to.ctx.loginCustomerId ? { loginAccount: { accountType: "GOOGLE_ADS", accountId: to.ctx.loginCustomerId } } : {}), productDestinationId: to.action }], consent: { adUserData: "CONSENT_GRANTED", adPersonalization: "CONSENT_DENIED" }, events: [saleEvent(job)] }) });
      const data = await r.json().catch(() => ({})) as { requestId?: string }; if (!r.ok) throw Error(`O Google recusou a venda (HTTP ${r.status}).`);
      await client.from("google_ads_sales").update({ status: "sent", sent_at: new Date().toISOString(), request_id: data.requestId ?? null, error_message: null }).eq("id", job.id); sent++;
    } catch (e) { failed++; await client.from("google_ads_sales").update({ status: "failed", error_message: (e instanceof Error ? e.message : "Falha no envio.").slice(0, 300), next_attempt_at: new Date(Date.now() + 2 ** job.attempts * 600000).toISOString() }).eq("id", job.id); }
  }
  return { ready, sent, failed };
}
/** Paid orders that came from Google ads, whatever was already sent to Google. */
export async function salesSummary(client: SupabaseClient, organizationId: string) {
  const r = await client.from("google_ads_sales").select("status,value").eq("organization_id", organizationId).gte("created_at", new Date(Date.now() - 90 * 86400000).toISOString()).limit(2000), rows = r.data ?? [], paid = rows.filter(x => x.value !== null);
  return { checkouts: rows.length, paid: paid.length, value: paid.reduce((n, x) => n + Number(x.value), 0), sent: rows.filter(x => x.status === "sent").length };
}
