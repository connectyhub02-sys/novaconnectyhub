import { cookies } from "next/headers";
import { readWrite } from "@/lib/google-ads/access";
import { adsWorkspace } from "@/lib/google-ads/workspace";
import { todayIn } from "@/lib/meta/date-presets";
import { privateJson, tiktokAdsAccess, tiktokAdsFailure } from "@/lib/tiktok-ads/access";
import { changeBudget, removeItems, reviewReasons, setStatus } from "@/lib/tiktok-ads/actions";
import { analyzeAccount, generateAiPlan, parseAiBrief, quoteAiPlan } from "@/lib/tiktok-ads/ai";
import { readIdentities, readPixels, readPosts } from "@/lib/tiktok-ads/assets";
import { listRules, listTikTokAlerts, listTikTokReports, loadTikTokAdsSettings, markTikTokAlertsRead, previewRule, saveRule, saveTikTokAdsSettings, saveTikTokReport, toggleRule } from "@/lib/tiktok-ads/automation";
import { readAlertSettings } from "@/lib/tiktok-ads/automation-model";
import { cachedReads, forgetReads, loadTikTokAds } from "@/lib/tiktok-ads/client";
import { answerComment, hideComment, readAdComments, suggestAnswer } from "@/lib/tiktok-ads/comments";
import { disconnectTikTokAds, selectAdvertiser, startTikTokAds, tiktokAdsConnection, tiktokAdsCookie } from "@/lib/tiktok-ads/connection";
import { importTikTokLeads, listForms, listTikTokLeads } from "@/lib/tiktok-ads/leads";
import { campaignSpend, readBreakdown, readManager, readOverview, readRegions } from "@/lib/tiktok-ads/manager";
import { isBreakdown, isLevel } from "@/lib/tiktok-ads/model";
import { archiveDraft, checkCampaign, listDrafts, publishCampaign, saveDraft } from "@/lib/tiktok-ads/publish";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 300;

/** Reads of the TikTok Ads panel. Nothing here changes the account. */
export async function GET(request: Request) {
  try {
    const { client, organizationId, siteUrl } = await tiktokAdsAccess(request), q = new URL(request.url).searchParams, view = q.get("view") ?? "overview", since = q.get("since") ?? "", until = q.get("until") ?? "", campaign = q.get("campaign") ?? undefined;
    // These work even before an ad account is chosen.
    if (view === "connection") return privateJson(await tiktokAdsConnection(organizationId, client));
    if (view === "workspace") { const [work, numbers] = await Promise.all([adsWorkspace(client, organizationId, siteUrl), client.from("whatsapp_instances").select("id,phone_number,display_name").eq("organization_id", organizationId).eq("status", "connected").not("phone_number", "is", null).limit(20)]); return privateJson({ company: work.company, url: work.url, products: work.products, numbers: (numbers.data ?? []).map(n => ({ id: n.id, phone: String(n.phone_number), name: n.display_name ?? null })) }); }
    if (view === "drafts") return privateJson({ drafts: await listDrafts(client, organizationId) });
    if (view === "alerts") { const [alerts, settings] = await Promise.all([listTikTokAlerts(client, organizationId), loadTikTokAdsSettings(client, organizationId)]); return privateJson({ alerts, settings: settings.alerts }); }
    if (view === "rules") return privateJson({ rules: await listRules(client, organizationId) });
    if (view === "reports") return privateJson(await listTikTokReports(client, organizationId));
    if (view === "leads") { const [leads, settings] = await Promise.all([listTikTokLeads(client, organizationId), loadTikTokAdsSettings(client, organizationId)]); return privateJson({ leads, enabled: settings.leads }); }
    const ctx = cachedReads(await loadTikTokAds(client, organizationId), q.has("fresh"));
    switch (view) {
      case "overview": return privateJson(await readOverview(ctx, since, until));
      case "manager": { const level = q.get("level"); if (!isLevel(level)) throw Error("Lista inválida."); return privateJson({ rows: await readManager(ctx, { level, since, until, campaignId: campaign, adGroupId: q.get("group") ?? undefined }) }); }
      case "breakdown": { const by = q.get("by"); if (!isBreakdown(by)) throw Error("Divisão inválida."); return privateJson({ rows: await readBreakdown(ctx, by, since, until, campaign) }); }
      case "spend": return privateJson(await campaignSpend(ctx, campaign ?? ""));
      case "review": return privateJson(await reviewReasons(ctx, q.get("ad") ?? ""));
      case "comments": return privateJson(await readAdComments(ctx, todayIn()));
      case "identities": return privateJson({ identities: await readIdentities(ctx) });
      case "posts": return privateJson(await readPosts(ctx, q.get("identity") ?? "", q.get("cursor") ?? ""));
      case "forms": return privateJson({ forms: await listForms(ctx) });
      case "pixels": return privateJson({ pixels: await readPixels(ctx) });
      case "regions": return privateJson({ regions: await readRegions(ctx) });
      default: throw Error("Consulta inválida.");
    }
  } catch (e) { return tiktokAdsFailure(e); }
}
const strings = (v: unknown) => (Array.isArray(v) ? v : []).map(String), text = (v: unknown) => typeof v === "string" ? v : "", object = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;

