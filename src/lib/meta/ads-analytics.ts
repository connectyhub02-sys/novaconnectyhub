import "server-only";
import { checkAdsPayment } from "./ads-payment";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, selectedMetaAsset, type AdsLeadsContext } from "./ads-leads-context";
import { analyticsAccounts, refineAccounts, type LiveAdAccount, analyticsPeriod, selectAnalyticsAccount, insightMetrics, sumInsights, type AdsCampaignMetrics, type AdsMetrics } from "./ads-analytics-model";
import { pixelConfiguration, websitePixelProblem } from "./pixel-conversions";
import { getCompanyActivity } from "@/lib/client-os/business-activity";
import { activityPresets } from "@/lib/whatsapp/activity-presets";

export type AnalyticsInput = { accountId?: string | null; days?: string | null; since?: string | null; until?: string | null; selectedAccountOnly?: boolean };
export async function readInsights(ctx: AdsLeadsContext, params: Record<string, string>) {
  const rows: Record<string, unknown>[] = [];
  let after = "";
  for (let page = 0; page < 20; page++) {
    const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/insights`, { ...params, limit: "100", ...(after ? { after } : {}) }, false);
    if (!Array.isArray(body.data)) throw new Error("Resposta de métricas incompleta. Atualize a consulta.");
    rows.push(...body.data.map(metaRecord));
    const paging = metaRecord(body.paging);
    if (!paging.next) return rows;
    after = String(metaRecord(paging.cursors).after || "");
    if (!after) throw new Error("Paginação incompleta. Nenhum total parcial foi apresentado.");
  }
  throw new Error("O relatório excede 2.000 registros. Reduza o período.");
}

export async function getMetaAdsAnalytics(client: SupabaseClient, organizationId: string, input: AnalyticsInput = {}) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  const integration = await client.from("organization_integrations").select("metadata").eq("id", ctx.integrationId).eq("organization_id", organizationId).single();
  if (integration.error) throw new Error("Não foi possível consultar os ativos desta empresa.");
  const authorizedAccounts = analyticsAccounts(metaRecord(integration.data.metadata), ctx.adAccountId);
  // A USER grant used for App Review may enumerate personal/production assets.
  // Reviewers can read only the expressly selected test account, including
  // after reconnection; the server derives this restriction from app_metadata.
  let accounts = input.selectedAccountOnly ? authorizedAccounts.filter(a => a.id === ctx.adAccountId) : authorizedAccounts;
  const accountId = selectAnalyticsAccount(accounts, ctx.adAccountId, input.accountId);
  // Only after the requested account was validated against the authorized list: refresh names and hide
  // disabled or automatic accounts in the selector, keeping the one being viewed.
  if (!input.selectedAccountOnly && ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) {
    const live = await adsLeadsGraph(ctx, "me/adaccounts", { fields: "id,name,account_status,user_tasks", limit: "200" }, false)
      .then(body => Array.isArray(metaRecord(body).data) ? metaRecord(body).data as LiveAdAccount[] : null).catch(() => null);
    const refined = refineAccounts(accounts, live, ctx.adAccountId);
    const viewing = accounts.find(a => a.id === accountId);
    if (viewing && !refined.some(a => a.id === accountId)) refined.push(viewing);
    accounts = refined;
  }
  const reportCtx = { ...ctx, adAccountId: accountId };
  if (!ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) throw new Error("Reconecte a Meta com acesso de leitura de anúncios.");
  // Verify live access before loading account-specific reports. Metadata alone
  // must not be interpreted as a currently valid grant.
  const account = await adsLeadsGraph(reportCtx, accountId, { fields: "id,name,currency,timezone_name,account_status" }, false);
  if (account.id !== accountId) throw new Error("A Meta não confirmou a conta selecionada.");
  const timezone = typeof account.timezone_name === "string" ? account.timezone_name : "America/Sao_Paulo";
  const period = analyticsPeriod(input, timezone);
  const params = { time_range: JSON.stringify({ since: period.since, until: period.until }), use_unified_attribution_setting: "true", action_report_time: "conversion" };
  const fields = "spend,impressions,clicks,actions,action_values";
  const errors: string[] = [];
  const [campaignResult, dailyResult, pixelResult, crmResult, payment, listResult, managerResult] = await Promise.allSettled([
    readInsights(reportCtx, { ...params, level: "campaign", fields: `campaign_id,campaign_name,${fields}` }),
    readInsights(reportCtx, { ...params, level: "account", fields: `date_start,${fields}`, time_increment: "1" }),
    readPixelDiagnostics(client, organizationId, accountId, period, ctx.adAccountId),
    readLeadDiagnostics(client, organizationId, ctx.pageId, period),
    checkAdsPayment(reportCtx),
    readCampaignList(reportCtx),
    readMetaManager(client, organizationId),
  ]);
  const campaigns: AdsCampaignMetrics[] = campaignResult.status === "fulfilled" ? campaignResult.value.map(r => ({ id: String(r.campaign_id), name: String(r.campaign_name || r.campaign_id), ...insightMetrics(r) })).sort((a, b) => b.spend - a.spend) : [];
  const daily = dailyResult.status === "fulfilled" ? dailyResult.value.map(r => ({ date: String(r.date_start), ...insightMetrics(r) })).sort((a, b) => a.date.localeCompare(b.date)) : [];
  const failure = (label: string, result: PromiseRejectedResult) => errors.push(`${label}: ${result.reason instanceof Error ? result.reason.message : "Consulta indisponível."}`);
  if (campaignResult.status === "rejected") failure("Campanhas", campaignResult);
  if (dailyResult.status === "rejected") failure("Evolução diária", dailyResult);
  if (pixelResult.status === "rejected") failure("Pixel", pixelResult);
  if (crmResult.status === "rejected") failure("CRM", crmResult);
  if (listResult.status === "rejected") failure("Lista de campanhas", listResult);
  // Ads Manager view: every campaign of the account (also without delivery in the period), with its metrics merged.
  const metricsById = new Map(campaigns.map(c => [c.id, c]));
  const campaignList = listResult.status === "fulfilled"
    ? listResult.value.map(c => ({ ...c, metrics: metricsById.get(c.id) ?? null }))
    : campaigns.map(c => ({ id: c.id, name: c.name, status: null, objective: null, dailyBudget: null, lifetimeBudget: null, metrics: c }));
  const totals: AdsMetrics | null = campaignResult.status === "fulfilled" ? sumInsights(campaigns) : null;
  return { organizationId, accounts, selectedAccountId: accountId, connectedAccountId: ctx.adAccountId, pageId: ctx.pageId, instagramBusinessId: selectedMetaAsset(metaRecord(integration.data.metadata), "instagram_business_id"),
    account: { id: accountId, name: String(account.name || accountId), currency: typeof account.currency === "string" && /^[A-Z]{3}$/.test(account.currency) ? account.currency : null, timezone, status: Number(account.account_status) },
    adsPayment: payment.status === "fulfilled" ? payment.value : null,
    accountSwitch: recentAccountSwitch(metaRecord(integration.data.metadata)),
    accountHealth: accountHealth(metaRecord(integration.data.metadata), ctx.adAccountId),
    period, fetchedAt: new Date().toISOString(), status: campaignResult.status === "rejected" ? "error" as const : campaigns.length ? "ready" as const : "empty" as const,
    totals, campaigns, daily, dailyAvailable: dailyResult.status === "fulfilled", errors,
    pixel: pixelResult.status === "fulfilled" ? pixelResult.value : null, crm: crmResult.status === "fulfilled" ? crmResult.value : null,
    mcpAuthorized: ctx.scopes.includes("ads_mcp_management"),
    campaignList, manager: managerResult.status === "fulfilled" ? managerResult.value : null,
  };
}
/** Campaign settings as the Ads Manager lists them. Budgets come in the account's minor unit. */
async function readCampaignList(ctx: AdsLeadsContext) {
  const rows: Record<string, unknown>[] = [];
  let after = "";
  for (let page = 0; page < 5; page++) {
    const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/campaigns`, { fields: "id,name,effective_status,objective,daily_budget,lifetime_budget", limit: "100", ...(after ? { after } : {}) }, false);
    if (!Array.isArray(body.data)) throw new Error("Resposta de campanhas incompleta. Atualize a consulta.");
    rows.push(...body.data.map(metaRecord));
    after = String(metaRecord(metaRecord(body.paging).cursors).after || "");
    if (!metaRecord(body.paging).next || !after) break;
  }
  const budget = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n / 100 : null; };
  return rows.map(r => ({ id: String(r.id), name: String(r.name || r.id), status: typeof r.effective_status === "string" ? r.effective_status : null,
    objective: typeof r.objective === "string" ? r.objective : null, dailyBudget: budget(r.daily_budget), lifetimeBudget: budget(r.lifetime_budget) }));
}
/** The company's Meta Ads specialist: trained by the Agent School for the company's business activity. */
async function readMetaManager(client: SupabaseClient, organizationId: string) {
  const activity = await getCompanyActivity(client, organizationId);
  const label = activity ? activityPresets[activity].label : null;
  const formation = activity ? (await client.from("agent_school_formations").select("status,skills,version,knowledge").eq("role_id", "meta").eq("activity_id", activity).maybeSingle()).data : null;
  const skills = Array.isArray(formation?.skills) ? formation.skills.map(metaRecord).map(s => String(s.name || "")).filter(Boolean).slice(0, 6) : [];
  const status = formation?.status === "trained" || formation?.status === "training" ? formation.status as "trained" | "training" : "empty" as const;
  // Short lines of the niche strategy for the formation tooltip.
  const line = (prefix: string) => String(formation?.knowledge ?? "").split("\n").find(l => l.startsWith(prefix))?.slice(prefix.length).trim() || null;
  return { activity, activityLabel: label, status, version: Number(formation?.version) || 0, skills,
    focus: String(formation?.knowledge ?? "").match(/Estratégia para ([^:\n]+):/)?.[1] ?? null,
    structure: line("- Estrutura (CBO/ABO):"), goal: line("- Objetivo e destino:") };
}
type Period = ReturnType<typeof analyticsPeriod>;
async function readPixelDiagnostics(client: SupabaseClient, org: string, account: string, period: Period, connected: string) {
  const config = await pixelConfiguration(client, org);
  const matches = config?.ad_account_id === account;
  const base = { id: config?.pixel_id as string | undefined, name: config?.pixel_name as string | undefined,
    // Same rule the server applies before creating website campaigns in the connected account.
    websiteProblem: websitePixelProblem(config, connected),
    enabled: config?.enabled === true && matches, testMode: Boolean(config?.test_event_code), matches, configured: Boolean(config) };
  if (!config || !matches) return { ...base, counts: null, latest: [] };
  const query = () => client.from("meta_conversion_events").select("id", { count: "exact", head: true }).eq("organization_id", org)
    .eq("pixel_id", config.pixel_id).gte("created_at", period.start).lt("created_at", period.end);
  const [sent, test, failed, pending, cancelled, latest] = await Promise.all([
    query().eq("status", "sent").is("test_event_code", null), query().eq("status", "sent").not("test_event_code", "is", null),
    query().eq("status", "failed"), query().in("status", ["pending", "sending"]), query().eq("status", "cancelled"),
    client.from("meta_conversion_events").select("id,event_name,status,test_event_code,created_at,sent_at,error_message")
      .eq("organization_id", org).eq("pixel_id", config.pixel_id).gte("created_at", period.start).lt("created_at", period.end).order("created_at", { ascending: false }).limit(10),
  ]);
  if ([sent, test, failed, pending, cancelled, latest].some(r => r.error)) throw new Error("Falha ao consultar recibos CAPI.");
  return { ...base, counts: { sent: sent.count ?? 0, test: test.count ?? 0, failed: failed.count ?? 0, pending: pending.count ?? 0, cancelled: cancelled.count ?? 0 },
    latest: (latest.data ?? []).map(r => ({ id: String(r.id), name: String(r.event_name), status: String(r.status), test: Boolean(r.test_event_code), createdAt: String(r.created_at), sentAt: r.sent_at as string | null })) };
}
async function readLeadDiagnostics(client: SupabaseClient, org: string, page: string, period: Period) {
  const query = () => client.from("meta_lead_deliveries").select("id", { count: "exact", head: true })
    .eq("organization_id", org).eq("page_id", page).gte("created_at", period.start).lt("created_at", period.end);
  const [imported, failed, pending] = await Promise.all([query().eq("status", "imported").not("lead_id", "is", null), query().eq("status", "failed"), query().eq("status", "pending")]);
  if ([imported, failed, pending].some(r => r.error)) throw new Error("Falha ao consultar importações de leads.");
  return { imported: imported.count ?? 0, failed: failed.count ?? 0, pending: pending.count ?? 0 };
}
export type MetaAdsAnalytics = Awaited<ReturnType<typeof getMetaAdsAnalytics>>;

