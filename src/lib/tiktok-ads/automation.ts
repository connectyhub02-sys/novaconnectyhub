import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadOwnerNoticeDelivery } from "@/lib/billing/account-notice-preferences";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { alertWhatsapp } from "@/lib/meta/ads-alerts-model";
import { duePeriod, type ReportSchedule } from "@/lib/meta/ads-reports-model";
import { todayIn } from "@/lib/meta/date-presets";
import { changeBudget, setStatus } from "./actions";
import { describeRule, nextBudget, parseRule, reportText, ruleTargets, type RuleConfig } from "@/lib/google-ads/automation-model";
import { sumMetrics } from "@/lib/google-ads/model";
import { findAlerts, readAlertSettings, type NewAlert } from "./automation-model";
import { auditTikTokAds, loadTikTokAds, type TikTokAdsContext } from "./client";
import { importTikTokLeads } from "./leads";
import { readAccount, readManager } from "./manager";
import { shiftDay as shift, type Level } from "./model";

const uuid = /^[0-9a-f-]{36}$/i, panel = () => `${getAppBaseUrl()}/dashboard/trafego/tiktok-ads`;
export async function loadTikTokAdsSettings(client: SupabaseClient, organizationId: string) {
  const r = await client.from("tiktok_ads_settings").select("alerts,leads_enabled").eq("organization_id", organizationId).maybeSingle();
  if (r.error) throw Error("Não foi possível ler as configurações.");
  return { alerts: readAlertSettings(r.data?.alerts), leads: r.data?.leads_enabled === true };
}
export async function saveTikTokAdsSettings(client: SupabaseClient, organizationId: string, actorId: string, patch: Record<string, unknown>) {
  const r = await client.from("tiktok_ads_settings").upsert({ organization_id: organizationId, ...patch, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
  if (r.error) throw Error("Não foi possível salvar.");
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "tiktok_ads_settings_save", target_table: "tiktok_ads_settings", metadata: { organization_id: organizationId, ...patch } });
}
/** Companies with TikTok Ads connected and an account chosen; one that fails never stops the others. */
export async function eachTikTokAds<T>(client: SupabaseClient, run: (ctx: TikTokAdsContext) => Promise<T>, only?: string[]) {
  let q = client.from("tiktok_ads_connections").select("organization_id").eq("status", "connected").not("advertiser_id", "is", null);
  if (only) q = q.in("organization_id", only);
  const rows = only && !only.length ? { data: [], error: null } : await q.limit(500); if (rows.error) throw Error("Falha ao listar conexões do TikTok Ads.");
  const result = { checked: 0, failed: 0, done: [] as T[] };
  for (const r of rows.data ?? []) try { result.done.push(await run(await loadTikTokAds(client, String(r.organization_id)))); result.checked++; } catch { result.failed++; }
  return result;
}
async function notify(client: SupabaseClient, org: string, type: string, key: string, message: string) {
  const owner = await loadOwnerNoticeDelivery(client, org); if (!owner.enabled || !owner.phone) return false;
  const r = await client.from("billing_notification_events").insert({ organization_id: org, event_type: type, dedupe_key: key.slice(0, 480), channel: "whatsapp", status: "pending", recipient_phone: owner.phone, message_preview: message.slice(0, 480), next_attempt_at: new Date().toISOString(), metadata: { source: type, message_body: message } });
  if (r.error && r.error.code !== "23505") throw Error(r.error.message);
  return !r.error;
}
const companyName = async (client: SupabaseClient, org: string) => String((await client.from("organizations").select("name").eq("id", org).maybeSingle()).data?.name ?? "Sua empresa");

