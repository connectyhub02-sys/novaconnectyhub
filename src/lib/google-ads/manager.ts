import "server-only";
import type { GoogleAdsContext, Row } from "./client";
import { adTypeLabels, emptyMetrics, labelColors, type CampaignLabel, matchLabel, metricFields, rates, readMetrics, reasonLabels, stateOf, sumMetrics, termAdvice, termMatchLabels, validDates, validId, type Level, type ManagerRow, type Metrics, type SearchTerm } from "./model";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), micro = (v: unknown) => Number(v) > 0 ? Number(v) / 1e6 : null;
const texts = (v: unknown) => Array.isArray(v) ? v.map(x => s((x as { text?: string })?.text)).filter(Boolean) : [];
const campaignFields = "campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type";
const attributes: Record<Level, (where: string) => string> = {
  campaign: w => `SELECT ${campaignFields}, campaign.primary_status, campaign.primary_status_reasons, campaign.serving_status, campaign.bidding_strategy_type, campaign.bidding_strategy, bidding_strategy.name, campaign.start_date_time, campaign.end_date_time, campaign_budget.id, campaign_budget.amount_micros, campaign_budget.explicitly_shared FROM campaign WHERE campaign.status != 'REMOVED'${w} ORDER BY campaign.id DESC LIMIT 500`,
  ad_group: w => `SELECT ${campaignFields}, ad_group.id, ad_group.name, ad_group.status, ad_group.primary_status, ad_group.primary_status_reasons, ad_group.effective_cpc_bid_micros FROM ad_group WHERE campaign.status != 'REMOVED' AND ad_group.status != 'REMOVED'${w} LIMIT 1000`,
  ad: w => `SELECT ${campaignFields}, ad_group.id, ad_group.name, ad_group_ad.ad.id, ad_group_ad.ad.name, ad_group_ad.ad.type, ad_group_ad.status, ad_group_ad.ad_strength, ad_group_ad.primary_status, ad_group_ad.primary_status_reasons, ad_group_ad.policy_summary.policy_topic_entries, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2, ad_group_ad.ad.responsive_display_ad.headlines, ad_group_ad.ad.responsive_display_ad.descriptions, ad_group_ad.ad.demand_gen_multi_asset_ad.headlines, ad_group_ad.ad.demand_gen_multi_asset_ad.descriptions FROM ad_group_ad WHERE campaign.status != 'REMOVED' AND ad_group.status != 'REMOVED' AND ad_group_ad.status != 'REMOVED'${w} LIMIT 1000`,
  keyword: w => `SELECT ${campaignFields}, ad_group.id, ad_group.name, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, ad_group_criterion.primary_status, ad_group_criterion.approval_status, ad_group_criterion.quality_info.quality_score, ad_group_criterion.effective_cpc_bid_micros, ad_group_criterion.cpc_bid_micros, ad_group_criterion.position_estimates.first_page_cpc_micros, ad_group_criterion.position_estimates.first_position_cpc_micros FROM ad_group_criterion WHERE ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND campaign.status != 'REMOVED' AND ad_group.status != 'REMOVED' AND ad_group_criterion.status != 'REMOVED'${w} LIMIT 2000`,
};
const sources: Record<Level, { from: string; id: string }> = {
  campaign: { from: "campaign", id: "campaign.id" }, ad_group: { from: "ad_group", id: "ad_group.id" }, ad: { from: "ad_group_ad", id: "ad_group.id, ad_group_ad.ad.id" }, keyword: { from: "keyword_view", id: "ad_group.id, ad_group_criterion.criterion_id" },
};
/** Ads and keywords are only unique inside their group, so their id carries both numbers: "group~item". */
function rowId(level: Level, r: Row) {
  const group = s(r.adGroup?.id);
  if (level === "campaign") return s(r.campaign?.id);
  if (level === "ad_group") return group;
  return `${group}~${level === "ad" ? s((r.adGroupAd?.ad as { id?: string })?.id) : s(r.adGroupCriterion?.criterionId)}`;
}
function toRow(level: Level, r: Row, metrics: Metrics, labels: CampaignLabel[] = []): ManagerRow {
  const c = r.campaign ?? {}, g = r.adGroup, a = r.adGroupAd, k = r.adGroupCriterion, b = r.campaignBudget, places = (k?.positionEstimates ?? {}) as { firstPageCpcMicros?: string; firstPositionCpcMicros?: string }, ad = (a?.ad ?? {}) as Record<string, unknown>;
  const own = (level === "campaign" ? c : level === "ad_group" ? g : level === "ad" ? a : k) ?? {}, ended = c.servingStatus === "ENDED";
  const topics = level === "ad" ? ((a?.policySummary as { policyTopicEntries?: { topic?: string }[] })?.policyTopicEntries ?? []).map(t => s(t.topic).replace(/_/g, " ").toLowerCase()).filter(Boolean) : [];
  const body = (ad.responsiveSearchAd ?? ad.responsiveDisplayAd ?? ad.demandGenMultiAssetAd ?? {}) as Record<string, unknown>, headlines = texts(body.headlines), kw = (k?.keyword ?? {}) as { text?: string; matchType?: string };
  const state = stateOf(s(own.status), s(own.primaryStatus), level === "campaign" && ended);
  return {
    level, id: rowId(level, r), status: own.status === "PAUSED" ? "PAUSED" : "ENABLED", state: level === "keyword" && k?.approvalStatus === "DISAPPROVED" ? { label: "Reprovada", tone: "bad" } : level === "ad" && state.label === "Não está rodando" && Array.isArray(a?.primaryStatusReasons) && a.primaryStatusReasons.includes("AD_GROUP_AD_DISAPPROVED") ? { label: "Reprovado", tone: "bad" } : state,
    reasons: [...reasonLabels(own.primaryStatusReasons), ...(topics.length ? [`Política: ${topics.join(", ")}`] : [])], kind: s(c.advertisingChannelType), campaignId: s(c.id), campaignName: s(c.name), adGroupId: g ? s(g.id) : null, adGroupName: g ? s(g.name) : null,
    name: level === "campaign" ? s(c.name) : level === "ad_group" ? s(g?.name) : level === "ad" ? headlines[0] || s(ad.name) || adTypeLabels[s(ad.type)] || "Anúncio" : s(kw.text),
    daily: level === "campaign" ? micro(b?.amountMicros) : null, budgetId: b?.id ? s(b.id) : null, sharedBudget: b?.explicitlyShared === true, bidding: c.biddingStrategyType ? s(c.biddingStrategyType) : null, ended, metrics,
    quality: level === "keyword" ? Number((k?.qualityInfo as { qualityScore?: number })?.qualityScore) || null : null, strength: level === "ad" ? s(a?.adStrength) || null : null, match: level === "keyword" ? matchLabel[s(kw.matchType)] ?? null : null,
    bid: level === "keyword" ? micro(k?.effectiveCpcBidMicros) : null, bidOwn: level === "keyword" && Number(k?.cpcBidMicros) > 0, firstPage: micro(places.firstPageCpcMicros), firstPosition: micro(places.firstPositionCpcMicros), portfolio: c.biddingStrategy ? s(r.biddingStrategy?.name) || "Compartilhada" : null,
    ad: level === "ad" ? { type: s(ad.type), headlines, descriptions: texts(body.descriptions), url: Array.isArray(ad.finalUrls) ? s(ad.finalUrls[0]) : "", path1: s(body.path1), path2: s(body.path2) } : null,
    endDate: c.endDateTime ? s(c.endDateTime).slice(0, 10) : null, startDate: c.startDateTime ? s(c.startDateTime).slice(0, 10) : null, labels,
  };
}
export type ManagerFilter = { level: Level; since: string; until: string; campaignId?: string; adGroupId?: string };
export async function readManager(ctx: GoogleAdsContext, f: ManagerFilter): Promise<ManagerRow[]> {
  const date = validDates(f.since, f.until), where = (f.campaignId ? ` AND campaign.id = ${validId(f.campaignId)}` : "") + (f.adGroupId && f.level !== "campaign" ? ` AND ad_group.id = ${validId(f.adGroupId)}` : ""), src = sources[f.level];
  const [items, numbers, tags] = await Promise.all([ctx.search(attributes[f.level](where)), ctx.search(`SELECT ${src.id}, ${metricFields} FROM ${src.from} WHERE ${date} AND metrics.impressions > 0${where}`),
    f.level === "campaign" ? ctx.search("SELECT campaign.id, label.id, label.name, label.text_label.background_color FROM campaign_label LIMIT 2000").catch(() => [] as Row[]) : []]);
  const by = new Map(numbers.map(r => [rowId(f.level, r), readMetrics(r.metrics)]));
  return items.map(r => toRow(f.level, r, by.get(rowId(f.level, r)) ?? emptyMetrics(), tags.filter(t => f.level === "campaign" && s(t.campaign?.id) === s(r.campaign?.id)).map(t => ({ id: s(t.label?.id), name: s(t.label?.name), color: s((t.label?.textLabel as { backgroundColor?: string })?.backgroundColor) || labelColors[0] }))));
}
export type Overview = {
  account: { id: string; name: string; status: string; currency: string; autoTagging: boolean; tracking: boolean; billing: "ready" | "missing" | "unknown"; optimization: number | null };
  totals: Metrics; previous: Metrics; days: { date: string; metrics: Metrics }[];
};
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export async function readOverview(ctx: GoogleAdsContext, since: string, until: string): Promise<Overview> {
  const date = validDates(since, until), length = Math.round((Date.parse(until) - Date.parse(since)) / 86400000) + 1, before = validDates(shift(since, -length), shift(since, -1));
  const [account, days, previous, billing] = await Promise.all([
    ctx.search("SELECT customer.id, customer.descriptive_name, customer.status, customer.currency_code, customer.auto_tagging_enabled, customer.optimization_score, customer.conversion_tracking_setting.conversion_tracking_status FROM customer LIMIT 1"),
    ctx.search(`SELECT segments.date, ${metricFields} FROM customer WHERE ${date} ORDER BY segments.date`), ctx.search(`SELECT ${metricFields} FROM customer WHERE ${before}`),
    ctx.search("SELECT billing_setup.status FROM billing_setup WHERE billing_setup.status = 'APPROVED' LIMIT 1").then(r => r.length ? "ready" as const : "missing" as const).catch(() => "unknown" as const),
  ]);
  const c = account[0]?.customer ?? {}, by = new Map(days.map(r => [s(r.segments?.date), readMetrics(r.metrics)]));
  return {
    account: { id: ctx.customerId, name: s(c.descriptiveName) || ctx.customerName, status: s(c.status), currency: s(c.currencyCode) || "BRL", autoTagging: c.autoTaggingEnabled === true, billing, optimization: Number(c.optimizationScore) > 0 ? Math.round(Number(c.optimizationScore) * 100) : null,
      tracking: !["", "NOT_CONVERSION_TRACKED", "UNKNOWN", "UNSPECIFIED"].includes(s((c.conversionTrackingSetting as { conversionTrackingStatus?: string })?.conversionTrackingStatus)) },
    totals: sumMetrics([...by.values()]), previous: sumMetrics(previous.map(r => readMetrics(r.metrics))), days: Array.from({ length }, (_, i) => shift(since, i)).map(d => ({ date: d, metrics: by.get(d) ?? emptyMetrics() })),
  };
}
export async function readTerms(ctx: GoogleAdsContext, since: string, until: string, campaignId?: string): Promise<SearchTerm[]> {
  const date = validDates(since, until), where = campaignId ? ` AND campaign.id = ${validId(campaignId)}` : "";
  const [search, pmax] = await Promise.all([
    ctx.search(`SELECT search_term_view.search_term, search_term_view.status, campaign.id, campaign.name, ad_group.id, segments.keyword.info.text, segments.search_term_match_type, ${metricFields} FROM search_term_view WHERE ${date}${where} ORDER BY metrics.cost_micros DESC LIMIT 1000`),
    ctx.search(`SELECT campaign_search_term_view.search_term, campaign.id, campaign.name, ${metricFields} FROM campaign_search_term_view WHERE ${date} AND campaign.advertising_channel_type = 'PERFORMANCE_MAX'${where} ORDER BY metrics.cost_micros DESC LIMIT 500`).catch(() => [] as Row[]),
  ]);
  const by = new Map<string, SearchTerm>();
  for (const r of [...search, ...pmax]) {
    const term = s(r.searchTermView?.searchTerm ?? r.campaignSearchTermView?.searchTerm); if (!term) continue;
    const key = `${r.campaign?.id}|${term}`, old = by.get(key), m = readMetrics(r.metrics), match = r.searchTermView ? termMatchLabels[s(r.segments?.searchTermMatchType)] : termMatchLabels.PERFORMANCE_MAX, info = (r.segments?.keyword as { info?: { text?: string } })?.info;
    if (old) { if (match && !old.matches.includes(match)) old.matches.push(match); old.metrics = sumMetrics([old.metrics, m]); if (r.searchTermView?.status && old.status === "NONE") old.status = s(r.searchTermView.status); }
    else by.set(key, { term, campaignId: s(r.campaign?.id), campaignName: s(r.campaign?.name), adGroupId: r.adGroup?.id ? s(r.adGroup.id) : null, status: s(r.searchTermView?.status) || "NONE", keyword: info?.text ?? null, matches: match ? [match] : [], metrics: m, advice: "watch" });
  }
  const all = [...by.values()], cpa = rates(sumMetrics(all.map(t => t.metrics))).cpa;
  return all.map(t => ({ ...t, advice: termAdvice(t.metrics, cpa, t.status) })).sort((a, b) => b.metrics.cost - a.metrics.cost);
}
/** Performance Max groups what people typed into subjects. Google does not tell the cost of each one. */
export type TermGroup = { id: string; name: string; campaign: string; impressions: number; clicks: number; conversions: number };
export async function readTermGroups(ctx: GoogleAdsContext, since: string, until: string): Promise<TermGroup[]> {
  const date = validDates(since, until), campaigns = await ctx.search(`SELECT campaign.id, campaign.name, metrics.impressions FROM campaign WHERE ${date} AND campaign.advertising_channel_type = 'PERFORMANCE_MAX' AND metrics.impressions > 0 ORDER BY metrics.impressions DESC LIMIT 10`);
  const lists = await Promise.all(campaigns.map(async c => (await ctx.search(`SELECT campaign_search_term_insight.id, campaign_search_term_insight.category_label, metrics.impressions, metrics.clicks, metrics.conversions FROM campaign_search_term_insight WHERE ${date} AND campaign_search_term_insight.campaign_id = ${validId(s(c.campaign?.id))} ORDER BY metrics.impressions DESC LIMIT 200`))
    .map(r => ({ id: `${c.campaign?.id}~${r.campaignSearchTermInsight?.id}`, name: s(r.campaignSearchTermInsight?.categoryLabel) || "Outras buscas", campaign: s(c.campaign?.name), impressions: Number(r.metrics?.impressions) || 0, clicks: Number(r.metrics?.clicks) || 0, conversions: Number(r.metrics?.conversions) || 0 }))));
  return lists.flat().sort((a, b) => b.impressions - a.impressions);
}
export type Breakdown = "device" | "hour" | "day" | "city" | "age" | "gender" | "network";
const breakdowns: Record<Breakdown, { from: string; field: string; path: (r: Row) => string }> = {
  device: { from: "campaign", field: "segments.device", path: r => s(r.segments?.device) }, hour: { from: "campaign", field: "segments.hour", path: r => s(r.segments?.hour) }, day: { from: "campaign", field: "segments.day_of_week", path: r => s(r.segments?.dayOfWeek) },
  network: { from: "campaign", field: "segments.ad_network_type", path: r => s(r.segments?.adNetworkType) }, city: { from: "geographic_view", field: "segments.geo_target_city", path: r => s(r.segments?.geoTargetCity) },
  age: { from: "age_range_view", field: "ad_group_criterion.age_range.type", path: r => s((r.adGroupCriterion?.ageRange as { type?: string })?.type) }, gender: { from: "gender_view", field: "ad_group_criterion.gender.type", path: r => s((r.adGroupCriterion?.gender as { type?: string })?.type) },
};
const names: Record<string, string> = { MOBILE: "Celular", DESKTOP: "Computador", TABLET: "Tablet", CONNECTED_TV: "TV", OTHER: "Outros", MONDAY: "Segunda", TUESDAY: "Terça", WEDNESDAY: "Quarta", THURSDAY: "Quinta", FRIDAY: "Sexta", SATURDAY: "Sábado", SUNDAY: "Domingo",
  SEARCH: "Pesquisa Google", SEARCH_PARTNERS: "Parceiros de pesquisa", CONTENT: "Sites e aplicativos", YOUTUBE: "YouTube", YOUTUBE_WATCH: "YouTube", MIXED: "Vários lugares", MAPS: "Google Maps", GMAIL: "Gmail", DISCOVER: "Discover", MALE: "Homens", FEMALE: "Mulheres", UNDETERMINED: "Não informado",
  AGE_RANGE_18_24: "18 a 24", AGE_RANGE_25_34: "25 a 34", AGE_RANGE_35_44: "35 a 44", AGE_RANGE_45_54: "45 a 54", AGE_RANGE_55_64: "55 a 64", AGE_RANGE_65_UP: "65 ou mais", AGE_RANGE_UNDETERMINED: "Não informado" };
