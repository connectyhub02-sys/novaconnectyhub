import "server-only";
import { auditGoogleAds, type GoogleAdsContext, type MutateOperation } from "./client";
import { resolvePlaces } from "./places";
import { listCreatives } from "./creatives";
import { interestName } from "./interests";
import { audienceCriteria, cleanKeyword, dayNames, micros, normalizePlan, placeCriteria, sharedStrategyType, textProblem, weekDays, type AdGroupPlan, type Bidding, type CampaignPlan, type MatchType } from "./plan";
import { validId, type Level } from "./model";
import { findStrategy } from "./strategies";
import { cleanSuffix, suffixProblem } from "./tracking-model";
import { todayIn } from "@/lib/meta/date-presets";

const s = (v: unknown) => v === undefined || v === null ? "" : String(v), quote = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
const pair = (id: string) => { const [g, i, extra] = String(id).split("~"); if (extra !== undefined) throw Error("Item inválido."); return `${validId(g)}~${validId(i)}`; };
const resources: Record<Level, { operation: string; path: (ctx: GoogleAdsContext, id: string) => string }> = {
  campaign: { operation: "campaignOperation", path: (c, id) => c.path(`campaigns/${validId(id)}`) }, ad_group: { operation: "adGroupOperation", path: (c, id) => c.path(`adGroups/${validId(id)}`) },
  ad: { operation: "adGroupAdOperation", path: (c, id) => c.path(`adGroupAds/${pair(id)}`) }, keyword: { operation: "adGroupCriterionOperation", path: (c, id) => c.path(`adGroupCriteria/${pair(id)}`) },
};
export const isLevel = (v: unknown): v is Level => typeof v === "string" && Object.hasOwn(resources, v);
const update = (operation: string, resourceName: string, fields: Record<string, unknown>, updateMask = Object.keys(fields).join(",")): MutateOperation => ({ [operation]: { updateMask, update: { resourceName, ...fields } } });

export async function campaignSpend(ctx: GoogleAdsContext, id: string) {
  const r = (await ctx.search(`SELECT campaign.id, campaign.name, campaign.status, campaign.serving_status, campaign.advertising_channel_type, campaign_budget.id, campaign_budget.amount_micros, campaign_budget.explicitly_shared, campaign_budget.period FROM campaign WHERE campaign.id = ${validId(id)} AND campaign.status != 'REMOVED' LIMIT 1`))[0];
  if (!r) throw Error("Campanha não encontrada no Google.");
  return { id: s(r.campaign.id), name: s(r.campaign.name), status: s(r.campaign.status), ended: r.campaign.servingStatus === "ENDED", kind: s(r.campaign.advertisingChannelType), budgetId: s(r.campaignBudget?.id), daily: (Number(r.campaignBudget?.amountMicros) || 0) / 1e6, shared: r.campaignBudget?.explicitlyShared === true };
}
/** Turning a campaign on starts spending, so the exact daily budget read from Google must be confirmed. */
export async function setStatus(ctx: GoogleAdsContext, actorId: string | null, level: Level, ids: string[], status: "ENABLED" | "PAUSED", confirmed?: Record<string, number>, reason?: string) {
  const list = [...new Set(ids)].slice(0, 100); if (!list.length) throw Error("Escolha pelo menos um item.");
  if (level === "campaign" && status === "ENABLED") for (const id of list) {
    const c = await campaignSpend(ctx, id);
    if (c.ended) throw Error(`"${c.name}" já terminou. Duplique para anunciar de novo.`);
    if (confirmed?.[id] === undefined || Math.abs(confirmed[id] - c.daily) > 0.001) throw Error(`Confirme a verba por dia de "${c.name}" antes de ativar.`);
  }
  await ctx.mutate(list.map(id => update(resources[level].operation, resources[level].path(ctx, id), { status })));
  await auditGoogleAds(ctx, actorId, status === "ENABLED" ? "enable" : "pause", { level, ids: list, ...(reason ? { reason } : {}) });
  return { ok: true };
}
/** Google keeps the history of removed items, but they can never run again. */
export async function removeItems(ctx: GoogleAdsContext, actorId: string, level: Level, ids: string[], confirmed: boolean) {
  if (!confirmed) throw Error("Confirme a remoção. No Google ela não pode ser desfeita.");
  const list = [...new Set(ids)].slice(0, 50); if (!list.length) throw Error("Escolha pelo menos um item.");
  await ctx.mutate(list.map(id => ({ [resources[level].operation]: { remove: resources[level].path(ctx, id) as unknown as Record<string, unknown> } }) as MutateOperation));
  await auditGoogleAds(ctx, actorId, "remove", { level, ids: list });
  return { ok: true };
}
export async function changeBudget(ctx: GoogleAdsContext, actorId: string | null, campaignId: string, daily: number, confirmedDaily: number, reason?: string) {
  const c = await campaignSpend(ctx, campaignId);
  if (!(daily >= 1 && daily <= 100000)) throw Error("Informe uma verba por dia entre R$ 1 e R$ 100.000.");
  if (Math.abs(confirmedDaily - daily) > 0.001) throw Error("Confirme a nova verba por dia.");
  if (c.shared) throw Error("Esta campanha divide a verba com outras. Mude a verba compartilhada no Google Ads.");
  await ctx.mutate([update("campaignBudgetOperation", ctx.path(`campaignBudgets/${validId(c.budgetId)}`), { amountMicros: micros(daily) })]);
  await auditGoogleAds(ctx, actorId, "budget", { campaign_id: c.id, name: c.name, from: c.daily, to: daily, ...(reason ? { reason } : {}) });
  return { ok: true, from: c.daily, to: daily };
}
export async function renameItem(ctx: GoogleAdsContext, actorId: string, level: "campaign" | "ad_group", id: string, raw: string) {
  const name = raw.replace(/\s+/g, " ").trim().slice(0, 200); if (name.length < 2) throw Error("Informe um nome.");
  await ctx.mutate([update(resources[level].operation, resources[level].path(ctx, id), { name })]);
  await auditGoogleAds(ctx, actorId, "rename", { level, ids: [id], name });
  return { ok: true };
}

