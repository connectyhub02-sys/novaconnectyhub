import "server-only";

import { GatewayHttpError } from "./gateway";
import type { MetaGuardContext } from "./meta-guard";
import { metaApiActor, panelCall } from "./meta-actor";
import { parseAdsStatus, parseDailyBudget, parsePixelEvent } from "./meta-api-policy";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, requireMetaScopes } from "@/lib/meta/ads-leads-context";
import { importRecentLeadAds, listLeadForms, setLeadForm } from "@/lib/meta/lead-ads";
import { pixelConfiguration, queueConversion } from "@/lib/meta/pixel-conversions";
import { getMetaAdsAnalytics } from "@/lib/meta/ads-analytics";
import { assertBillableAccess } from "@/lib/billing/trial";
import { officialPhone } from "@/lib/meta/whatsapp-policy";

/** Lead Ads, website conversions, ad-click attribution (phase 4) and ads (phase 5). */

const org = (context: MetaGuardContext) => context.auth.apiClient.organization_id;
const graphId = (value: string, label: string) => {
  if (!/^\d{5,30}$/.test(value)) throw new GatewayHttpError(404, `${label}_not_found`, "Identificador não encontrado.");
  return value;
};
async function adsContext(context: MetaGuardContext) {
  await panelCall(() => assertBillableAccess({ client: context.auth.client, organizationId: org(context) }));
  return panelCall(() => loadAdsLeadsContext(context.auth.client, org(context)));
}

// Lead Ads --------------------------------------------------------------------------------------
export async function leadForms(context: MetaGuardContext) {
  const ctx = await adsContext(context);
  const [forms, saved] = await Promise.all([
    panelCall(() => listLeadForms(ctx)),
    context.auth.client.from("meta_lead_forms").select("form_id,enabled").eq("organization_id", org(context)).eq("page_id", ctx.pageId),
  ]);
  if (saved.error) throw new GatewayHttpError(503, "forms_unavailable", "Não foi possível consultar os formulários.");
  const enabled = new Map((saved.data ?? []).map((row) => [row.form_id, row.enabled]));
  return { page_id: ctx.pageId, data: forms.map((form) => ({ ...form, importing: enabled.get(form.id) === true })) };
}

export async function changeLeadForm(context: MetaGuardContext, formId: string, action: string, body: Record<string, unknown>) {
  graphId(formId, "form");
  await metaApiActor(context.auth);
  const ctx = await adsContext(context);
  if (action === "import") return panelCall(() => importRecentLeadAds(ctx, formId));
  if (action !== "enable") throw new GatewayHttpError(404, "action_not_found", "Use enable ou import.");
  if (typeof body.enabled !== "boolean") throw new GatewayHttpError(400, "invalid_request", "enabled: true ou false.");
  return panelCall(() => setLeadForm(ctx, formId, body.enabled as boolean));
}

/** Imported leads with the answers of the form and the ad that generated them. */
export async function listLeads(context: MetaGuardContext, params: URLSearchParams) {
  const before = params.get("before");
  if (before && Number.isNaN(Date.parse(before))) throw new GatewayHttpError(400, "invalid_request", "before: data ISO 8601.");
  let query = context.auth.client.from("meta_lead_deliveries").select("id,leadgen_id,form_id,page_id,lead_id,status,error_message,created_at,processed_at")
    .eq("organization_id", org(context));
  const form = params.get("form_id");
  if (form) query = query.eq("form_id", graphId(form, "form"));
  if (before) query = query.lt("created_at", before);
  const deliveries = await query.order("created_at", { ascending: false }).limit(50);
  if (deliveries.error) throw new GatewayHttpError(503, "leads_unavailable", "Não foi possível consultar os leads.");
  const ids = (deliveries.data ?? []).map((row) => row.lead_id).filter((id): id is string => Boolean(id));
  const leads = ids.length ? await context.auth.client.from("leads").select("id,display_name,created_at,metadata").eq("organization_id", org(context)).in("id", ids) : { data: [], error: null };
  if (leads.error) throw new GatewayHttpError(503, "leads_unavailable", "Não foi possível consultar os leads.");
  const byId = new Map((leads.data ?? []).map((lead) => [lead.id, lead]));
  const rows = deliveries.data ?? [];
  return {
    data: rows.map((row) => {
      const lead = row.lead_id ? byId.get(row.lead_id) : null;
      const m = metaRecord(lead?.metadata);
      return {
        ...row,
        lead: lead ? { id: lead.id, name: lead.display_name, email: m.email ?? null, phone: m.phone ?? null, ad_id: m.meta_ad_id ?? null, submitted_at: m.submitted_at ?? null, fields: m.field_data ?? {} } : null,
      };
    }),
    next_before: rows.length === 50 ? rows[rows.length - 1].created_at : null,
  };
}