export async function readBreakdown(ctx: GoogleAdsContext, by: Breakdown, since: string, until: string, campaignId?: string) {
  const b = breakdowns[by]; if (!b) throw Error("Detalhe inválido.");
  const rows = await ctx.search(`SELECT ${b.field}, ${metricFields} FROM ${b.from} WHERE ${validDates(since, until)} AND metrics.impressions > 0${campaignId ? ` AND campaign.id = ${validId(campaignId)}` : ""}`), sum = new Map<string, Metrics>();
  for (const r of rows) { const key = b.path(r) || "Não informado"; sum.set(key, sumMetrics([sum.get(key) ?? emptyMetrics(), readMetrics(r.metrics)])); }
  let label = (k: string) => by === "hour" ? `${k}h` : names[k] ?? k;
  if (by === "city" && sum.size) {
    const top = [...sum].filter(([k]) => /^geoTargetConstants\/\d+$/.test(k)).sort((a, z) => z[1].cost - a[1].cost).slice(0, 100).map(([k]) => k);
    const found = top.length ? await ctx.search(`SELECT geo_target_constant.resource_name, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.resource_name IN (${top.map(t => `'${t}'`).join(", ")})`) : [];
    const cities = new Map(found.map(r => [s(r.geoTargetConstant?.resourceName), s(r.geoTargetConstant?.name)])); label = k => cities.get(k) ?? "Outras cidades";
  }
  const week = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  return [...sum].map(([key, metrics]) => ({ key, label: label(key), metrics })).sort((a, z) => by === "hour" ? Number(a.key) - Number(z.key) : by === "day" ? week.indexOf(a.key) - week.indexOf(z.key) : z.metrics.cost - a.metrics.cost).slice(0, 100);
}