type Asset = { type: string; text: string; status: string; path: string; image: string | null };
export type CampaignSettings = { id: string; name: string; kind: string; daily: number; bidding: Bidding | "OTHER"; maxCpc: number | null; targetCpa: number | null; targetRoas: number | null; strategy: { id: string; name: string } | null; endDate: string | null; startDate: string | null; started: boolean; urlSuffix: string; country: boolean; places: { id: string; label: string; exclude: boolean }[]; negatives: { id: string; text: string }[]; schedule: string[]; hours: CampaignPlan["schedule"]; devices: Record<DeviceType, number>; audiences: { lists: string[]; interests: string[]; only: boolean }; assets: Asset[]; aiMax: boolean };
/** Percent over the normal bid: 0 = normal, -100 = never shown there. */
export const deviceTypes = ["MOBILE", "DESKTOP", "TABLET"] as const;
export type DeviceType = typeof deviceTypes[number];
const constants = async (ctx: GoogleAdsContext, ids: string[]) => ids.length ? new Map((await ctx.search(`SELECT geo_target_constant.resource_name, geo_target_constant.name, geo_target_constant.target_type FROM geo_target_constant WHERE geo_target_constant.resource_name IN (${ids.map(i => `'${quote(i)}'`).join(", ")})`)).map(r => [s(r.geoTargetConstant?.resourceName), s(r.geoTargetConstant?.name)])) : new Map<string, string>();
const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
type Criterion = { criterionId?: string; negative?: boolean; type?: string; location?: { geoTargetConstant?: string }; proximity?: { radius?: number; geoPoint?: { latitudeInMicroDegrees?: number; longitudeInMicroDegrees?: number } }; keyword?: { text?: string; matchType?: string }; adSchedule?: { dayOfWeek?: string; startHour?: number; endHour?: number }; device?: { type?: string }; bidModifier?: number; userList?: { userList?: string }; userInterest?: { userInterestCategory?: string } };

