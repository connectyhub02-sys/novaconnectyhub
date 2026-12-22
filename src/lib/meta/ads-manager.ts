import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, MetaGraphError, type AdsLeadsContext } from "./ads-leads-context";
import { analyticsPeriod } from "./ads-analytics-model";
import { readInsights } from "./ads-analytics";
import { MIN_ROAS, readRoasFloor, spendTarget } from "./ads-planning-model";
import { attributionWindows, breakdownKey, breakdownParams, insightFields, learningOf, managerMetrics, windowMetrics, previousPeriod, reviewMessages, type Breakdown, type ManagerLevel, type ManagerMetrics } from "./ads-manager-model";

export type ManagerInput = { level: ManagerLevel; campaignIds?: string[]; adsetIds?: string[]; days?: string | null; since?: string | null; until?: string | null; breakdown?: Breakdown; compare?: boolean; archived?: boolean; attribution?: boolean };
const edge: Record<ManagerLevel, string> = { campaign: "campaigns", adset: "adsets", ad: "ads" };
const objectFields: Record<ManagerLevel, string> = {
  campaign: "id,name,status,effective_status,objective,daily_budget,lifetime_budget,start_time,stop_time,bid_strategy,special_ad_categories,issues_info,advantage_state_info,created_time",
  adset: "id,name,status,effective_status,campaign_id,campaign{name,objective,daily_budget,lifetime_budget,bid_strategy},daily_budget,lifetime_budget,start_time,end_time,optimization_goal,bid_strategy,bid_amount,bid_constraints,daily_min_spend_target,daily_spend_cap,lifetime_min_spend_target,lifetime_spend_cap,destination_type,targeting,learning_stage_info,issues_info,pacing_type,adset_schedule,frequency_control_specs,created_time",
  ad: "id,name,status,effective_status,campaign_id,adset_id,campaign{name,objective},adset{name,optimization_goal},creative{id,thumbnail_url,image_url,title,body,object_story_spec,asset_feed_spec,call_to_action_type,url_tags,effective_object_story_id,effective_instagram_media_id},ad_review_feedback,issues_info,preview_shareable_link,created_time",
};
const ids = (list: unknown) => (Array.isArray(list) ? list : []).map(String).filter(v => /^\d{5,30}$/.test(v)).slice(0, 50);