// Website Conversions API -------------------------------------------------------------------------
export async function pixelStatus(context: MetaGuardContext) {
  const [config, events] = await Promise.all([
    panelCall(() => pixelConfiguration(context.auth.client, org(context))),
    context.auth.client.from("meta_conversion_events").select("id,event_name,event_id,status,attempts,error_message,created_at").eq("organization_id", org(context)).order("created_at", { ascending: false }).limit(20),
  ]);
  if (events.error) throw new GatewayHttpError(503, "pixel_unavailable", "Não foi possível consultar os eventos.");
  // The score is extra information: a Meta failure never hides the Pixel and its events.
  const quality = config ? await (async () => { const { pixelQuality } = await import("@/lib/meta/pixel-insights"); return pixelQuality(context.auth.client, await loadAdsLeadsContext(context.auth.client, org(context)), org(context)); })().then(q => ({ events: q.events, unavailable: q.unavailable ?? null })).catch(() => null) : null;
  return { quality, pixel: config ? { pixel_id: config.pixel_id, pixel_name: config.pixel_name, enabled: config.enabled, test_mode: Boolean(config.test_event_code) } : null, events: events.data };
}

/** Server-side website event, sent to the Pixel the company chose in the panel; each event_id once. */
export async function sendPixelEvent(context: MetaGuardContext, body: Record<string, unknown>) {
  let event: ReturnType<typeof parsePixelEvent>;
  try { event = parsePixelEvent(body); } catch (error) { throw new GatewayHttpError(400, "invalid_request", (error as Error).message); }
  const ctx = await adsContext(context);
  const config = await panelCall(() => pixelConfiguration(context.auth.client, org(context)));
  if (!config?.enabled || config.ad_account_id !== ctx.adAccountId) throw new GatewayHttpError(409, "pixel_not_configured", "Escolha e ative o Pixel em Anúncios › Pixel no painel antes de enviar eventos.");
  const consent = await context.auth.client.from("meta_pixel_consents").upsert({ organization_id: org(context), visitor_id: event.visitorId, granted: true, updated_at: new Date().toISOString() });
  if (consent.error) throw new GatewayHttpError(503, "consent_not_saved", "Não foi possível registrar o consentimento.");
  await panelCall(() => queueConversion(context.auth.client, {
    organizationId: org(context), visitorId: event.visitorId, config, name: event.name, eventId: event.eventId,
    sourceUrl: event.sourceUrl, userData: event.userData, customData: event.customData, eventTime: event.eventTime,
  }));
  return { body: { event_id: event.eventId, status: "queued" }, status: 202 };
}

// Attribution ------------------------------------------------------------------------------------
/** Click-to-WhatsApp ad clicks of a contact in the last 30 days (kept by the official webhook). */
export async function whatsappAdClicks(context: MetaGuardContext, params: URLSearchParams) {
  let phone: string;
  try { phone = officialPhone(params.get("phone")); } catch { throw new GatewayHttpError(400, "invalid_request", "phone: telefone com DDI e DDD."); }
  const rows = await context.auth.client.from("meta_whatsapp_ad_clicks").select("phone_number_id,source_id,source_type,source_url,headline,clicked_at")
    .eq("organization_id", org(context)).eq("phone", phone).order("clicked_at", { ascending: false }).limit(20);
  if (rows.error) throw new GatewayHttpError(503, "attribution_unavailable", "Não foi possível consultar os cliques.");
  return { phone, data: (rows.data ?? []).map((row) => ({ ...row, connection_id: row.phone_number_id, ad_id: row.source_type === "ad" ? row.source_id : null })) };
}

// Ads --------------------------------------------------------------------------------------------
export async function adsReport(context: MetaGuardContext, params: URLSearchParams) {
  return panelCall(() => getMetaAdsAnalytics(context.auth.client, org(context), { accountId: params.get("account_id"), days: params.get("days"), since: params.get("since"), until: params.get("until"), selectedAccountOnly: true }));
}