async function readCampaign(ctx: GoogleAdsContext, id: string) {
  const [head, criteria] = await Promise.all([
    ctx.search(`SELECT campaign.id, campaign.name, campaign.advertising_channel_type, campaign.bidding_strategy_type, campaign.bidding_strategy, bidding_strategy.name, campaign.start_date_time, campaign.end_date_time, campaign.final_url_suffix, campaign.ai_max_setting.enable_ai_max, campaign.targeting_setting.target_restrictions, campaign.target_spend.cpc_bid_ceiling_micros, campaign.maximize_conversions.target_cpa_micros, campaign.maximize_conversion_value.target_roas, campaign_budget.amount_micros FROM campaign WHERE campaign.id = ${validId(id)} LIMIT 1`),
    ctx.search(`SELECT campaign_criterion.criterion_id, campaign_criterion.negative, campaign_criterion.type, campaign_criterion.location.geo_target_constant, campaign_criterion.proximity.radius, campaign_criterion.proximity.geo_point.latitude_in_micro_degrees, campaign_criterion.proximity.geo_point.longitude_in_micro_degrees, campaign_criterion.keyword.text, campaign_criterion.keyword.match_type, campaign_criterion.ad_schedule.day_of_week, campaign_criterion.ad_schedule.start_hour, campaign_criterion.ad_schedule.end_hour, campaign_criterion.device.type, campaign_criterion.bid_modifier, campaign_criterion.user_list.user_list, campaign_criterion.user_interest.user_interest_category FROM campaign_criterion WHERE campaign.id = ${validId(id)} AND campaign_criterion.type IN ('LOCATION', 'PROXIMITY', 'KEYWORD', 'AD_SCHEDULE', 'DEVICE', 'USER_LIST', 'USER_INTEREST') AND campaign_criterion.status != 'REMOVED' LIMIT 1000`),
  ]);
  if (!head[0]) throw Error("Campanha não encontrada no Google.");
  const c = head[0].campaign, list = criteria.map(r => r.campaignCriterion as unknown as Criterion), type = s(c.biddingStrategyType), shared = c.biddingStrategy ? { id: s(c.biddingStrategy).split("/").pop() ?? "", name: s(head[0].biddingStrategy?.name) || "Estratégia compartilhada" } : null;
  const spend = c.targetSpend as { cpcBidCeilingMicros?: string } | undefined, conv = c.maximizeConversions as { targetCpaMicros?: string } | undefined, value = c.maximizeConversionValue as { targetRoas?: number } | undefined;
  return { c, list, strategy: shared, daily: (Number(head[0].campaignBudget?.amountMicros) || 0) / 1e6, bidding: (type === "TARGET_SPEND" ? "CLICKS" : type === "MAXIMIZE_CONVERSIONS" || (shared && type === "TARGET_CPA") ? "CONVERSIONS" : type === "MAXIMIZE_CONVERSION_VALUE" || (shared && type === "TARGET_ROAS") ? "VALUE" : "OTHER") as Bidding | "OTHER",
    maxCpc: Number(spend?.cpcBidCeilingMicros) / 1e6 || null, targetCpa: Number(conv?.targetCpaMicros) / 1e6 || null, targetRoas: Number(value?.targetRoas) || null };
}
const last = (v: unknown) => s(v).split("/").pop() ?? "";
type Restriction = { targetingDimension?: string; bidOnly?: boolean };
const restrictions = (c: Record<string, unknown>) => ((c.targetingSetting as { targetRestrictions?: Restriction[] })?.targetRestrictions ?? []);
const percentOf = (c?: Criterion) => c?.bidModifier === undefined || c.bidModifier === null ? 0 : Math.round((Number(c.bidModifier) - 1) * 100);
/** One period per group of days with the same hours, as the screen edits it. */
export function groupHours(list: { day: number; start: number; end: number }[]): CampaignPlan["schedule"] {
  const by = new Map<string, number[]>(); for (const x of list) by.set(`${x.start}-${x.end}`, [...(by.get(`${x.start}-${x.end}`) ?? []), x.day]);
  return [...by].map(([k, d]) => ({ days: [...new Set(d)].sort(), start: Number(k.split("-")[0]), end: Number(k.split("-")[1]) }));
}
const scheduleOf = (list: Criterion[]) => groupHours(list.filter(c => c.adSchedule).map(c => ({ day: days.indexOf(s(c.adSchedule?.dayOfWeek)), start: c.adSchedule?.startHour ?? 0, end: c.adSchedule?.endHour ?? 24 })));
const audiencesOf = (r: { c: Record<string, unknown>; list: Criterion[] }) => ({ audiences: r.list.filter(c => c.userList && !c.negative).map(c => last(c.userList?.userList)), interests: r.list.filter(c => c.userInterest && !c.negative).map(c => last(c.userInterest?.userInterestCategory)), audienceOnly: restrictions(r.c).some(x => x.targetingDimension === "AUDIENCE" && x.bidOnly !== true) });
const startOf = (c: Record<string, unknown>) => c.startDateTime ? s(c.startDateTime).slice(0, 10) : null;
export async function campaignSettings(ctx: GoogleAdsContext, id: string): Promise<CampaignSettings> {
  const [r, assets] = await Promise.all([readCampaign(ctx, id), ctx.search(`SELECT campaign.id, campaign_asset.resource_name, campaign_asset.field_type, campaign_asset.status, asset.sitelink_asset.link_text, asset.callout_asset.callout_text, asset.call_asset.phone_number, asset.business_message_asset.whatsapp_info.phone_number, asset.lead_form_asset.headline, asset.structured_snippet_asset.values, asset.promotion_asset.promotion_target, asset.price_asset.price_offerings, asset.image_asset.full_size.url FROM campaign_asset WHERE campaign.id = ${validId(id)} AND campaign_asset.status != 'REMOVED' LIMIT 200`)]);
  const names = await constants(ctx, r.list.map(c => c.location?.geoTargetConstant ?? "").filter(Boolean));
  const places = r.list.filter(c => c.location || c.proximity).map(c => ({ id: s(c.criterionId), exclude: c.negative === true, label: c.location ? names.get(s(c.location.geoTargetConstant)) ?? "Lugar" : `Raio de ${c.proximity?.radius} km no mapa` }));
  return { id, name: s(r.c.name), kind: s(r.c.advertisingChannelType), daily: r.daily, bidding: r.bidding, maxCpc: r.maxCpc, targetCpa: r.targetCpa, targetRoas: r.targetRoas, strategy: r.strategy, endDate: r.c.endDateTime ? s(r.c.endDateTime).slice(0, 10) : null, startDate: startOf(r.c), started: (startOf(r.c) ?? "") <= todayIn(), urlSuffix: s(r.c.finalUrlSuffix), aiMax: (r.c.aiMaxSetting as { enableAiMax?: boolean })?.enableAiMax === true,
    country: r.list.some(c => c.location?.geoTargetConstant === "geoTargetConstants/2076" && !c.negative), places, negatives: r.list.filter(c => c.keyword && c.negative).map(c => ({ id: s(c.criterionId), text: s(c.keyword?.text) })),
    schedule: r.list.filter(c => c.adSchedule).map(c => `${weekDays[days.indexOf(s(c.adSchedule?.dayOfWeek))] ?? ""} ${c.adSchedule?.startHour ?? 0}h às ${c.adSchedule?.endHour ?? 24}h`),
    hours: scheduleOf(r.list),
    devices: Object.fromEntries(deviceTypes.map(d => [d, percentOf(r.list.find(c => c.device?.type === d))])) as Record<DeviceType, number>,
    audiences: { lists: r.list.filter(c => c.userList && !c.negative).map(c => last(c.userList?.userList)), interests: r.list.filter(c => c.userInterest && !c.negative).map(c => last(c.userInterest?.userInterestCategory)), only: restrictions(r.c).some(x => x.targetingDimension === "AUDIENCE" && x.bidOnly !== true) },
    assets: assets.map(a => { const x = a.asset ?? {}, t = (k: string, f: string) => s((x[k] as Record<string, unknown>)?.[f]); return { type: s(a.campaignAsset?.fieldType), status: s(a.campaignAsset?.status), path: s(a.campaignAsset?.resourceName), image: s((x.imageAsset as { fullSize?: { url?: string } })?.fullSize?.url) || null,
      text: t("sitelinkAsset", "linkText") || t("calloutAsset", "calloutText") || t("callAsset", "phoneNumber") || s((x.businessMessageAsset as { whatsappInfo?: { phoneNumber?: string } })?.whatsappInfo?.phoneNumber) || t("leadFormAsset", "headline") || ((x.structuredSnippetAsset as { values?: string[] })?.values ?? []).join(", ") || t("promotionAsset", "promotionTarget") || ((x.priceAsset as { priceOfferings?: { header?: string }[] })?.priceOfferings ?? []).map(o => s(o.header)).join(", ") }; }) };
}
/** The bidding goal of a campaign, or null when nothing was asked. Also used by the version B of a test. */
export async function biddingOperation(ctx: GoogleAdsContext, path: string, kind: string, raw: Record<string, unknown>): Promise<MutateOperation | null> {
  if (raw.bidding !== "CLICKS" && raw.bidding !== "CONVERSIONS" && raw.bidding !== "VALUE") return null;
  if (raw.bidding === "CLICKS" && kind === "PERFORMANCE_MAX") throw Error("Performance Max só trabalha por conversões ou valor de vendas.");
  const n = (v: unknown) => Number(v) > 0 ? Number(v) : null, cpc = n(raw.maxCpc), cpa = n(raw.targetCpa), roas = n(raw.targetRoas);
  if (raw.strategyId) {
    const type = sharedStrategyType(kind, raw.bidding), shared = await findStrategy(ctx, s(raw.strategyId));
    if (!type) throw Error("Este tipo de campanha não aceita estratégia compartilhada."); if (shared.type !== type) throw Error("Esta estratégia é de outro objetivo.");
    return update("campaignOperation", path, { biddingStrategy: ctx.path(`biddingStrategies/${shared.id}`) });
  }
  return raw.bidding === "CLICKS" ? update("campaignOperation", path, { targetSpend: cpc ? { cpcBidCeilingMicros: micros(cpc) } : {} }, "targetSpend.cpcBidCeilingMicros")
    : raw.bidding === "CONVERSIONS" ? update("campaignOperation", path, { maximizeConversions: cpa ? { targetCpaMicros: micros(cpa) } : {} }, "maximizeConversions.targetCpaMicros") : update("campaignOperation", path, { maximizeConversionValue: roas ? { targetRoas: roas } : {} }, "maximizeConversionValue.targetRoas");
}
/** Bidding, dates, hours, devices, audiences, places and blocked words of a campaign that already exists. */
export async function editCampaign(ctx: GoogleAdsContext, actorId: string, id: string, raw: Record<string, unknown>) {
  const path = ctx.path(`campaigns/${validId(id)}`), ops: MutateOperation[] = [], changed: string[] = [], current = await readCampaign(ctx, id), kind = s(current.c.advertisingChannelType);
  const bid = await biddingOperation(ctx, path, kind, raw); if (bid) { ops.push(bid); changed.push("lance"); }
  if (typeof raw.startDate === "string") {
    const today = todayIn(), end = typeof raw.endDate === "string" ? raw.endDate : raw.endDate === null ? "" : s(current.c.endDateTime).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.startDate) || raw.startDate < today) throw Error("Escolha uma data de início a partir de hoje.");
    if ((startOf(current.c) ?? "") <= today) throw Error("Esta campanha já começou. Para parar por um tempo, use Pausar.");
    if (end && end < raw.startDate) throw Error("O início precisa ser antes do término.");
    ops.push(update("campaignOperation", path, { startDateTime: `${raw.startDate} 00:00:00` })); changed.push("início");
  }
  if (typeof raw.urlSuffix === "string") {
    const suffix = cleanSuffix(raw.urlSuffix), problem = suffixProblem(suffix); if (problem) throw Error(problem);
    ops.push(update("campaignOperation", path, suffix ? { finalUrlSuffix: suffix } : {}, "finalUrlSuffix")); changed.push("códigos nos links");
  }
  if (typeof raw.endDate === "string" || raw.endDate === null) {
    if (raw.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(raw.endDate)) throw Error("Data de término inválida.");
    ops.push(raw.endDate ? update("campaignOperation", path, { endDateTime: `${raw.endDate} 23:59:59` }) : update("campaignOperation", path, {}, "endDateTime")); changed.push("término");
  }
  if (Array.isArray(raw.geo) || raw.country === true) {
    if (kind === "DEMAND_GEN") throw Error("Em Geração de demanda, duplique a campanha para mudar os lugares.");
    const base = normalizePlan({ country: raw.country === true, geo: raw.geo }); if (!base.country && !base.geo.some(g => !g.exclude)) throw Error("Escolha onde anunciar.");
    const { plan, geoTargets } = await resolvePlaces(ctx, base);
    for (const c of current.list.filter(c => c.location || c.proximity)) ops.push({ campaignCriterionOperation: { remove: ctx.path(`campaignCriteria/${id}~${s(c.criterionId)}`) as unknown as Record<string, unknown> } });
    for (const c of placeCriteria(plan, geoTargets)) ops.push({ campaignCriterionOperation: { create: { campaign: path, ...c } } });
    changed.push("lugares");
  }
  const drop = (c: Criterion) => ops.push({ campaignCriterionOperation: { remove: ctx.path(`campaignCriteria/${id}~${s(c.criterionId)}`) as unknown as Record<string, unknown> } });
  if (Array.isArray(raw.schedule)) {
    const wanted = normalizePlan({ schedule: raw.schedule }).schedule; if (raw.schedule.length && !wanted.length) throw Error("Escolha pelo menos um dia e um horário.");
    const slots = wanted.flatMap(x => x.days.map(d => ({ d, start: x.start, end: x.end })));
    if (slots.some((x, i) => slots.some((y, j) => i !== j && x.d === y.d && x.start < y.end && y.start < x.end))) throw Error("Dois horários se cruzam no mesmo dia. Ajuste antes de salvar.");
    current.list.filter(c => c.adSchedule).forEach(drop);
    for (const x of slots) ops.push({ campaignCriterionOperation: { create: { campaign: path, adSchedule: { dayOfWeek: dayNames[x.d], startHour: x.start, startMinute: "ZERO", endHour: x.end, endMinute: "ZERO" } } } });
    changed.push("horário");
  }
  if (raw.devices && typeof raw.devices === "object") {
    const want = raw.devices as Record<string, unknown>, value = (d: DeviceType) => { const n = Math.round(Number(want[d])); return n <= -100 ? -100 : Number.isFinite(n) ? Math.max(-90, Math.min(900, n)) : 0; };
    if (deviceTypes.every(d => value(d) === -100)) throw Error("Deixe pelo menos um aparelho ligado.");
    for (const d of deviceTypes) {
      const have = current.list.find(c => c.device?.type === d), v = value(d); if (v === percentOf(have)) continue;
      if (v !== 0 && v !== -100 && (kind === "PERFORMANCE_MAX" || kind === "DEMAND_GEN")) throw Error("Neste tipo de campanha só dá para ligar ou desligar o aparelho.");
      const bidModifier = v === -100 ? 0 : 1 + v / 100;
      ops.push(have ? update("campaignCriterionOperation", ctx.path(`campaignCriteria/${id}~${s(have.criterionId)}`), { bidModifier }) : { campaignCriterionOperation: { create: { campaign: path, device: { type: d }, bidModifier } } });
    }
    changed.push("aparelhos");
  }
  if (raw.audiences && typeof raw.audiences === "object") {
    if (kind !== "SEARCH") throw Error("Neste tipo de campanha, para mudar o público use Duplicar.");
    const w = raw.audiences as Record<string, unknown>, p = normalizePlan({ kind: "SEARCH", audiences: w.lists, interests: w.interests }), only = w.only === true && p.audiences.length + p.interests.length > 0;
    const have = current.list.filter(c => (c.userList || c.userInterest) && !c.negative), key = (c: Criterion) => c.userList ? `l${last(c.userList.userList)}` : `i${last(c.userInterest?.userInterestCategory)}`, wanted = new Set([...p.audiences.map(i => `l${i}`), ...p.interests.map(i => `i${i}`)]), known = new Set(have.map(key));
    have.filter(c => !wanted.has(key(c))).forEach(drop);
    for (const c of audienceCriteria(ctx.path("").replace(/\/$/, ""), p.audiences.filter(i => !known.has(`l${i}`)), p.interests.filter(i => !known.has(`i${i}`)))) ops.push({ campaignCriterionOperation: { create: { campaign: path, ...c } } });
    ops.push(update("campaignOperation", path, { targetingSetting: { targetRestrictions: [...restrictions(current.c).filter(x => x.targetingDimension !== "AUDIENCE"), { targetingDimension: "AUDIENCE", bidOnly: !only }] } }, "targetingSetting.targetRestrictions"));
    changed.push(p.interests.length ? `público: ${p.interests.slice(0, 3).map(interestName).join(", ")}` : "público");
  }
  if (!ops.length) throw Error("Nada para mudar.");
  await ctx.mutate(ops); await auditGoogleAds(ctx, actorId, "settings", { campaign_id: id, name: s(current.c.name), changed });
  return { ok: true };
}
export async function addNegatives(ctx: GoogleAdsContext, actorId: string | null, campaignId: string, words: string[], match: "PHRASE" | "EXACT" = "PHRASE", reason?: string) {
  const list = [...new Set(words.map(cleanKeyword).filter(w => w && w.length <= 80 && w.split(" ").length <= 10))].slice(0, 200); if (!list.length) throw Error("Informe pelo menos uma palavra para bloquear.");
  const have = new Set((await readCampaign(ctx, campaignId)).list.filter(c => c.keyword && c.negative).map(c => s(c.keyword?.text).toLowerCase())), fresh = list.filter(w => !have.has(w));
  if (fresh.length) await ctx.mutate(fresh.map(text => ({ campaignCriterionOperation: { create: { campaign: ctx.path(`campaigns/${validId(campaignId)}`), negative: true, keyword: { text, matchType: match } } } })));
  await auditGoogleAds(ctx, actorId, "block_terms", { campaign_id: campaignId, words: fresh, ...(reason ? { reason } : {}) });
  return { ok: true, blocked: fresh.length, already: list.length - fresh.length };
}
export async function removeNegatives(ctx: GoogleAdsContext, actorId: string, campaignId: string, ids: string[]) {
  const list = [...new Set(ids.map(validId))].slice(0, 200); if (!list.length) throw Error("Escolha pelo menos uma palavra.");
  await ctx.mutate(list.map(i => ({ campaignCriterionOperation: { remove: ctx.path(`campaignCriteria/${validId(campaignId)}~${i}`) as unknown as Record<string, unknown> } })));
  await auditGoogleAds(ctx, actorId, "unblock_terms", { campaign_id: campaignId, ids: list });
  return { ok: true };
}
export async function addKeywords(ctx: GoogleAdsContext, actorId: string, adGroupId: string, items: { text: string; match: MatchType }[]) {
  const list = items.map(k => ({ text: cleanKeyword(k.text), match: k.match === "EXACT" || k.match === "BROAD" ? k.match : "PHRASE" })).filter(k => k.text && k.text.length <= 80 && k.text.split(" ").length <= 10).slice(0, 100); if (!list.length) throw Error("Escreva pelo menos uma palavra-chave.");
  const group = ctx.path(`adGroups/${validId(adGroupId)}`), have = new Set((await ctx.search(`SELECT ad_group.id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type FROM ad_group_criterion WHERE ad_group.id = ${validId(adGroupId)} AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED'`))
    .map(r => { const k = r.adGroupCriterion?.keyword as { text?: string; matchType?: string }; return `${s(k?.text).toLowerCase()}|${k?.matchType}`; })), fresh = list.filter(k => !have.has(`${k.text}|${k.match}`));
  if (fresh.length) await ctx.mutate(fresh.map(k => ({ adGroupCriterionOperation: { create: { adGroup: group, status: "ENABLED", keyword: { text: k.text, matchType: k.match } } } })));
  await auditGoogleAds(ctx, actorId, "add_keywords", { ad_group_id: adGroupId, keywords: fresh });
  return { ok: true, added: fresh.length, already: list.length - fresh.length };
}
export async function keywordBid(ctx: GoogleAdsContext, actorId: string, id: string, bid: number) {
  if (!(bid >= 0.01 && bid <= 1000)) throw Error("Informe um lance entre R$ 0,01 e R$ 1.000.");
  await ctx.mutate([update("adGroupCriterionOperation", resources.keyword.path(ctx, id), { cpcBidMicros: micros(bid) })]); await auditGoogleAds(ctx, actorId, "bid", { level: "keyword", ids: [id], bid });
  return { ok: true };
}
const adProblems = (g: Pick<AdGroupPlan, "headlines" | "descriptions">) => g.headlines.length < 3 ? "Escreva pelo menos 3 títulos." : g.descriptions.length < 2 ? "Escreva pelo menos 2 descrições." : g.headlines.map(t => textProblem(t, 30, "Título", true)).concat(g.descriptions.map(t => textProblem(t, 90, "Descrição"))).find(Boolean) ?? null;
const searchAd = (g: AdGroupPlan, url: string) => ({ finalUrls: [url], responsiveSearchAd: { headlines: g.headlines.map(text => ({ text })), descriptions: g.descriptions.map(text => ({ text })), ...(g.path1 ? { path1: g.path1 } : {}), ...(g.path1 && g.path2 ? { path2: g.path2 } : {}) } });
/** Edits a search ad in place (Google reviews it again) or adds another one to the same group. */
export async function saveSearchAd(ctx: GoogleAdsContext, actorId: string, target: { adId?: string; adGroupId?: string }, raw: Record<string, unknown>) {
  const plan = normalizePlan({ url: raw.url, groups: [{ ...raw, name: "anúncio" }] }), g = plan.groups[0], problem = adProblems(g) ?? (plan.url ? null : "Informe a página de destino."); if (problem) throw Error(problem);
  if (target.adId) { const [, ad] = pair(target.adId).split("~"); await ctx.mutate([update("adOperation", ctx.path(`ads/${ad}`), searchAd(g, plan.url), "finalUrls,responsiveSearchAd.headlines,responsiveSearchAd.descriptions,responsiveSearchAd.path1,responsiveSearchAd.path2")]); }
  else await ctx.mutate([{ adGroupAdOperation: { create: { adGroup: ctx.path(`adGroups/${validId(target.adGroupId)}`), status: "ENABLED", ad: searchAd(g, plan.url) } } }]);
  await auditGoogleAds(ctx, actorId, target.adId ? "edit_ad" : "add_ad", { level: "ad", ids: [target.adId ?? target.adGroupId], headlines: g.headlines });
  return { ok: true };
}
/** Adds a group with its keywords and one ad to an existing search campaign. */
export async function addGroup(ctx: GoogleAdsContext, actorId: string, campaignId: string, raw: Record<string, unknown>) {
  const plan = normalizePlan({ url: raw.url, groups: [raw] }), g = plan.groups[0], problem = !g?.keywords.length ? "Escolha pelo menos uma palavra-chave." : adProblems(g) ?? (plan.url ? null : "Informe a página de destino."); if (problem) throw Error(problem);
  const group = ctx.path("adGroups/-1");
  await ctx.mutate([{ adGroupOperation: { create: { resourceName: group, name: g.name, campaign: ctx.path(`campaigns/${validId(campaignId)}`), type: "SEARCH_STANDARD", status: "ENABLED" } } },
    ...g.keywords.map(k => ({ adGroupCriterionOperation: { create: { adGroup: group, status: "ENABLED", keyword: { text: k.text, matchType: k.match } } } })), { adGroupAdOperation: { create: { adGroup: group, status: "ENABLED", ad: searchAd(g, plan.url) } } }]);
  await auditGoogleAds(ctx, actorId, "add_group", { campaign_id: campaignId, name: g.name });
  return { ok: true };
}
/** Turns a campaign of the account into an editable plan. Used by "Duplicar": nothing is created until it is published. */
export async function campaignAsPlan(ctx: GoogleAdsContext, id: string): Promise<{ plan: CampaignPlan; notes: string[] }> {
  const stored = await ctx.client.from("google_ads_campaigns").select("plan").eq("organization_id", ctx.organizationId).eq("google_campaign_id", validId(id)).maybeSingle(), r = await readCampaign(ctx, id), kind = s(r.c.advertisingChannelType), notes: string[] = [];
  const name = `${s(r.c.name).replace(/ · [0-9a-f]{8}$/, "").replace(/ \(cópia\)$/, "")} (cópia)`;
  if (kind !== "SEARCH") {
    // The texts may have been edited after publishing: the copy starts from what is running today.
    const now = stored.data && kind !== "SHOPPING" ? (await listCreatives(ctx, id))[0] : null;
    if (now) notes.push("Textos, vídeos e página vieram do anúncio de hoje. As imagens são as da publicação original: confira na etapa Anúncio.");
    if (stored.data) return { plan: normalizePlan({ ...(stored.data.plan as object), startDate: null, urlSuffix: s(r.c.finalUrlSuffix), name, daily: r.daily, schedule: scheduleOf(r.list), ...(now ? { url: now.url, longHeadlines: now.longHeadlines, videos: now.videos.map(v => v.youtube), ...(now.businessName ? { businessName: now.businessName } : {}), groups: [{ name: "Grupo 1", keywords: [], headlines: now.headlines, descriptions: now.descriptions }] } : {}) }), notes };
    throw Error("Esta campanha foi criada fora do painel. Por enquanto só dá para duplicar aqui as de Pesquisa.");
  }
  const [ads, words] = await Promise.all([
    ctx.search(`SELECT campaign.id, ad_group.id, ad_group.name, ad_group_ad.ad.final_urls, ad_group_ad.ad.responsive_search_ad.headlines, ad_group_ad.ad.responsive_search_ad.descriptions, ad_group_ad.ad.responsive_search_ad.path1, ad_group_ad.ad.responsive_search_ad.path2 FROM ad_group_ad WHERE campaign.id = ${validId(id)} AND ad_group.status != 'REMOVED' AND ad_group_ad.status != 'REMOVED' AND ad_group_ad.ad.type = 'RESPONSIVE_SEARCH_AD' LIMIT 200`),
    ctx.search(`SELECT campaign.id, ad_group.id, ad_group.name, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type FROM ad_group_criterion WHERE campaign.id = ${validId(id)} AND ad_group.status != 'REMOVED' AND ad_group_criterion.type = 'KEYWORD' AND ad_group_criterion.negative = FALSE AND ad_group_criterion.status != 'REMOVED' LIMIT 1000`),
  ]);
  const groups = new Map<string, Record<string, unknown> & { keywords: { text: string; match: string }[] }>(), text = (v: unknown) => (Array.isArray(v) ? v : []).map((x: { text?: string }) => s(x.text)); let url = "";
  for (const w of words) { const g = groups.get(s(w.adGroup?.id)) ?? { name: s(w.adGroup?.name), keywords: [] }, k = w.adGroupCriterion?.keyword as { text?: string; matchType?: string }; g.keywords.push({ text: s(k?.text), match: s(k?.matchType) }); groups.set(s(w.adGroup?.id), g); }
  for (const a of ads) { const ad = a.adGroupAd?.ad as { finalUrls?: string[]; responsiveSearchAd?: Record<string, unknown> }, key = s(a.adGroup?.id), g = groups.get(key) ?? { name: s(a.adGroup?.name), keywords: [] }, x = ad?.responsiveSearchAd ?? {}; url ||= s(ad?.finalUrls?.[0]);
    if (g.headlines) notes.push(`O grupo "${s(a.adGroup?.name)}" tem mais de um anúncio; copiamos o primeiro.`); else Object.assign(g, { headlines: text(x.headlines), descriptions: text(x.descriptions), path1: x.path1, path2: x.path2 }); groups.set(key, g); }
  const names = await constants(ctx, r.list.map(c => c.location?.geoTargetConstant ?? "").filter(Boolean)), country = r.list.some(c => c.location?.geoTargetConstant === "geoTargetConstants/2076" && !c.negative);
  const geo = r.list.flatMap((c): Record<string, unknown>[] => { const p = c.proximity?.geoPoint, constant = s(c.location?.geoTargetConstant).split("/")[1];
    if (p) return [{ kind: "pin", key: `ponto-${c.criterionId}`, name: "Ponto no mapa", region: "", radiusKm: c.proximity?.radius ?? 5, lat: Number(p.latitudeInMicroDegrees) / 1e6, lng: Number(p.longitudeInMicroDegrees) / 1e6 }];
    return constant && constant !== "2076" ? [{ kind: "city", key: constant, name: names.get(`geoTargetConstants/${constant}`) ?? "Lugar", region: "", radiusKm: null, ...(c.negative ? { exclude: true } : {}) }] : []; });
  const extra = (stored.data?.plan ?? {}) as Partial<CampaignPlan>; notes.push(stored.data ? "Confira a etapa Contato: o que foi incluído ou desligado depois de publicar não vem na cópia." : "Links extras, telefone e WhatsApp não vêm na cópia. Confira a etapa Contato."); if (r.list.some(c => c.device && percentOf(c) !== 0)) notes.push("O ajuste por aparelho não vem na cópia. Faça de novo em Editar, Aparelhos.");
  return { notes: [...new Set(notes)].slice(0, 4), plan: normalizePlan({ ...extra, startDate: null, urlSuffix: s(r.c.finalUrlSuffix), kind: "SEARCH", name, url, daily: r.daily, bidding: r.bidding === "OTHER" ? "CLICKS" : r.bidding, maxCpc: r.maxCpc, targetCpa: r.targetCpa, targetRoas: r.targetRoas, strategyId: r.strategy?.id ?? "", country, geo, groups: [...groups.values()],
    negatives: r.list.filter(c => c.keyword && c.negative).map(c => c.keyword?.text), aiMax: (r.c.aiMaxSetting as { enableAiMax?: boolean })?.enableAiMax === true, schedule: scheduleOf(r.list), ...audiencesOf(r) }) };
}
export type HistoryItem = { at: string; who: string; what: string; where: string };
const historyNames: Record<string, string> = { campaign_publish: "Campanha publicada", enable: "Ativado", pause: "Pausado", remove: "Removido", budget: "Verba alterada", rename: "Nome alterado", settings: "Configuração alterada", block_terms: "Termos bloqueados", unblock_terms: "Bloqueio retirado", add_keywords: "Palavras-chave adicionadas", bid: "Lance alterado", edit_ad: "Anúncio editado", add_ad: "Anúncio criado", add_group: "Grupo criado",
  rule_run: "Regra automática", rule_save: "Regra salva", recommendation: "Recomendação do Google Ads", strategy_save: "Estratégia de lance", callouts: "Destaques da conta", audience: "Público criado", conversion: "Conversão criada", settings_save: "Avisos e leads", extras: "Recursos do anúncio", creative: "Anúncio editado", block_list: "Lista de bloqueio", block_places: "Sites e aplicativos bloqueados", customer_list: "Lista de clientes", test_start: "Teste A/B iniciado", test_end: "Teste A/B encerrado", test_apply: "Teste A/B aplicado", label: "Etiqueta", brand_list: "Marcas protegidas", custom_audience: "Público personalizado", season: "Aviso de promoção", season_cancel: "Aviso de promoção cancelado", tracking: "Códigos nos links", products_hide: "Produtos fora do anúncio", products_show: "Produtos de volta ao anúncio" };