/** Shown for 7 days after the panel moved campaigns to another account by itself. */
function recentAccountSwitch(metadata: Record<string, unknown>) {
  const value = metaRecord(metadata.ad_account_switch);
  const at = Date.parse(String(value.at ?? ""));
  if (!value.automatic || !Number.isFinite(at) || Date.now() - at > 7 * 86400000) return null;
  const label = (id: unknown) => {
    const found = (Array.isArray(metadata.ad_accounts) ? metadata.ad_accounts : []).map(metaRecord).find(a => a.id === id);
    return typeof found?.label === "string" ? found.label : String(id ?? "");
  };
  return { at: new Date(at).toISOString(), from: String(value.from ?? ""), fromLabel: label(value.from), to: String(value.to ?? ""), toLabel: label(value.to), reason: String(value.reason ?? "") };
}

/** Latest check of the account that creates campaigns, with working accounts the person may choose instead. */
function accountHealth(metadata: Record<string, unknown>, accountId: string) {
  const value = metaRecord(metadata.ad_account_health);
  if (value.account_id !== accountId || typeof value.problem !== "string" || !value.problem) return null;
  const alternatives = (Array.isArray(value.alternatives) ? value.alternatives : []).map(metaRecord)
    .filter(a => typeof a.id === "string").map(a => ({ id: String(a.id), label: String(a.label ?? a.id), business: typeof a.business === "string" ? a.business : null }));
  return { problem: value.problem, checkedAt: String(value.checked_at ?? ""), alternatives };
}