export async function adsCampaigns(context: MetaGuardContext, params: URLSearchParams) {
  const ctx = await adsContext(context);
  requireScopes(ctx, ["ads_read"]);
  if (!ctx.adAccountId) throw new GatewayHttpError(409, "asset_missing", "Escolha uma conta de anúncios em Contas conectadas.");
  const after = params.get("after");
  if (after && !/^[A-Za-z0-9_=-]{1,500}$/.test(after)) throw new GatewayHttpError(400, "invalid_request", "Cursor inválido.");
  const data = await panelCall(() => adsLeadsGraph(ctx, `${ctx.adAccountId}/campaigns`, { fields: "id,name,objective,status,effective_status,daily_budget,lifetime_budget,start_time,stop_time", limit: "100", ...(after ? { after } : {}) }, false));
  const paging = metaRecord(data.paging);
  return { ad_account_id: ctx.adAccountId, data: Array.isArray(data.data) ? data.data : [], after: paging.next ? metaRecord(paging.cursors).after ?? null : null };
}

function requireScopes(ctx: Awaited<ReturnType<typeof loadAdsLeadsContext>>, scopes: string[]) {
  try { requireMetaScopes(ctx, scopes); } catch (error) { throw new GatewayHttpError(409, "authorization_missing", (error as Error).message); }
}

export async function adsCap(context: MetaGuardContext) {
  const settings = await context.auth.client.from("connectyhub_meta_api_settings").select("ads_daily_budget_cap_brl").eq("client_id", context.auth.apiClient.id).maybeSingle();
  if (settings.error) throw new GatewayHttpError(503, "settings_unavailable", "Não foi possível consultar os limites do projeto.");
  const cap = settings.data?.ads_daily_budget_cap_brl;
  return cap === null || cap === undefined ? null : Number(cap);
}

/** The object must belong to the ad account the company selected; never another account. */
async function ownedAdObject(context: MetaGuardContext, id: string) {
  const ctx = await adsContext(context);
  requireScopes(ctx, ["ads_management"]);
  if (!ctx.adAccountId) throw new GatewayHttpError(409, "asset_missing", "Escolha uma conta de anúncios em Contas conectadas.");
  const object = await panelCall(() => adsLeadsGraph(ctx, graphId(id, "ad_object"), { fields: "id,account_id,daily_budget,lifetime_budget,effective_status" }, false));
  if (`act_${String(object.account_id ?? "")}` !== ctx.adAccountId && String(object.account_id ?? "") !== ctx.adAccountId) throw new GatewayHttpError(404, "ad_object_not_found", "Campanha ou conjunto fora da conta de anúncios conectada.");
  return { ctx, object };
}

/** PAUSED always works; ACTIVE spends money and needs the ceiling the administration set for the project. */
export async function setAdStatus(context: MetaGuardContext, id: string, body: Record<string, unknown>) {
  let status: "ACTIVE" | "PAUSED";
  try { status = parseAdsStatus(body.status); } catch (error) { throw new GatewayHttpError(400, "invalid_request", (error as Error).message); }
  await metaApiActor(context.auth);
  if (status === "ACTIVE" && (await adsCap(context)) === null) throw new GatewayHttpError(403, "ads_spend_not_authorized", "Ativar anúncios pela API depende de um teto de orçamento definido pela administração da ConnectyHub para este projeto.");
  const { ctx } = await ownedAdObject(context, id);
  await panelCall(() => adsLeadsGraph(ctx, id, { status }, false, "POST"));
  return { id, status };
}

export async function setAdBudget(context: MetaGuardContext, id: string, body: Record<string, unknown>) {
  const cap = await adsCap(context);
  let cents: number;
  try { cents = parseDailyBudget(body.daily_budget_brl, cap); } catch (error) { throw new GatewayHttpError(cap === null ? 403 : 400, cap === null ? "ads_spend_not_authorized" : "invalid_request", (error as Error).message); }
  await metaApiActor(context.auth);
  const { ctx, object } = await ownedAdObject(context, id);
  if (Number(object.lifetime_budget) > 0) throw new GatewayHttpError(409, "lifetime_budget", "Este item usa orçamento total; a API muda apenas orçamento diário.");
  if (!(Number(object.daily_budget) > 0)) throw new GatewayHttpError(409, "budget_elsewhere", "O orçamento diário fica em outro nível (campanha ou conjunto). Envie o id de quem tem o orçamento.");
  const account = await panelCall(() => adsLeadsGraph(ctx, ctx.adAccountId, { fields: "currency" }, false));
  if (account.currency !== "BRL") throw new GatewayHttpError(409, "currency_not_supported", "A conta de anúncios não está em reais.");
  await panelCall(() => adsLeadsGraph(ctx, id, { daily_budget: String(cents) }, false, "POST"));
  return { id, daily_budget_brl: cents / 100, previous_daily_budget_brl: Number(object.daily_budget) / 100, cap_brl: cap };
}