/* ---------- Alerts ---------- */
export async function runTikTokAlerts(client: SupabaseClient) {
  return eachTikTokAds(client, async ctx => {
    const org = ctx.organizationId, date = todayIn(), { alerts: settings } = await loadTikTokAdsSettings(client, org), campaigns = await readManager(ctx, { level: "campaign", since: date, until: date });
    // An account without a campaign turned on costs two questions at TikTok, not five.
    const running = campaigns.some(c => c.status === "ENABLED" && !c.ended), account = await readAccount(ctx);
    const [ads, week, before] = running ? await Promise.all([readManager(ctx, { level: "ad", since: date, until: date }), readManager(ctx, { level: "campaign", since: shift(date, -7), until: shift(date, -1) }), readManager(ctx, { level: "campaign", since: shift(date, -14), until: shift(date, -8) })]) : [[], [], []];
    const found = findAlerts({ account, campaigns, ads, week, before, date, month: date.slice(0, 7) }, settings);
    const keys = found.map(a => a.dedupe), open = await client.from("tiktok_ads_alerts").select("id,dedupe_key").eq("organization_id", org).in("kind", ["account", "no_balance", "ad_rejected", "not_running"]).is("resolved_at", null);
    const cleared = (open.data ?? []).filter(o => !keys.includes(String(o.dedupe_key))).map(o => o.id); if (cleared.length) await client.from("tiktok_ads_alerts").update({ resolved_at: new Date().toISOString() }).in("id", cleared);
    const fresh: NewAlert[] = [];
    for (const a of found) { const r = await client.from("tiktok_ads_alerts").insert({ organization_id: org, kind: a.kind, dedupe_key: a.dedupe, severity: a.severity, title: a.title.slice(0, 160), message: a.message.slice(0, 1200), object_id: a.objectId }).select("id").maybeSingle(); if (!r.error && r.data) fresh.push(a); else if (r.error && r.error.code !== "23505") throw Error(r.error.message); }
    if (fresh.length && settings.whatsapp && await notify(client, org, "tiktok_ads_alert", `tiktok_ads_alert:${org}:${fresh.map(a => a.dedupe).sort().join("|")}`, alertWhatsapp(await companyName(client, org), fresh, panel()).replace("Aviso dos anúncios", "Aviso do TikTok Ads")))
      await client.from("tiktok_ads_alerts").update({ notified_at: new Date().toISOString() }).eq("organization_id", org).in("dedupe_key", fresh.map(a => a.dedupe));
    return fresh.length;
  });
}
export async function listTikTokAlerts(client: SupabaseClient, organizationId: string) {
  const r = await client.from("tiktok_ads_alerts").select("id,kind,severity,title,message,object_id,created_at,read_at,resolved_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(100);
  if (r.error) throw Error("Não foi possível carregar os avisos."); return r.data ?? [];
}
export async function markTikTokAlertsRead(client: SupabaseClient, organizationId: string) { await client.from("tiktok_ads_alerts").update({ read_at: new Date().toISOString() }).eq("organization_id", organizationId).is("read_at", null); return { ok: true }; }

/* ---------- Rules ---------- */
/** The same rules of Google Ads, without keywords, and with the smallest budget TikTok accepts. */
function tiktokRule(raw: unknown): { name: string; config: RuleConfig & { level: Level } } {
  const { name, config } = parseRule(raw), level = config.level; if (level === "keyword") throw Error("O TikTok não tem palavras-chave.");
  if (config.action === "budget_down" && (config.limit ?? 0) < 50) throw Error("O TikTok exige pelo menos R$ 50 por dia: use esse valor ou mais como verba mínima.");
  return { name, config: { ...config, level } };
}
export async function listRules(client: SupabaseClient, organizationId: string) {
  const r = await client.from("tiktok_ads_rules").select("id,name,config,enabled,last_run_at,last_result,advertiser_id").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(50);
  if (r.error) throw Error("Não foi possível abrir as regras."); return (r.data ?? []).map(x => ({ ...x, summary: describeRule(x.config as RuleConfig) }));
}
export async function previewRule(ctx: TikTokAdsContext, raw: unknown) {
  const { config } = tiktokRule(raw), today = todayIn(), rows = ruleTargets(config, await readManager(ctx, { level: config.level, since: shift(today, -config.days), until: shift(today, -1) }));
  return { summary: describeRule(config), items: rows.map(r => ({ id: r.id, name: r.name, campaign: r.campaignName, cost: r.metrics.cost, clicks: r.metrics.clicks, conversions: r.metrics.conversions, daily: r.daily, next: config.action.startsWith("budget_") && r.daily && !r.sharedBudget ? nextBudget(config, r.daily) : null })) };
}
export async function saveRule(ctx: TikTokAdsContext, actorId: string, raw: Record<string, unknown>) {
  const { name, config } = tiktokRule(raw), enabled = raw.enabled === true;
  if (enabled && raw.agree !== true) throw Error("Confirme que a regra pode agir sozinha.");
  const id = typeof raw.id === "string" && uuid.test(raw.id) ? raw.id : null, values = { name, config, enabled, advertiser_id: ctx.advertiserId, updated_at: new Date().toISOString() };
  const r = id ? await ctx.client.from("tiktok_ads_rules").update(values).eq("id", id).eq("organization_id", ctx.organizationId).is("archived_at", null).select("id").maybeSingle() : await ctx.client.from("tiktok_ads_rules").insert({ organization_id: ctx.organizationId, created_by: actorId, ...values }).select("id").single();
  if (r.error || !r.data) throw Error("Não foi possível salvar a regra.");
  await auditTikTokAds(ctx, actorId, "rule_save", { rule_id: r.data.id, name, enabled }); return { ok: true, id: r.data.id };
}
export async function toggleRule(ctx: TikTokAdsContext, actorId: string, id: string, patch: { enabled?: boolean; archive?: boolean; agree?: boolean }) {
  if (!uuid.test(id)) throw Error("Regra inválida."); if (patch.enabled && !patch.agree) throw Error("Confirme que a regra pode agir sozinha.");
  const r = await ctx.client.from("tiktok_ads_rules").update({ ...(patch.archive ? { archived_at: new Date().toISOString(), enabled: false } : { enabled: patch.enabled === true, advertiser_id: ctx.advertiserId }), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", ctx.organizationId).is("archived_at", null).select("name").maybeSingle();
  if (r.error || !r.data) throw Error("Regra não encontrada."); await auditTikTokAds(ctx, actorId, "rule_save", { rule_id: id, name: r.data.name, enabled: patch.enabled === true, archived: patch.archive === true }); return { ok: true };
}
/** Each rule acts at most once a day, after 6h, on complete days. It never runs in an account other than the one it was made for. */
export async function runTikTokRules(client: SupabaseClient, now = new Date()) {
  const today = todayIn("America/Sao_Paulo", now), hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(now)); if (hour < 6) return { ran: 0 };
  const rules = await client.from("tiktok_ads_rules").select("*").eq("enabled", true).is("archived_at", null).or(`last_run_at.is.null,last_run_at.lt.${today}T03:00:00Z`).limit(500); if (rules.error) throw Error("Falha ao abrir as regras.");
  let ran = 0;
  await eachTikTokAds(client, async ctx => { for (const rule of (rules.data ?? []).filter(r => r.organization_id === ctx.organizationId && r.advertiser_id === ctx.advertiserId)) {
    const claim = await client.from("tiktok_ads_rules").update({ last_run_at: now.toISOString() }).eq("id", rule.id).eq("enabled", true).or(`last_run_at.is.null,last_run_at.lt.${today}T03:00:00Z`).select("id").maybeSingle(); if (!claim.data) continue;
    const done: string[] = [], failed: string[] = [];
    try {
      const { config } = tiktokRule(rule), rows = ruleTargets(config, await readManager(ctx, { level: config.level, since: shift(today, -config.days), until: shift(today, -1) })), reason = `Regra: ${rule.name}`;
      for (const r of rows) try {
        if (config.action === "pause") await setStatus(ctx, null, config.level, [r.id], "PAUSED", undefined, reason);
        else if (config.action === "enable") await setStatus(ctx, null, config.level, [r.id], "ENABLED", { [r.id]: r.daily ?? r.total ?? 0 }, reason);
        else if (config.action !== "notify") { const next = r.daily && !r.sharedBudget ? nextBudget(config, r.daily) : null; if (!next) continue; await changeBudget(ctx, null, "campaign", r.id, next, next, reason); done.push(`${r.name}: ${next.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} por dia`); continue; }
        done.push(r.name);
      } catch (e) { failed.push(`${r.name}: ${e instanceof Error ? e.message.slice(0, 120) : "falhou"}`); }
      if (done.length) await notify(client, ctx.organizationId, "tiktok_ads_rule", `tiktok_ads_rule:${rule.id}:${today}`, `🤖 *Regra do TikTok Ads: ${rule.name}*\n\n${describeRule(config)}\n\n${config.action === "notify" ? "Encontrado" : "Feito em"}:\n${done.slice(0, 10).map(d => `• ${d}`).join("\n")}\n\nVer no painel: ${panel()}`);
      if (done.length || failed.length) await auditTikTokAds(ctx, null, "rule_run", { rule_id: rule.id, name: rule.name, done: done.slice(0, 50), failed: failed.slice(0, 20) });
    } catch (e) { failed.push(e instanceof Error ? e.message.slice(0, 200) : "falhou"); }
    await client.from("tiktok_ads_rules").update({ last_result: { done: done.slice(0, 50), failed: failed.slice(0, 20) } }).eq("id", rule.id); ran++;
  } return 0; }, [...new Set((rules.data ?? []).map(r => String(r.organization_id)))]);
  return { ran };
}

/* ---------- Reports ---------- */
export async function listTikTokReports(client: SupabaseClient, organizationId: string) {
  const [r, owner] = await Promise.all([client.from("tiktok_ads_reports").select("id,name,schedule,last_sent_at").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(50), loadOwnerNoticeDelivery(client, organizationId).catch(() => null)]);
  if (r.error) throw Error("Não foi possível abrir os relatórios."); return { reports: r.data ?? [], phone: owner?.enabled && owner.phone ? `•••• ${String(owner.phone).slice(-4)}` : null };
}
export async function saveTikTokReport(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  const name = String(raw.name ?? "").trim().slice(0, 80), schedule = raw.schedule === "daily" || raw.schedule === "weekly" ? raw.schedule : "none", id = typeof raw.id === "string" && uuid.test(raw.id) ? raw.id : null; if (name.length < 2) throw Error("Dê um nome ao relatório.");
  const r = id ? await client.from("tiktok_ads_reports").update({ name, schedule, ...(raw.archive === true ? { archived_at: new Date().toISOString(), schedule: "none" } : {}), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", organizationId).select("id").maybeSingle() : await client.from("tiktok_ads_reports").insert({ organization_id: organizationId, name, schedule, created_by: actorId }).select("id").single();
  if (r.error || !r.data) throw Error("Não foi possível salvar o relatório."); return { ok: true };
}
export async function sendTikTokReports(client: SupabaseClient, now = new Date()) {
  const rows = await client.from("tiktok_ads_reports").select("id,organization_id,name,schedule,last_period").is("archived_at", null).neq("schedule", "none").limit(500); if (rows.error) throw Error("Falha ao abrir os relatórios.");
  const due = (rows.data ?? []).flatMap(r => { const period = duePeriod(r.schedule as ReportSchedule, now, r.last_period); return period ? [{ ...r, period }] : []; }); let queued = 0;
  await eachTikTokAds(client, async ctx => { for (const r of due.filter(d => d.organization_id === ctx.organizationId)) {
    const list = await readManager(ctx, { level: "campaign", since: r.period.since, until: r.period.until });
    const text = reportText({ name: r.name, company: await companyName(client, ctx.organizationId), since: r.period.since, until: r.period.until, totals: sumMetrics(list.map(c => c.metrics)), top: list.filter(c => c.metrics.cost > 0).sort((a, b) => b.metrics.cost - a.metrics.cost), url: panel(), brand: "TikTok Ads" });
    const sent = await notify(client, ctx.organizationId, "tiktok_ads_report", `tiktok_ads_report:${r.id}:${r.period.key}`, text); if (sent) queued++;
    await client.from("tiktok_ads_reports").update({ last_period: r.period.key, ...(sent ? { last_sent_at: now.toISOString() } : {}) }).eq("id", r.id);
  } return 0; }, [...new Set(due.map(d => String(d.organization_id)))]);
  return { queued };
}

/* ---------- Leads ---------- */
/** Forms of every company that turned the import on, once an hour. */
export async function runTikTokLeads(client: SupabaseClient) {
  const on = await client.from("tiktok_ads_settings").select("organization_id").eq("leads_enabled", true).limit(500); if (on.error) throw Error("Falha ao abrir as importações.");
  const r = await eachTikTokAds(client, importTikTokLeads, (on.data ?? []).map(x => String(x.organization_id))); return { checked: r.checked, failed: r.failed, imported: r.done.reduce((n, d) => n + d.imported, 0) };
}