/**
 * Every authorized ad account side by side in one period ("Todas as contas" of the Ads Manager). Reads only; the
 * accounts come from the authorization of this company, never from a free id, and App Review sees only its account.
 */
export async function readAccountsOverview(client: SupabaseClient, organizationId: string, input: AnalyticsInput = {}) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) throw new Error("Reconecte a Meta com acesso de leitura de anúncios.");
  const integration = await client.from("organization_integrations").select("metadata").eq("id", ctx.integrationId).eq("organization_id", organizationId).single();
  if (integration.error) throw new Error("Não foi possível consultar os ativos desta empresa.");
  let accounts = analyticsAccounts(metaRecord(integration.data.metadata), ctx.adAccountId);
  if (input.selectedAccountOnly) accounts = accounts.filter(a => a.id === ctx.adAccountId);
  accounts = accounts.slice(0, 25);
  const period = analyticsPeriod(input);
  const rows: { id: string; label: string; name: string; currency: string; status: number | null; connected: boolean; metrics: AdsMetrics | null; error: string | null }[] = [];
  // Five at a time, so a large business does not hit Meta's rate limit.
  for (let i = 0; i < accounts.length; i += 5) {
    rows.push(...await Promise.all(accounts.slice(i, i + 5).map(async a => {
      const actx = { ...ctx, adAccountId: a.id };
      try {
        const [info, insights] = await Promise.all([
          adsLeadsGraph(actx, a.id, { fields: "id,name,currency,account_status" }, false),
          adsLeadsGraph(actx, `${a.id}/insights`, { time_range: JSON.stringify({ since: period.since, until: period.until }), fields: "spend,impressions,clicks,actions,action_values", use_unified_attribution_setting: "true" }, false),
        ]);
        const first = Array.isArray(insights.data) ? metaRecord(insights.data[0]) : {};
        return { id: a.id, label: a.label, name: String(info.name || a.label), currency: typeof info.currency === "string" ? info.currency : "BRL", status: Number(info.account_status) || null,
          connected: a.id === ctx.adAccountId, metrics: insightMetrics(first), error: null };
      } catch (e) {
        return { id: a.id, label: a.label, name: a.label, currency: "BRL", status: null, connected: a.id === ctx.adAccountId, metrics: null, error: e instanceof Error ? e.message : "Conta indisponível." };
      }
    })));
  }
  return { period, accounts: rows };
}