/** Changes. Whatever starts or raises spending only happens with the exact amount confirmed by a person. */
export async function POST(request: Request) {
  const read = await readWrite(request, "tiktok-ads", 120000, 60);
  if ("refused" in read) return read.refused;
  try {
    const { client, organizationId, userId } = await tiktokAdsAccess(request), b = read.body, action = text(b.action), id = text(b.id);
    switch (action) {
      case "connect": { const { url, state } = await startTikTokAds(client, organizationId, userId, b.shell === "admin" ? "admin" : "client"), { name, ...options } = tiktokAdsCookie(); (await cookies()).set(name, state, options); return privateJson({ url }); }
      case "select_account": return privateJson(await selectAdvertiser(client, organizationId, userId, id));
      case "disconnect": if (b.agree !== true) throw Error("Confirme a desconexão."); return privateJson(await disconnectTikTokAds(client, organizationId, userId));
      case "draft_archive": return privateJson(await archiveDraft(client, organizationId, id));
      case "alerts_read": return privateJson(await markTikTokAlertsRead(client, organizationId));
      case "alerts_save": await saveTikTokAdsSettings(client, organizationId, userId, { alerts: readAlertSettings(b.settings) }); return privateJson({ ok: true });
      case "report_save": return privateJson(await saveTikTokReport(client, organizationId, userId, b));
    }
    const ctx = await loadTikTokAds(client, organizationId); forgetReads(organizationId);
    switch (action) {
      case "ai_quote": return privateJson(await quoteAiPlan(client, ctx, parseAiBrief(b)));
      case "ai_generate": if (b.agree !== true || !/^[0-9a-f-]{36}$/i.test(id)) throw Error("Confirme o consumo de créditos."); return privateJson(await generateAiPlan(client, ctx, userId, id, parseAiBrief(b)));
      case "analysis_quote": return privateJson(await analyzeAccount(client, ctx, userId, { id, since: text(b.since), until: text(b.until), quote: true }));
      case "analysis": if (b.agree !== true || !/^[0-9a-f-]{36}$/i.test(id)) throw Error("Confirme o consumo de créditos."); return privateJson(await analyzeAccount(client, ctx, userId, { id, since: text(b.since), until: text(b.until), quote: false }));
      case "draft_save": return privateJson(await saveDraft(ctx, userId, id, b.plan));
      case "check": return privateJson(await checkCampaign(ctx, b.plan));
      case "publish": return privateJson(await publishCampaign(ctx, userId, id, b.plan, Number(b.confirmedDaily)));
      case "status": if (!isLevel(b.level) || (b.status !== "ENABLED" && b.status !== "PAUSED")) throw Error("Ação inválida."); return privateJson(await setStatus(ctx, userId, b.level, strings(b.ids), b.status, object(b.confirmed) as Record<string, number>));
      case "remove": if (!isLevel(b.level)) throw Error("Ação inválida."); return privateJson(await removeItems(ctx, userId, b.level, strings(b.ids), b.agree === true));
      case "budget": return privateJson(await changeBudget(ctx, userId, b.level === "ad_group" ? "ad_group" : "campaign", id, Number(b.daily), Number(b.confirmedDaily)));
      case "rule_preview": return privateJson(await previewRule(ctx, b));
      case "rule_save": return privateJson(await saveRule(ctx, userId, b));
      case "rule_toggle": return privateJson(await toggleRule(ctx, userId, id, { enabled: b.enabled === true, archive: b.archive === true, agree: b.agree === true }));
      case "comment_reply": return privateJson(await answerComment(ctx, userId, todayIn(), id, text(b.text)));
      case "comment_suggest": return privateJson(await suggestAnswer(client, ctx, todayIn(), id));
      case "comment_hide": return privateJson(await hideComment(ctx, userId, id, b.hidden === true));
      case "leads_enable": await saveTikTokAdsSettings(client, organizationId, userId, { leads_enabled: b.enabled === true }); return privateJson(b.enabled === true ? await importTikTokLeads(ctx) : { ok: true });
      case "leads_import": return privateJson(await importTikTokLeads(ctx));
      default: throw Error("Ação inválida.");
    }
  } catch (e) { return tiktokAdsFailure(e); }
}
