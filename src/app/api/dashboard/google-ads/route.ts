import { geocode, companyPin, reverseGeocode } from "@/lib/meta/geo-search";
import { parseZips } from "@/lib/meta/geo-targets";
import { googleAdsAccess, googleAdsFailure, privateJson, readWrite } from "@/lib/google-ads/access";
import { addGroup, addKeywords, addNegatives, campaignAsPlan, campaignSettings, campaignSpend, changeBudget, editCampaign, isLevel, keywordBid, readHistory, removeItems, removeNegatives, renameItem, saveSearchAd, setStatus } from "@/lib/google-ads/actions";
import { analyzeAccount, generateAiPlan, parseAiBrief, quoteAiPlan } from "@/lib/google-ads/ai-plan";
import { dataManagerGranted, dataManagerState } from "@/lib/google/data-manager";
import { createVisitorAudience, listAudiences, listCustomAudiences, saveCustomAudience, sendCustomerList } from "@/lib/google-ads/audiences";
import { listGoogleAlerts, listGoogleReports, listRules, loadGoogleAdsSettings, markGoogleAlertsRead, previewRule, saveGoogleAdsSettings, saveGoogleReport, saveRule, toggleRule } from "@/lib/google-ads/automation";
import { readAlertSettings } from "@/lib/google-ads/automation-model";
import { listBrandLists, saveBrandList, suggestBrands } from "@/lib/google-ads/brands";
import { cachedReads, forgetReads, loadGoogleAds } from "@/lib/google-ads/client";
import { conversionKinds, createConversion, listConversions, salesSummary, setPrimary, type ConversionKind } from "@/lib/google-ads/conversions";
import { addExtras, listCreatives, saveCreative, toggleExtra } from "@/lib/google-ads/creatives";
import { blockPlaces, listBlockedPlaces, listBlockLists, saveBlockList, unblockPlace } from "@/lib/google-ads/exclusions";
import { finishTest, listTests, startTest, testAds } from "@/lib/google-ads/experiments";
import { readAssets, readLosses, readPages, readPlacements } from "@/lib/google-ads/insights";
import { keywordForecast, keywordIdeas } from "@/lib/google-ads/keywords";
import { applyLabel, listLabels } from "@/lib/google-ads/labels";
import { importGoogleLeads, listGoogleLeads } from "@/lib/google-ads/leads";
import { readBreakdown, readManager, readOverview, readTermGroups, readTerms, type Breakdown } from "@/lib/google-ads/manager";
import { checkGoogleZips, searchGooglePlaces } from "@/lib/google-ads/places";
import { normalizePlan } from "@/lib/google-ads/plan";
import { readProducts, setProducts } from "@/lib/google-ads/products";
import { archiveDraft, checkCampaign, listDrafts, publishCampaign, saveDraft } from "@/lib/google-ads/publish";
import { applyRecommendation, listRecommendations } from "@/lib/google-ads/recommendations";
import { cancelSeason, listSeasons, saveSeason } from "@/lib/google-ads/seasons";
import { forecastBudgets, readSimulations } from "@/lib/google-ads/simulations";
import { addAccountCallouts, listAccountCallouts, listStrategies, saveStrategy, toggleAccountCallout } from "@/lib/google-ads/strategies";
import { readTracking, saveTracking } from "@/lib/google-ads/tracking";
import { todayIn } from "@/lib/meta/date-presets";
import { adsWorkspace, archiveOwnTemplate, linkedMerchants, listOwnTemplates, planImages, saveOwnTemplate } from "@/lib/google-ads/workspace";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** Reads of the Google Ads panel. Nothing here changes the account. */
export async function GET(request: Request) {
  try {
    const { client, organizationId, siteUrl, platform } = await googleAdsAccess(request), q = new URL(request.url).searchParams, view = q.get("view") ?? "overview", since = q.get("since") ?? "", until = q.get("until") ?? "", campaign = q.get("campaign") ?? undefined;
    // These work even before an advertiser account is chosen.
    if (view === "workspace") return privateJson(await adsWorkspace(client, organizationId, siteUrl));
    if (view === "drafts") return privateJson({ drafts: await listDrafts(client, organizationId) });
    if (view === "templates") return privateJson({ templates: await listOwnTemplates(client, organizationId) });
    if (view === "images") return privateJson({ images: await planImages(client, organizationId, (q.get("ids") ?? "").split(",")) });
    if (view === "alerts") { const [alerts, settings] = await Promise.all([listGoogleAlerts(client, organizationId), loadGoogleAdsSettings(client, organizationId)]); return privateJson({ alerts, settings: settings.alerts }); }
    if (view === "rules") return privateJson({ rules: await listRules(client, organizationId) });
    if (view === "reports") return privateJson(await listGoogleReports(client, organizationId));
    if (view === "leads") { const [leads, settings] = await Promise.all([listGoogleLeads(client, organizationId), loadGoogleAdsSettings(client, organizationId)]); return privateJson({ leads, enabled: settings.leads }); }
    if (view === "geocode") return privateJson({ point: q.has("lat") ? await reverseGeocode(client, Number(q.get("lat")), Number(q.get("lng"))) : await geocode(client, q.get("q") ?? "") });
    if (view === "company_pin") return privateJson({ pin: await companyPin(client, organizationId) });
    const ctx = cachedReads(await loadGoogleAds(client, organizationId), q.has("fresh"));
    switch (view) {
      case "overview": return privateJson(await readOverview(ctx, since, until));
      case "manager": { const level = q.get("level"); if (!isLevel(level)) throw Error("Lista inválida."); return privateJson({ rows: await readManager(ctx, { level, since, until, campaignId: campaign, adGroupId: q.get("group") ?? undefined }) }); }
      case "terms": return privateJson({ terms: await readTerms(ctx, since, until, campaign) });
      case "breakdown": return privateJson({ rows: await readBreakdown(ctx, q.get("by") as Breakdown, since, until, campaign) });
      case "settings": return privateJson(await campaignSettings(ctx, campaign ?? ""));
      case "spend": return privateJson(await campaignSpend(ctx, campaign ?? ""));
      case "history": return privateJson({ items: await readHistory(ctx) });
      case "places": return privateJson(await searchGooglePlaces(ctx, q.get("q") ?? ""));
      case "zips": return privateJson(await checkGoogleZips(ctx, parseZips((q.get("list") ?? "").slice(0, 4000)).areas));
      case "merchants": return privateJson({ merchants: await linkedMerchants(ctx) });
      case "audiences": return privateJson({ audiences: await listAudiences(ctx), customerLists: dataManagerState(ctx.scopes, platform) });
      case "custom_audiences": return privateJson({ audiences: await listCustomAudiences(ctx) });
      case "term_groups": return privateJson({ groups: await readTermGroups(ctx, since, until) });
      case "simulations": return privateJson(await readSimulations(ctx, campaign ?? ""));
      case "products": return privateJson({ rows: await readProducts(ctx, since, until) });
      case "brand_lists": return privateJson(await listBrandLists(ctx));
      case "brands": return privateJson({ brands: await suggestBrands(ctx, q.get("q") ?? "") });
      case "labels": return privateJson({ labels: await listLabels(ctx) });
      case "seasons": return privateJson({ seasons: await listSeasons(ctx), today: todayIn() });
      case "tracking": return privateJson(await readTracking(ctx));
      case "losses": return privateJson({ rows: await readLosses(ctx, since, until) });
      case "assets": return privateJson({ rows: await readAssets(ctx, since, until, campaign) });
      case "pages": return privateJson({ rows: await readPages(ctx, since, until) });
      case "placements": return privateJson({ rows: await readPlacements(ctx, since, until) });
      case "creatives": return privateJson({ creatives: await listCreatives(ctx, campaign ?? "") });
      case "block_lists": return privateJson({ lists: await listBlockLists(ctx) });
      case "blocked_places": return privateJson(await listBlockedPlaces(ctx));
      case "tests": return privateJson({ tests: await listTests(ctx) });
      case "test_ads": return privateJson({ ads: await testAds(ctx, campaign ?? "") });
      case "recommendations": return privateJson({ items: await listRecommendations(ctx) });
      case "strategies": return privateJson({ strategies: await listStrategies(ctx, since, until) });
      case "callouts": return privateJson({ callouts: await listAccountCallouts(ctx) });
      case "conversions": { const [conversions, settings, sales] = await Promise.all([listConversions(ctx), loadGoogleAdsSettings(client, organizationId), salesSummary(client, organizationId)]); return privateJson({ conversions, sales, salesEnabled: settings.sales, salesReady: Boolean(settings.salesAction), salesAvailable: dataManagerState(ctx.scopes, platform) }); }
      default: throw Error("Consulta inválida.");
    }
  } catch (e) { return googleAdsFailure(e); }
}
const strings = (v: unknown) => (Array.isArray(v) ? v : []).map(String), text = (v: unknown) => typeof v === "string" ? v : "", object = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

