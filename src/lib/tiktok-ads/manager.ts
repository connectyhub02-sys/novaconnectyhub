import "server-only";
import { emptyMetrics, sumMetrics, type Metrics } from "@/lib/google-ads/model";
import { rows, type TikTokAdsContext } from "./client";
import { accountState, breakdownLabel, dayWindows, metricNames, objectiveLabels, readNumbers, shiftDay, stateOf, sumVideo, validDates, validId, type Automation, type Breakdown, type Level, type ManagerRow, type Numbers, type Overview } from "./model";

type Body = Record<string, unknown>;
const s = (v: unknown) => v === undefined || v === null ? "" : String(v), record = (v: unknown): Body => v && typeof v === "object" && !Array.isArray(v) ? v as Body : {};
const automation = (v: unknown): Automation => v === "UPGRADED_SMART_PLUS" ? "UPGRADED_SMART_PLUS" : v === "SMART_PLUS" ? "SMART_PLUS" : "MANUAL";
const daily = ["BUDGET_MODE_DAY", "BUDGET_MODE_DYNAMIC_DAILY_BUDGET"];
export const reportFilter = (campaignId?: string, groupId?: string) => groupId ? [{ field_name: "adgroup_ids", filter_type: "IN", filter_value: JSON.stringify([validId(groupId)]) }] : campaignId ? [{ field_name: "campaign_ids", filter_type: "IN", filter_value: JSON.stringify([validId(campaignId)]) }] : undefined;
const source: Record<Level, { level: string; id: string }> = { campaign: { level: "AUCTION_CAMPAIGN", id: "campaign_id" }, ad_group: { level: "AUCTION_ADGROUP", id: "adgroup_id" }, ad: { level: "AUCTION_AD", id: "ad_id_v2" } };
async function numbersBy(ctx: TikTokAdsContext, level: Level, since: string, until: string, campaignId?: string, groupId?: string) {
  const src = source[level], list = await ctx.list("report/integrated/get", { report_type: "BASIC", service_type: "AUCTION", data_level: src.level, dimensions: [src.id], metrics: metricNames, start_date: since, end_date: until, filtering: reportFilter(campaignId, groupId), page_size: 1000 });
  return new Map(list.map(r => [s(record(r.dimensions)[src.id]), readNumbers(record(r.metrics))]));
}
function toRow(level: Level, r: Body, n: Numbers | undefined, kind: string): ManagerRow {
  const smart = level === "ad" && Boolean(r.smart_plus_ad_id) && !r.ad_id, id = s(level === "campaign" ? r.campaign_id : level === "ad_group" ? r.adgroup_id : smart ? r.smart_plus_ad_id : r.ad_id), amount = Number(r.current_budget ?? r.budget) || null, mode = s(r.budget_mode), found = stateOf(s(r.secondary_status), s(r.operation_status));
  return { level, id, name: s(level === "campaign" ? r.campaign_name : level === "ad_group" ? r.adgroup_name : r.ad_name) || `Anúncio ${id.slice(-5)}`, status: r.operation_status === "ENABLE" ? "ENABLED" : "PAUSED", ...found, kind, automation: smart ? "UPGRADED_SMART_PLUS" : automation(r.campaign_automation_type),
    campaignId: s(r.campaign_id), campaignName: s(r.campaign_name), adGroupId: level === "campaign" ? null : s(r.adgroup_id), adGroupName: level === "campaign" ? null : s(r.adgroup_name), daily: level !== "ad" && daily.includes(mode) ? amount : null, total: level !== "ad" && mode === "BUDGET_MODE_TOTAL" ? amount : null, sharedBudget: false,
    ended: ["Terminou", "Encerrado", "Excluído"].includes(found.state.label), ...(n ?? readNumbers(undefined)) };
}
const campaigns = (ctx: TikTokAdsContext, ids?: string[]) => ctx.list("campaign/get", { page_size: 1000, ...(ids ? { filtering: { campaign_ids: ids } } : {}) });
const groups = (ctx: TikTokAdsContext, filtering?: Body) => ctx.list("adgroup/get", { page_size: 1000, ...(filtering ? { filtering } : {}) });
/** Smart+ ads have a list of their own: in the common one each video would look like a separate ad. */
async function ads(ctx: TikTokAdsContext, filtering?: Body) {
  const [common, smart] = await Promise.all([ctx.list("ad/get", { page_size: 1000, ...(filtering ? { filtering } : {}) }), ctx.list("smart_plus/ad/get", { page_size: 100, ...(filtering ? { filtering } : {}) })]);
  return [...common.filter(a => a.campaign_automation_type !== "UPGRADED_SMART_PLUS"), ...smart];
}
export type ManagerFilter = { level: Level; since: string; until: string; campaignId?: string; adGroupId?: string };
export async function readManager(ctx: TikTokAdsContext, f: ManagerFilter): Promise<ManagerRow[]> {
  validDates(f.since, f.until);
  const only = f.adGroupId ? { adgroup_ids: [validId(f.adGroupId)] } : f.campaignId ? { campaign_ids: [validId(f.campaignId)] } : undefined;
  const [all, items, by] = await Promise.all([campaigns(ctx, f.campaignId ? [validId(f.campaignId)] : undefined), f.level === "campaign" ? null : f.level === "ad_group" ? groups(ctx, only) : ads(ctx, only), numbersBy(ctx, f.level, f.since, f.until, f.campaignId, f.adGroupId)]);
  const kinds = new Map(all.map(c => [s(c.campaign_id), objectiveLabels[s(c.virtual_objective_type || c.objective_type)] ?? objectiveLabels[s(c.objective_type)] ?? "Campanha"]));
  return (items ?? all).map(r => { const row = toRow(f.level, r, undefined, kinds.get(s(r.campaign_id)) ?? "Campanha"), n = by.get(row.id); return n ? { ...row, ...n } : row; }).filter(r => r.id);
}
async function accountInfo(ctx: TikTokAdsContext) { return rows((await ctx.get("advertiser/info", { advertiser_id: undefined, advertiser_ids: [ctx.advertiserId], fields: ["name", "status", "rejection_reason", "currency", "timezone", "balance"] })).list)[0] ?? {}; }
export async function readAccount(ctx: TikTokAdsContext): Promise<Overview["account"]> {
  const a = await accountInfo(ctx); return { id: ctx.advertiserId, name: s(a.name) || ctx.advertiserName, status: s(a.status), reason: s(a.rejection_reason).slice(0, 300) || null, currency: s(a.currency) || "BRL", timezone: s(a.timezone), balance: a.balance === undefined || a.balance === null ? null : Number(a.balance) };
}
const byDay = (ctx: TikTokAdsContext, since: string, until: string) => ctx.list("report/integrated/get", { report_type: "BASIC", service_type: "AUCTION", data_level: "AUCTION_ADVERTISER", dimensions: ["advertiser_id", "stat_time_day"], metrics: metricNames, start_date: since, end_date: until, page_size: 1000 });
export async function readOverview(ctx: TikTokAdsContext, since: string, until: string): Promise<Overview> {
  const length = validDates(since, until);
  const [account, parts, before] = await Promise.all([readAccount(ctx), Promise.all(dayWindows(since, until).map(([a, b]) => byDay(ctx, a, b))),
    ctx.list("report/integrated/get", { report_type: "BASIC", service_type: "AUCTION", data_level: "AUCTION_ADVERTISER", dimensions: ["advertiser_id"], metrics: metricNames, start_date: shiftDay(since, -length), end_date: shiftDay(since, -1), page_size: 10 }).catch(() => [] as Body[])]);
  const found = new Map(parts.flat().map(r => [s(record(r.dimensions).stat_time_day).slice(0, 10), readNumbers(record(r.metrics))])), days: Overview["days"] = [];
  for (let d = since; d <= until; d = shiftDay(d, 1)) days.push({ date: d, metrics: found.get(d)?.metrics ?? emptyMetrics() });
  return { account, totals: sumMetrics(days.map(d => d.metrics)), video: sumVideo([...found.values()].map(n => n.video)), previous: before.length ? readNumbers(record(before[0].metrics)).metrics : emptyMetrics(), days };
}
export type Region = { id: string; name: string; level: string; parent: string | null };
/** Places TikTok accepts in Brazil for this account. */
export async function readRegions(ctx: TikTokAdsContext): Promise<Region[]> {
  return rows((await ctx.get("search/region", {})).region_list).filter(r => r.country_code === "BR").map(r => ({ id: s(r.region_id), name: s(r.region_name), level: s(r.region_level), parent: r.parent_id ? s(r.parent_id) : null })).filter(r => /^\d{1,20}$/.test(r.id));
}
export async function readBreakdown(ctx: TikTokAdsContext, by: Breakdown, since: string, until: string, campaignId?: string): Promise<{ label: string; metrics: Metrics }[]> {
  validDates(since, until); const id = campaignId ? "campaign_id" : "advertiser_id";
  const [list, regions] = await Promise.all([ctx.list("report/integrated/get", { report_type: "AUDIENCE", service_type: "AUCTION", data_level: campaignId ? "AUCTION_CAMPAIGN" : "AUCTION_ADVERTISER", dimensions: [id, by], metrics: ["spend", "impressions", "clicks", "conversion"], start_date: since, end_date: until, filtering: reportFilter(campaignId), page_size: 1000 }), by === "province_id" ? readRegions(ctx).catch(() => []) : []]);
  const names = new Map(regions.map(r => [r.id, r.name])), sums = new Map<string, Metrics>();
  for (const r of list) { const value = s(record(r.dimensions)[by]), label = names.get(value) ?? (by === "province_id" && /^\d+$/.test(value) ? "Outro lugar" : breakdownLabel(by, value)); sums.set(label, sumMetrics([sums.get(label) ?? emptyMetrics(), readNumbers(record(r.metrics)).metrics])); }
  return [...sums].map(([label, metrics]) => ({ label, metrics })).sort((a, b) => b.metrics.cost - a.metrics.cost || b.metrics.impressions - a.metrics.impressions);
}
/** What turning this campaign on can spend: its own budget, or the sum of the groups that are on. */
export async function campaignSpend(ctx: TikTokAdsContext, id: string) {
  const c = (await campaigns(ctx, [validId(id)]))[0]; if (!c) throw Error("Campanha não encontrada no TikTok.");
  const row = toRow("campaign", c, undefined, ""); if (row.daily || row.total) return { id: row.id, name: row.name, automation: row.automation, daily: row.daily ?? 0, total: row.total ?? 0, ended: row.ended, inGroups: false };
  const on = (await groups(ctx, { campaign_ids: [row.id] })).map(g => toRow("ad_group", g, undefined, "")).filter(g => g.status === "ENABLED" && !g.ended);
  return { id: row.id, name: row.name, automation: row.automation, daily: on.reduce((n, g) => n + (g.daily ?? 0), 0), total: on.reduce((n, g) => n + (g.total ?? 0), 0), ended: row.ended, inGroups: true };
}
export async function readItems(ctx: TikTokAdsContext, level: Level, ids: string[]): Promise<ManagerRow[]> {
  const list = ids.map(validId); if (!list.length) return [];
  if (level === "campaign") return (await campaigns(ctx, list)).map(r => toRow(level, r, undefined, ""));
  if (level === "ad_group") return (await groups(ctx, { adgroup_ids: list })).map(r => toRow(level, r, undefined, ""));
  const [common, smart] = await Promise.all([ctx.list("ad/get", { page_size: 100, filtering: { ad_ids: list } }).catch(() => [] as Body[]), ctx.list("smart_plus/ad/get", { page_size: 100, filtering: { smart_plus_ad_ids: list } }).catch(() => [] as Body[])]);
  return [...smart, ...common.filter(a => a.campaign_automation_type !== "UPGRADED_SMART_PLUS")].map(r => toRow(level, r, undefined, "")).filter(r => list.includes(r.id));
}
export const blockedAccount = (status: string) => accountState(status).tone === "bad";