async function listObjects(ctx: AdsLeadsContext, level: ManagerLevel, filtering: unknown[]): Promise<Record<string, unknown>[]> {
  try { return await listPages(ctx, level, filtering, objectFields[level]); }
  catch (e) {
    // Newer read-only fields (Advantage+ state, scheduling) are optional: an older API answer still shows the table.
    if (!(e instanceof MetaGraphError && e.definitive)) throw e;
    return listPages(ctx, level, filtering, objectFields[level].replace(/,advantage_state_info|,bid_constraints,daily_min_spend_target,daily_spend_cap,lifetime_min_spend_target,lifetime_spend_cap|,pacing_type,adset_schedule|,frequency_control_specs|,effective_object_story_id,effective_instagram_media_id/g, ""));
  }
}
async function listPages(ctx: AdsLeadsContext, level: ManagerLevel, filtering: unknown[], fields: string) {
  const rows: Record<string, unknown>[] = [];
  let after = "";
  for (let page = 0; page < 5; page++) {
    const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/${edge[level]}`, { fields, limit: "100", ...(filtering.length ? { filtering: JSON.stringify(filtering) } : {}), ...(after ? { after } : {}) }, false);
    if (!Array.isArray(body.data)) throw Error("A Meta devolveu a lista incompleta. Atualize.");
    rows.push(...body.data.map(metaRecord));
    after = String(metaRecord(metaRecord(body.paging).cursors).after || "");
    if (!metaRecord(body.paging).next || !after) break;
  }
  return rows;
}
const money = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n / 100 : null; };
const date = (v: unknown) => typeof v === "string" && v ? v : null;

/** The Ads Manager table of one level, with metrics of the period, the previous period and a breakdown. Reads only. */
export async function readAdsManager(client: SupabaseClient, organizationId: string, input: ManagerInput) {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) throw Error("Reconecte a Meta com acesso aos anúncios.");
  const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,name,currency,timezone_name,account_status" }, false);
  if (account.id !== ctx.adAccountId) throw Error("A Meta não confirmou a conta de anúncios.");
  const timezone = typeof account.timezone_name === "string" ? account.timezone_name : "America/Sao_Paulo";
  const period = analyticsPeriod(input, timezone);
  const level = input.level, campaignIds = ids(input.campaignIds), adsetIds = ids(input.adsetIds);
  // Selecting campaigns (or ad sets) narrows the next level, as in the Ads Manager.
  const filtering: unknown[] = [];
  if (level !== "campaign" && campaignIds.length) filtering.push({ field: "campaign.id", operator: "IN", value: campaignIds });
  if (level === "ad" && adsetIds.length) filtering.push({ field: "adset.id", operator: "IN", value: adsetIds });
  if (input.archived) filtering.push({ field: `${level === "campaign" ? "campaign" : level === "adset" ? "adset" : "ad"}.effective_status`, operator: "IN", value: ["ARCHIVED"] });
  const range = (since: string, until: string) => ({ time_range: JSON.stringify({ since, until }), use_unified_attribution_setting: "true", action_report_time: "conversion",
    level, fields: `${level}_id,${insightFields}`, ...(filtering.length ? { filtering: JSON.stringify(filtering.filter(f => !String(metaRecord(f).field).endsWith("effective_status"))) } : {}) });
  const previous = input.compare ? previousPeriod(period.since, period.until) : null;
  const breakdown = input.breakdown && input.breakdown !== "none" ? input.breakdown : null;
  // Attribution comparison: the same period counted by click and view windows (Meta's "Comparar janelas").
  const windowed = () => { const { use_unified_attribution_setting: _u, ...rest } = range(period.since, period.until); void _u; return { ...rest, action_attribution_windows: JSON.stringify(attributionWindows) }; };
  const [objects, current, before, detail, byWindow] = await Promise.all([
    listObjects(ctx, level, filtering),
    readInsights(ctx, range(period.since, period.until)),
    previous ? readInsights(ctx, range(previous.since, previous.until)).catch(() => null) : Promise.resolve(null),
    breakdown ? readInsights(ctx, { ...range(period.since, period.until), ...breakdownParams[breakdown] }).catch(() => null) : Promise.resolve(null),
    input.attribution ? readInsights(ctx, windowed()).catch(() => null) : Promise.resolve(null),
  ]);
  const windows = new Map((byWindow ?? []).map(r => [String(r[`${level}_id`]), Object.fromEntries(attributionWindows.map(w => [w, windowMetrics(r, w)]))]));
  const byId = (rows: Record<string, unknown>[] | null) => new Map((rows ?? []).map(r => [String(r[`${level}_id`]), managerMetrics(r)]));
  const now = byId(current), then = byId(before);
  const details = new Map<string, { key: string; metrics: ManagerMetrics }[]>();
  for (const r of detail ?? []) {
    const id = String(r[`${level}_id`]);
    details.set(id, [...(details.get(id) ?? []), { key: breakdownKey(r, breakdown!), metrics: managerMetrics(r) }]);
  }
  const rows = objects.map(o => {
    const id = String(o.id), creative = metaRecord(o.creative), story = metaRecord(creative.object_story_spec);
    const link = metaRecord(story.link_data), video = metaRecord(story.video_data), targeting = metaRecord(o.targeting);
    return {
      id, name: String(o.name || id), status: String(o.status || ""), effectiveStatus: String(o.effective_status || o.status || ""),
      campaignId: o.campaign_id ? String(o.campaign_id) : level === "campaign" ? id : null, adsetId: o.adset_id ? String(o.adset_id) : level === "adset" ? id : null,
      campaignName: typeof metaRecord(o.campaign).name === "string" ? String(metaRecord(o.campaign).name) : null,
      adsetName: typeof metaRecord(o.adset).name === "string" ? String(metaRecord(o.adset).name) : null,
      goal: String(o.optimization_goal || metaRecord(o.adset).optimization_goal || o.objective || metaRecord(o.campaign).objective || ""),
      dailyBudget: money(o.daily_budget), lifetimeBudget: money(o.lifetime_budget), bidStrategy: typeof o.bid_strategy === "string" ? o.bid_strategy : null, bidAmount: money(o.bid_amount),
      objective: String(o.objective || metaRecord(o.campaign).objective || "") || null, destinationType: typeof o.destination_type === "string" ? o.destination_type : null,
      start: date(o.start_time), end: date(o.end_time ?? o.stop_time), created: date(o.created_time),
      audience: level === "adset" ? { ageMin: Number(targeting.age_min) || null, ageMax: Number(targeting.age_max) || null, genders: Array.isArray(targeting.genders) ? targeting.genders.map(Number) : [],
        countries: (Array.isArray(metaRecord(targeting.geo_locations).countries) ? metaRecord(targeting.geo_locations).countries as unknown[] : []).map(String),
        cities: (Array.isArray(metaRecord(targeting.geo_locations).cities) ? metaRecord(targeting.geo_locations).cities as unknown[] : []).map(c => String(metaRecord(c).name ?? "")).filter(Boolean),
        platforms: (Array.isArray(targeting.publisher_platforms) ? targeting.publisher_platforms : []).map(String) } : null,
      creative: level === "ad" ? { id: creative.id ? String(creative.id) : null, thumbnail: String(creative.thumbnail_url || creative.image_url || link.picture || video.image_url || "") || null,
        title: String(creative.title || link.name || video.title || "") || null, body: String(creative.body || link.message || video.message || "") || null,
        editable: Boolean(story.page_id) && !creative.asset_feed_spec, urlTags: typeof creative.url_tags === "string" ? creative.url_tags : null,
        link: String(link.link || metaRecord(metaRecord(video.call_to_action).value).link || "") || null } : null,
      dayparts: level === "adset" && Array.isArray(o.adset_schedule) ? (o.adset_schedule as unknown[]).map(metaRecord).map(p => ({ days: (Array.isArray(p.days) ? p.days : []).map(Number), startHour: Math.floor(Number(p.start_minute) / 60), endHour: Math.ceil(Number(p.end_minute) / 60) })) : [],
      advantage: level === "campaign" && metaRecord(o.advantage_state_info).advantage_state && metaRecord(o.advantage_state_info).advantage_state !== "DISABLED" ? String(metaRecord(o.advantage_state_info).advantage_state) : null,
      minRoas: level === "adset" ? readRoasFloor(o.bid_constraints) : null,
      campaignMinRoas: level === "adset" && metaRecord(o.campaign).bid_strategy === MIN_ROAS,
      spendLimits: level === "adset" && (money(metaRecord(o.campaign).daily_budget) || money(metaRecord(o.campaign).lifetime_budget)) ? {
        kind: money(metaRecord(o.campaign).daily_budget) ? "daily" as const : "lifetime" as const, budget: money(metaRecord(o.campaign).daily_budget) ?? money(metaRecord(o.campaign).lifetime_budget)!,
        min: spendTarget(money(metaRecord(o.campaign).daily_budget) ? o.daily_min_spend_target : o.lifetime_min_spend_target), max: spendTarget(money(metaRecord(o.campaign).daily_budget) ? o.daily_spend_cap : o.lifetime_spend_cap) } : null,
      review: reviewMessages(o), learning: level === "adset" ? learningOf(o.learning_stage_info) : null, previewLink: typeof o.preview_shareable_link === "string" ? o.preview_shareable_link : null,
      frequencyCap: level === "adset" && Array.isArray(o.frequency_control_specs) && o.frequency_control_specs.length ? (() => { const c = metaRecord((o.frequency_control_specs as unknown[])[0]); return { intervalDays: Number(c.interval_days) || 0, maxFrequency: Number(c.max_frequency) || 0 }; })() : null,
      post: level === "ad" ? (typeof creative.effective_instagram_media_id === "string" && creative.effective_instagram_media_id ? { network: "instagram" as const, id: creative.effective_instagram_media_id }
        : typeof creative.effective_object_story_id === "string" && creative.effective_object_story_id ? { network: "facebook" as const, id: creative.effective_object_story_id } : null) : null,
      windows: input.attribution ? windows.get(id) ?? null : undefined,
      metrics: now.get(id) ?? null, previous: previous ? then.get(id) ?? null : undefined, breakdown: details.get(id) ?? [],
    };
  });
  return { level, account: { id: ctx.adAccountId, name: String(account.name || ctx.adAccountId), currency: typeof account.currency === "string" ? account.currency : "BRL", status: Number(account.account_status) },
    period, previous, breakdown: breakdown ?? "none", attribution: input.attribution ? byWindow !== null : undefined, rows, canEdit: ctx.scopes.includes("ads_management"), fetchedAt: new Date().toISOString() };
}
/** Day by day of one campaign, ad set or ad, for the chart of a row ("Ver gráficos" in Meta). Reads only. */
export async function readManagerDaily(client: SupabaseClient, organizationId: string, input: { level: ManagerLevel; id: string; days?: string | null; since?: string | null; until?: string | null }) {
  if (!/^\d{5,30}$/.test(input.id)) throw Error("Item inválido.");
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) throw Error("Reconecte a Meta com acesso aos anúncios.");
  const account = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,timezone_name" }, false);
  if (account.id !== ctx.adAccountId) throw Error("A Meta não confirmou a conta de anúncios.");
  const period = analyticsPeriod(input, typeof account.timezone_name === "string" ? account.timezone_name : "America/Sao_Paulo");
  const rows = await readInsights(ctx, { time_range: JSON.stringify({ since: period.since, until: period.until }), time_increment: "1", level: input.level,
    use_unified_attribution_setting: "true", action_report_time: "conversion", fields: `${input.level}_id,${insightFields}`,
    filtering: JSON.stringify([{ field: `${input.level === "campaign" ? "campaign" : input.level === "adset" ? "adset" : "ad"}.id`, operator: "IN", value: [input.id] }]) });
  const byDay = new Map(rows.filter(r => String(r[`${input.level}_id`]) === input.id).map(r => [String(r.date_start), managerMetrics(r)]));
  // Every day of the period, with zero on the days Meta did not deliver, so the chart keeps the real gaps.
  const days: { date: string; metrics: ManagerMetrics }[] = [];
  for (let t = Date.parse(period.since); t <= Date.parse(period.until); t += 86400000) {
    const d = new Date(t).toISOString().slice(0, 10);
    days.push({ date: d, metrics: byDay.get(d) ?? managerMetrics({}) });
  }
  return { id: input.id, level: input.level, period: { since: period.since, until: period.until }, days };
}
export type ManagerDaily = Awaited<ReturnType<typeof readManagerDaily>>;
export type AdsManagerReport = Awaited<ReturnType<typeof readAdsManager>>;
export type AdsManagerRow = AdsManagerReport["rows"][number];

/** Meta's own preview of a published ad, in one placement ("Prévia do anúncio" of the editor). Reads only. */
export async function readAdPreview(client: SupabaseClient, organizationId: string, id: string, format: string) {
  if (!/^\d{5,30}$/.test(id)) throw Error("Anúncio inválido.");
  if (!/^[A-Z_]{4,60}$/.test(format)) throw Error("Posicionamento inválido.");
  const ctx = await loadAdsLeadsContext(client, organizationId);
  const ad = await adsLeadsGraph(ctx, id, { fields: "id,account_id" }, false);
  if (ad.id !== id || String(ad.account_id) !== ctx.adAccountId.replace(/^act_/, "")) throw Error("Anúncio fora da conta de anúncios conectada.");
  const { previewFromBody } = await import("./ad-preview");
  return previewFromBody(await adsLeadsGraph(ctx, `${id}/previews`, { ad_format: format }, false));
}