/** Changes. Whatever starts or raises spending only happens with the exact amount confirmed by a person. */
export async function POST(request: Request) {
  const read = await readWrite(request, "google-ads", 220000, 60);
  if ("refused" in read) return read.refused;
  try {
    const { client, organizationId, userId } = await googleAdsAccess(request), b = read.body, action = text(b.action), id = text(b.id);
    switch (action) {
      case "draft_archive": return privateJson(await archiveDraft(client, organizationId, id));
      case "template_save": return privateJson(await saveOwnTemplate(client, organizationId, userId, b));
      case "template_archive": return privateJson(await archiveOwnTemplate(client, organizationId, id));
      case "alerts_read": return privateJson(await markGoogleAlertsRead(client, organizationId));
      case "alerts_save": await saveGoogleAdsSettings(client, organizationId, userId, { alerts: readAlertSettings(b.settings) }); return privateJson({ ok: true });
      case "report_save": return privateJson(await saveGoogleReport(client, organizationId, userId, b));
    }
    const ctx = await loadGoogleAds(client, organizationId); forgetReads(organizationId);
    switch (action) {
      case "ideas": return privateJson(await keywordIdeas(ctx, { seeds: strings(b.seeds), url: text(b.url), places: b.places ? normalizePlan(b.places) : undefined }));
      case "forecast": return privateJson({ forecast: await keywordForecast(ctx, normalizePlan(b.plan)) });
      case "ai_quote": return privateJson(await quoteAiPlan(client, ctx, parseAiBrief(b)));
      case "ai_generate": if (b.agree !== true || !/^[0-9a-f-]{36}$/i.test(id)) throw Error("Confirme o consumo de créditos."); return privateJson(await generateAiPlan(client, ctx, userId, id, parseAiBrief(b)));
      case "analysis_quote": return privateJson(await analyzeAccount(client, ctx, userId, { id, since: text(b.since), until: text(b.until), quote: true }));
      case "analysis": if (b.agree !== true || !/^[0-9a-f-]{36}$/i.test(id)) throw Error("Confirme o consumo de créditos."); return privateJson(await analyzeAccount(client, ctx, userId, { id, since: text(b.since), until: text(b.until), quote: false }));
      case "draft_save": return privateJson(await saveDraft(ctx, userId, id, b.plan));
      case "check": return privateJson(await checkCampaign(ctx, id, b.plan));
      case "publish": return privateJson(await publishCampaign(ctx, userId, id, b.plan, Number(b.confirmedDaily)));
      case "duplicate": return privateJson(await campaignAsPlan(ctx, id));
      case "status": if (!isLevel(b.level) || (b.status !== "ENABLED" && b.status !== "PAUSED")) throw Error("Ação inválida."); return privateJson(await setStatus(ctx, userId, b.level, strings(b.ids), b.status, object(b.confirmed) as Record<string, number>));
      case "remove": if (!isLevel(b.level)) throw Error("Ação inválida."); return privateJson(await removeItems(ctx, userId, b.level, strings(b.ids), b.agree === true));
      case "budget": return privateJson(await changeBudget(ctx, userId, id, Number(b.daily), Number(b.confirmedDaily)));
      case "rename": return privateJson(await renameItem(ctx, userId, b.level === "ad_group" ? "ad_group" : "campaign", id, text(b.name)));
      case "edit_campaign": return privateJson(await editCampaign(ctx, userId, id, object(b.changes)));
      case "block": return privateJson(await addNegatives(ctx, userId, id, strings(b.words), b.exact === true ? "EXACT" : "PHRASE"));
      case "unblock": return privateJson(await removeNegatives(ctx, userId, id, strings(b.ids)));
      case "add_keywords": return privateJson(await addKeywords(ctx, userId, id, (Array.isArray(b.keywords) ? b.keywords : []).map(object).map(k => ({ text: text(k.text), match: k.match as "PHRASE" }))));
      case "bid": return privateJson(await keywordBid(ctx, userId, id, Number(b.bid)));
      case "save_ad": return privateJson(await saveSearchAd(ctx, userId, { adId: text(b.adId) || undefined, adGroupId: text(b.adGroupId) || undefined }, object(b.ad)));
      case "add_group": return privateJson(await addGroup(ctx, userId, id, object(b.group)));
      case "rule_preview": return privateJson(await previewRule(ctx, b));
      case "rule_save": return privateJson(await saveRule(ctx, userId, b));
      case "rule_toggle": return privateJson(await toggleRule(ctx, userId, id, { enabled: b.enabled === true, archive: b.archive === true, agree: b.agree === true }));
      case "recommendation": return privateJson(await applyRecommendation(ctx, userId, text(b.resource), b.dismiss === true ? "dismiss" : "apply", b.confirmedDaily === undefined ? null : Number(b.confirmedDaily), strings(b.callouts), text(b.change) || null));
      case "strategy_save": return privateJson(await saveStrategy(ctx, userId, b));
      case "callouts_add": return privateJson(await addAccountCallouts(ctx, userId, strings(b.texts)));
      case "callout_toggle": return privateJson(await toggleAccountCallout(ctx, userId, id, b.enabled === true));
      case "audience_create": return privateJson(await createVisitorAudience(ctx, userId, b));
      case "customer_list": return privateJson(await sendCustomerList(ctx, userId, b));
      case "custom_audience_save": return privateJson(await saveCustomAudience(ctx, userId, b));
      case "simulate": return privateJson(await forecastBudgets(ctx, id, Number(b.daily)));
      case "products_set": return privateJson(await setProducts(ctx, userId, id, strings(b.items), b.show === true));
      case "brand_list_save": return privateJson(await saveBrandList(ctx, userId, b));
      case "label_apply": return privateJson(await applyLabel(ctx, userId, b));
      case "season_save": return privateJson(await saveSeason(ctx, userId, b, todayIn()));
      case "season_cancel": return privateJson(await cancelSeason(ctx, userId, id, b.agree === true));
      case "tracking_save": return privateJson(await saveTracking(ctx, userId, b.suffix));
      case "extras_add": return privateJson(await addExtras(ctx, userId, id, object(b.extras)));
      case "extra_toggle": return privateJson(await toggleExtra(ctx, userId, text(b.path), b.enabled === true));
      case "creative_save": return privateJson(await saveCreative(ctx, userId, id, text(b.creative), object(b.changes)));
      case "block_list_save": return privateJson(await saveBlockList(ctx, userId, b));
      case "places_block": return privateJson(await blockPlaces(ctx, userId, b));
      case "place_unblock": return privateJson(await unblockPlace(ctx, userId, id));
      case "test_start": return privateJson(await startTest(ctx, userId, b));
      case "test_finish": if (b.finish !== "end" && b.finish !== "apply") throw Error("Ação inválida."); return privateJson(await finishTest(ctx, userId, id, b.finish, b.agree === true));
      case "conversion_create": if (!Object.hasOwn(conversionKinds, text(b.kind))) throw Error("Conversão inválida."); return privateJson(await createConversion(ctx, userId, b.kind as ConversionKind, b.primary === true));
      case "conversion_primary": return privateJson(await setPrimary(ctx, userId, id, b.primary === true));
      case "sales_enable": if (b.enabled === true && !dataManagerGranted(ctx.scopes)) throw Error("O envio de vendas precisa da sua autorização no Google."); await saveGoogleAdsSettings(client, organizationId, userId, { sales_enabled: b.enabled === true }); return privateJson({ ok: true });
      case "leads_enable": await saveGoogleAdsSettings(client, organizationId, userId, { leads_enabled: b.enabled === true }); return privateJson(b.enabled === true ? await importGoogleLeads(ctx) : { ok: true });
      case "leads_import": return privateJson(await importGoogleLeads(ctx));
      default: throw Error("Ação inválida.");
    }
  } catch (e) { return googleAdsFailure(e); }
}