/** Changes made here, with the person who made them, plus the ones made directly at Google in the last 14 days. */
export async function readHistory(ctx: GoogleAdsContext): Promise<HistoryItem[]> {
  const [ours, theirs] = await Promise.all([
    ctx.client.from("maintenance_audit_logs").select("event_type,metadata,actor_id,created_at").like("event_type", "google_ads_%").eq("metadata->>organization_id", ctx.organizationId).order("created_at", { ascending: false }).limit(150),
    ctx.search("SELECT change_event.change_date_time, change_event.user_email, change_event.client_type, change_event.change_resource_type, change_event.resource_change_operation, campaign.name FROM change_event WHERE change_event.change_date_time DURING LAST_14_DAYS ORDER BY change_event.change_date_time DESC LIMIT 200").catch(() => []),
  ]);
  const ids = [...new Set((ours.data ?? []).map(r => r.actor_id).filter(Boolean))], people = ids.length ? await ctx.client.from("profiles").select("id,full_name").in("id", ids) : { data: [] as { id: string; full_name: string | null }[] }, who = new Map((people.data ?? []).map(p => [p.id, p.full_name]));
  const detail = (m: Record<string, unknown>) => m.from !== undefined ? `De R$ ${Number(m.from).toFixed(2)} para R$ ${Number(m.to).toFixed(2)} por dia` : Array.isArray(m.words) ? m.words.slice(0, 5).join(", ") : [s(m.name), Array.isArray(m.items) ? `${m.items.length} produto(s)` : ""].filter(Boolean).join(" · ") || s(m.reason);
  const kinds: Record<string, string> = { CAMPAIGN: "campanha", CAMPAIGN_BUDGET: "verba", AD_GROUP: "grupo", AD: "anúncio", AD_GROUP_AD: "anúncio", AD_GROUP_CRITERION: "palavra-chave ou público", CAMPAIGN_CRITERION: "lugar ou bloqueio", ASSET: "material", CAMPAIGN_ASSET: "recurso" }, verbs: Record<string, string> = { CREATE: "Criou", UPDATE: "Alterou", REMOVE: "Removeu" };
  return [...(ours.data ?? []).map(r => { const m = (r.metadata ?? {}) as Record<string, unknown>; return { at: r.created_at as string, who: r.actor_id ? who.get(r.actor_id) || "Equipe" : "Automático", what: historyNames[String(r.event_type).replace("google_ads_", "")] ?? "Alteração", where: detail(m) }; }),
    // Changes that came through our own connection are already listed above.
    ...theirs.filter(r => r.changeEvent?.clientType !== "GOOGLE_ADS_API").map(r => ({ at: s(r.changeEvent?.changeDateTime).replace(" ", "T") + "-03:00", who: s(r.changeEvent?.userEmail) || "Google", what: `${verbs[s(r.changeEvent?.resourceChangeOperation)] ?? "Alterou"} ${kinds[s(r.changeEvent?.changeResourceType)] ?? "item"} no Google`, where: s(r.campaign?.name) }))]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 200);
}
