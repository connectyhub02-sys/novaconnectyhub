import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadOwnerNoticeDelivery } from "@/lib/billing/account-notice-preferences";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { alertWhatsapp } from "@/lib/meta/ads-alerts-model";
import { duePeriod, type ReportSchedule } from "@/lib/meta/ads-reports-model";
import { todayIn } from "@/lib/meta/date-presets";
import { changeBudget, setStatus } from "./actions";
import { describeRule, findAlerts, nextBudget, parseRule, readAlertSettings, reportText, ruleTargets, type NewAlert, type RuleConfig } from "./automation-model";
import { auditGoogleAds, loadGoogleAds, type GoogleAdsContext } from "./client";
import { readManager, readOverview, readTerms } from "./manager";
import { sumMetrics } from "./model";

const uuid = /^[0-9a-f-]{36}$/i, panel = () => `${getAppBaseUrl()}/dashboard/trafego/google-ads`;
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export async function loadGoogleAdsSettings(client: SupabaseClient, organizationId: string) {
  const r = await client.from("google_ads_settings").select("alerts,leads_enabled,sales_enabled,sales_conversion_action").eq("organization_id", organizationId).maybeSingle();
  if (r.error) throw Error("Não foi possível ler as configurações.");
  return { alerts: readAlertSettings(r.data?.alerts), leads: r.data?.leads_enabled === true, sales: r.data?.sales_enabled === true, salesAction: (r.data?.sales_conversion_action as string | null) ?? null };
}
export async function saveGoogleAdsSettings(client: SupabaseClient, organizationId: string, actorId: string, patch: Record<string, unknown>) {
  const r = await client.from("google_ads_settings").upsert({ organization_id: organizationId, ...patch, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
  if (r.error) throw Error("Não foi possível salvar.");
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "google_ads_settings_save", target_table: "google_ads_settings", metadata: { organization_id: organizationId, ...patch } });
}
/** Companies with a connected Google and an advertiser account chosen; one that fails never stops the others. */
export async function eachGoogleAds<T>(client: SupabaseClient, run: (ctx: GoogleAdsContext) => Promise<T>, only?: string[]) {
  let q = client.from("organization_integrations").select("organization_id,metadata").eq("provider_id", "google-growth").eq("status", "connected").not("metadata->>selected_customer_id", "is", null);
  if (only) q = q.in("organization_id", only);
  const rows = only && !only.length ? { data: [], error: null } : await q.limit(500); if (rows.error) throw Error("Falha ao listar conexões Google.");
  const result = { checked: 0, failed: 0, done: [] as T[] };
  for (const r of rows.data ?? []) try { result.done.push(await run(await loadGoogleAds(client, String(r.organization_id)))); result.checked++; } catch { result.failed++; }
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
export async function runGoogleAlerts(client: SupabaseClient) {
  return eachGoogleAds(client, async ctx => {
    const org = ctx.organizationId, date = todayIn(), { alerts: settings } = await loadGoogleAdsSettings(client, org), campaigns = await readManager(ctx, { level: "campaign", since: date, until: date });
    // An account without a campaign turned on costs one question at Google, not five.
    const running = campaigns.some(c => c.status === "ENABLED" && !c.ended), over = await readOverview(ctx, date, date);
    const [ads, week, terms] = running ? await Promise.all([readManager(ctx, { level: "ad", since: date, until: date }), readManager(ctx, { level: "campaign", since: shift(date, -7), until: shift(date, -1) }), readTerms(ctx, shift(date, -30), shift(date, -1))]) : [[], [], []];
    const bad = terms.filter(t => t.advice === "block");
    const found = findAlerts({ account: over.account, campaigns, ads, today: campaigns, week, wasted: { terms: bad.length, cost: bad.reduce((n, t) => n + t.metrics.cost, 0), top: bad.map(t => t.term) }, date, month: date.slice(0, 7) }, settings);
    const keys = found.map(a => a.dedupe), open = await client.from("google_ads_alerts").select("id,dedupe_key").eq("organization_id", org).in("kind", ["account", "ad_rejected", "not_running"]).is("resolved_at", null);
    const cleared = (open.data ?? []).filter(o => !keys.includes(String(o.dedupe_key))).map(o => o.id); if (cleared.length) await client.from("google_ads_alerts").update({ resolved_at: new Date().toISOString() }).in("id", cleared);
    const fresh: NewAlert[] = [];
    for (const a of found) { const r = await client.from("google_ads_alerts").insert({ organization_id: org, kind: a.kind, dedupe_key: a.dedupe, severity: a.severity, title: a.title.slice(0, 160), message: a.message.slice(0, 1200), object_id: a.objectId }).select("id").maybeSingle(); if (!r.error && r.data) fresh.push(a); else if (r.error && r.error.code !== "23505") throw Error(r.error.message); }
    if (fresh.length && settings.whatsapp && await notify(client, org, "google_ads_alert", `google_ads_alert:${org}:${fresh.map(a => a.dedupe).sort().join("|")}`, alertWhatsapp(await companyName(client, org), fresh, panel()).replace("Aviso dos anúncios", "Aviso do Google Ads")))
      await client.from("google_ads_alerts").update({ notified_at: new Date().toISOString() }).eq("organization_id", org).in("dedupe_key", fresh.map(a => a.dedupe));
    return fresh.length;
  });
}
export async function listGoogleAlerts(client: SupabaseClient, organizationId: string) {
  const r = await client.from("google_ads_alerts").select("id,kind,severity,title,message,object_id,created_at,read_at,resolved_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(100);
  if (r.error) throw Error("Não foi possível carregar os avisos."); return r.data ?? [];
}
export async function markGoogleAlertsRead(client: SupabaseClient, organizationId: string) { await client.from("google_ads_alerts").update({ read_at: new Date().toISOString() }).eq("organization_id", organizationId).is("read_at", null); return { ok: true }; }

/* ---------- Rules ---------- */
export async function listRules(client: SupabaseClient, organizationId: string) {
  const r = await client.from("google_ads_rules").select("id,name,config,enabled,last_run_at,last_result,customer_id").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(50);
  if (r.error) throw Error("Não foi possível abrir as regras."); return (r.data ?? []).map(x => ({ ...x, summary: describeRule(x.config as RuleConfig) }));
}
export async function previewRule(ctx: GoogleAdsContext, raw: unknown) {
  const { config } = parseRule(raw), today = todayIn(), rows = ruleTargets(config, await readManager(ctx, { level: config.level, since: shift(today, -config.days), until: shift(today, -1) }));
  return { summary: describeRule(config), items: rows.map(r => ({ id: r.id, name: r.name, campaign: r.campaignName, cost: r.metrics.cost, clicks: r.metrics.clicks, conversions: r.metrics.conversions, daily: r.daily, next: config.action.startsWith("budget_") && r.daily && !r.sharedBudget ? nextBudget(config, r.daily) : null })) };
}
export async function saveRule(ctx: GoogleAdsContext, actorId: string, raw: Record<string, unknown>) {
  const { name, config } = parseRule(raw), enabled = raw.enabled === true;
  if (enabled && raw.agree !== true) throw Error("Confirme que a regra pode agir sozinha.");
  const id = typeof raw.id === "string" && uuid.test(raw.id) ? raw.id : null, values = { name, config, enabled, customer_id: ctx.customerId, updated_at: new Date().toISOString() };
  const r = id ? await ctx.client.from("google_ads_rules").update(values).eq("id", id).eq("organization_id", ctx.organizationId).is("archived_at", null).select("id").maybeSingle() : await ctx.client.from("google_ads_rules").insert({ organization_id: ctx.organizationId, created_by: actorId, ...values }).select("id").single();
  if (r.error || !r.data) throw Error("Não foi possível salvar a regra.");
  await auditGoogleAds(ctx, actorId, "rule_save", { rule_id: r.data.id, name, enabled }); return { ok: true, id: r.data.id };
}
export async function toggleRule(ctx: GoogleAdsContext, actorId: string, id: string, patch: { enabled?: boolean; archive?: boolean; agree?: boolean }) {
  if (!uuid.test(id)) throw Error("Regra inválida."); if (patch.enabled && !patch.agree) throw Error("Confirme que a regra pode agir sozinha.");
  const r = await ctx.client.from("google_ads_rules").update({ ...(patch.archive ? { archived_at: new Date().toISOString(), enabled: false } : { enabled: patch.enabled === true, customer_id: ctx.customerId }), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", ctx.organizationId).is("archived_at", null).select("name").maybeSingle();
  if (r.error || !r.data) throw Error("Regra não encontrada."); await auditGoogleAds(ctx, actorId, "rule_save", { rule_id: id, name: r.data.name, enabled: patch.enabled === true, archived: patch.archive === true }); return { ok: true };
}
/** Each rule acts at most once a day, after 6h, on complete days. It never runs in an account other than the one it was made for. */
export async function runGoogleRules(client: SupabaseClient, now = new Date()) {
  const today = todayIn("America/Sao_Paulo", now), hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(now)); if (hour < 6) return { ran: 0 };
  const rules = await client.from("google_ads_rules").select("*").eq("enabled", true).is("archived_at", null).or(`last_run_at.is.null,last_run_at.lt.${today}T03:00:00Z`).limit(500); if (rules.error) throw Error("Falha ao abrir as regras.");
  let ran = 0;
  await eachGoogleAds(client, async ctx => { for (const rule of (rules.data ?? []).filter(r => r.organization_id === ctx.organizationId && r.customer_id === ctx.customerId)) {
    const claim = await client.from("google_ads_rules").update({ last_run_at: now.toISOString() }).eq("id", rule.id).eq("enabled", true).or(`last_run_at.is.null,last_run_at.lt.${today}T03:00:00Z`).select("id").maybeSingle(); if (!claim.data) continue;
    const done: string[] = [], failed: string[] = [];
    try {
      const { config } = parseRule(rule), rows = ruleTargets(config, await readManager(ctx, { level: config.level, since: shift(today, -config.days), until: shift(today, -1) })), reason = `Regra: ${rule.name}`;
      for (const r of rows) try {
        if (config.action === "pause") await setStatus(ctx, null, config.level, [r.id], "PAUSED", undefined, reason);
        else if (config.action === "enable") await setStatus(ctx, null, config.level, [r.id], "ENABLED", r.daily !== null ? { [r.id]: r.daily } : undefined, reason);
        else if (config.action !== "notify") { const next = r.daily && !r.sharedBudget ? nextBudget(config, r.daily) : null; if (!next) continue; await changeBudget(ctx, null, r.id, next, next, reason); done.push(`${r.name}: ${next.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} por dia`); continue; }
        done.push(r.name);
      } catch (e) { failed.push(`${r.name}: ${e instanceof Error ? e.message.slice(0, 120) : "falhou"}`); }
      if (done.length) await notify(client, ctx.organizationId, "google_ads_rule", `google_ads_rule:${rule.id}:${today}`, `🤖 *Regra do Google Ads: ${rule.name}*\n\n${describeRule(config)}\n\n${config.action === "notify" ? "Encontrado" : "Feito em"}:\n${done.slice(0, 10).map(d => `• ${d}`).join("\n")}\n\nVer no painel: ${panel()}`);
      if (done.length || failed.length) await auditGoogleAds(ctx, null, "rule_run", { rule_id: rule.id, name: rule.name, done: done.slice(0, 50), failed: failed.slice(0, 20) });
    } catch (e) { failed.push(e instanceof Error ? e.message.slice(0, 200) : "falhou"); }
    await client.from("google_ads_rules").update({ last_result: { done: done.slice(0, 50), failed: failed.slice(0, 20) } }).eq("id", rule.id); ran++;
  } return 0; }, [...new Set((rules.data ?? []).map(r => String(r.organization_id)))]);
  return { ran };
}

/* ---------- Reports ---------- */
export async function listGoogleReports(client: SupabaseClient, organizationId: string) {
  const [r, owner] = await Promise.all([client.from("google_ads_reports").select("id,name,schedule,last_sent_at").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(50), loadOwnerNoticeDelivery(client, organizationId).catch(() => null)]);
  if (r.error) throw Error("Não foi possível abrir os relatórios."); return { reports: r.data ?? [], phone: owner?.enabled && owner.phone ? `•••• ${String(owner.phone).slice(-4)}` : null };
}
export async function saveGoogleReport(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  const name = String(raw.name ?? "").trim().slice(0, 80), schedule = raw.schedule === "daily" || raw.schedule === "weekly" ? raw.schedule : "none", id = typeof raw.id === "string" && uuid.test(raw.id) ? raw.id : null; if (name.length < 2) throw Error("Dê um nome ao relatório.");
  const r = id ? await client.from("google_ads_reports").update({ name, schedule, ...(raw.archive === true ? { archived_at: new Date().toISOString(), schedule: "none" } : {}), updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", organizationId).select("id").maybeSingle() : await client.from("google_ads_reports").insert({ organization_id: organizationId, name, schedule, created_by: actorId }).select("id").single();
  if (r.error || !r.data) throw Error("Não foi possível salvar o relatório."); return { ok: true };
}
export async function sendGoogleReports(client: SupabaseClient, now = new Date()) {
  const rows = await client.from("google_ads_reports").select("id,organization_id,name,schedule,last_period").is("archived_at", null).neq("schedule", "none").limit(500); if (rows.error) throw Error("Falha ao abrir os relatórios.");
  const due = (rows.data ?? []).flatMap(r => { const period = duePeriod(r.schedule as ReportSchedule, now, r.last_period); return period ? [{ ...r, period }] : []; }); let queued = 0;
  await eachGoogleAds(client, async ctx => { for (const r of due.filter(d => d.organization_id === ctx.organizationId)) {
    const list = await readManager(ctx, { level: "campaign", since: r.period.since, until: r.period.until });
    const text = reportText({ name: r.name, company: await companyName(client, ctx.organizationId), since: r.period.since, until: r.period.until, totals: sumMetrics(list.map(c => c.metrics)), top: list.filter(c => c.metrics.cost > 0).sort((a, b) => b.metrics.cost - a.metrics.cost), url: panel() });
    const sent = await notify(client, ctx.organizationId, "google_ads_report", `google_ads_report:${r.id}:${r.period.key}`, text); if (sent) queued++;
    await client.from("google_ads_reports").update({ last_period: r.period.key, ...(sent ? { last_sent_at: now.toISOString() } : {}) }).eq("id", r.id);
  } return 0; }, [...new Set(due.map(d => String(d.organization_id)))]);
  return { queued };
}
