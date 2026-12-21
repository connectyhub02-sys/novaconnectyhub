import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, type AdsLeadsContext } from "./ads-leads-context";
import { managerMetrics, resultOf } from "./ads-manager-model";
import { accountAlerts, adAlerts, alertWhatsapp, budgetAlerts, readAlertSettings, spikeAlert, type AlertSettings, type NewAlert } from "./ads-alerts-model";
import { loadOwnerNoticeDelivery } from "@/lib/billing/account-notice-preferences";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";

const money = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n / 100 : 0; };
const list = (v: unknown) => (Array.isArray(metaRecord(v).data) ? metaRecord(v).data as unknown[] : []).map(metaRecord);

export async function loadMetaAdSettings(client: SupabaseClient, organizationId: string) {
  const row = await client.from("meta_ad_settings").select("alerts,lead_message,updated_at").eq("organization_id", organizationId).maybeSingle();
  if (row.error) throw Error("Não foi possível ler as configurações dos anúncios.");
  return { alerts: readAlertSettings(row.data?.alerts), leadMessage: metaRecord(row.data?.lead_message), updatedAt: row.data?.updated_at ?? null };
}
export async function saveMetaAdSettings(client: SupabaseClient, organizationId: string, actorId: string, patch: { alerts?: AlertSettings; lead_message?: Record<string, unknown> }) {
  const row = await client.from("meta_ad_settings").upsert({ organization_id: organizationId, ...patch, updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "organization_id" });
  if (row.error) throw Error("Não foi possível salvar.");
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "meta_ad_settings_save", target_table: "meta_ad_settings", metadata: { organization_id: organizationId, ...patch } });
}

/** Everything that deserves an alert now, read from Meta for the connected ad account. Reads only. */
export async function collectAlerts(ctx: AdsLeadsContext, settings: AlertSettings, now = new Date()): Promise<NewAlert[]> {
  const out: NewAlert[] = [];
  const acc = await adsLeadsGraph(ctx, ctx.adAccountId, { fields: "id,name,account_status,disable_reason,spend_cap,amount_spent,currency" }, false);
  const currency = typeof acc.currency === "string" ? acc.currency : "BRL";
  out.push(...accountAlerts({ id: ctx.adAccountId, name: String(acc.name || ctx.adAccountId), status: Number(acc.account_status) || 0, disableReason: Number(acc.disable_reason) || 0,
    spendCap: money(acc.spend_cap), amountSpent: money(acc.amount_spent), currency }));
  if (settings.kinds.ad_rejected) {
    const ads = await adsLeadsGraph(ctx, `${ctx.adAccountId}/ads`, { fields: "id,name,effective_status,ad_review_feedback", limit: "50",
      filtering: JSON.stringify([{ field: "ad.effective_status", operator: "IN", value: ["DISAPPROVED", "WITH_ISSUES"] }]) }, false).catch(() => ({}));
    out.push(...adAlerts(list(ads).map(a => { const global = metaRecord(metaRecord(a.ad_review_feedback).global);
      return { id: String(a.id), name: String(a.name || a.id), status: String(a.effective_status), reason: Object.values(global).filter(v => typeof v === "string").join(" ").trim() || null }; })));
  }
  if (settings.kinds.budget_ending) {
    const camps = await adsLeadsGraph(ctx, `${ctx.adAccountId}/campaigns`, { fields: "id,name,lifetime_budget,budget_remaining,effective_status", limit: "100",
      filtering: JSON.stringify([{ field: "campaign.effective_status", operator: "IN", value: ["ACTIVE"] }]) }, false).catch(() => ({}));
    out.push(...budgetAlerts(list(camps).filter(c => money(c.lifetime_budget) > 0).map(c => ({ id: String(c.id), name: String(c.name || c.id), lifetime: money(c.lifetime_budget), remaining: Number(c.budget_remaining) / 100, currency }))));
  }
  if (settings.kinds.cost_spike) {
    const fields = "campaign_id,campaign_name,objective,spend,impressions,reach,clicks,inline_link_clicks,actions,action_values,video_thruplay_watched_actions";
    const [today, week] = await Promise.all(["today", "last_7d"].map(preset => adsLeadsGraph(ctx, `${ctx.adAccountId}/insights`, { level: "campaign", date_preset: preset, fields, limit: "200", use_unified_attribution_setting: "true" }, false).catch(() => ({}))));
    const weekBy = new Map(list(week).map(r => [String(r.campaign_id), r]));
    const date = now.toISOString().slice(0, 10);
    for (const t of list(today)) {
      const w = weekBy.get(String(t.campaign_id)); if (!w) continue;
      const goal = String(t.objective ?? ""), mt = managerMetrics(t), mw = managerMetrics(w), rt = resultOf(mt, goal), rw = resultOf(mw, goal);
      if (!rt || !rw || /Alcance/.test(rt.label)) continue;
      const alert = spikeAlert({ id: String(t.campaign_id), name: String(t.campaign_name || t.campaign_id), currency, label: rt.label.replace(/s$/, ""), date,
        todaySpend: mt.spend, todayResults: rt.value, weekSpend: mw.spend, weekResults: rw.value }, settings.spikeFactor);
      if (alert) out.push(alert);
    }
  }
  return out.filter(a => settings.kinds[a.kind]);
}

/** Every company with Meta Ads connected: records new alerts, resolves the account ones that cleared and sends one WhatsApp per run. */
export async function runAdAlerts(client: SupabaseClient, now = new Date()) {
  const rows = await client.from("organization_integrations").select("organization_id").eq("provider_id", "meta-ads").eq("status", "connected").limit(500);
  if (rows.error) throw Error("Falha ao listar conexões Meta.");
  const result = { checked: 0, created: 0, notified: 0, failed: 0 };
  for (const r of rows.data ?? []) {
    const org = String(r.organization_id);
    try {
      const ctx = await loadAdsLeadsContext(client, org);
      if (!ctx.adAccountId || !ctx.scopes.some(s => s === "ads_read" || s === "ads_management")) continue;
      const { alerts: settings } = await loadMetaAdSettings(client, org);
      const found = await collectAlerts(ctx, settings, now);
      result.checked++;
      // Account alerts that no longer apply are marked resolved (kept, never deleted).
      const accountKeys = found.filter(a => ["account_blocked", "payment_failed", "spend_limit"].includes(a.kind)).map(a => a.dedupe);
      const open = await client.from("meta_ad_alerts").select("id,dedupe_key").eq("organization_id", org).in("kind", ["account_blocked", "payment_failed", "spend_limit"]).is("resolved_at", null);
      const cleared = (open.data ?? []).filter(o => !accountKeys.includes(String(o.dedupe_key))).map(o => o.id);
      if (cleared.length) await client.from("meta_ad_alerts").update({ resolved_at: now.toISOString() }).in("id", cleared);
      const fresh: NewAlert[] = [];
      for (const a of found) {
        const ins = await client.from("meta_ad_alerts").insert({ organization_id: org, kind: a.kind, dedupe_key: a.dedupe, severity: a.severity, title: a.title, message: a.message, object_id: a.objectId, metadata: a.metadata ?? {} }).select("id").maybeSingle();
        if (!ins.error && ins.data) fresh.push(a);
        else if (ins.error && ins.error.code !== "23505") throw Error(ins.error.message);
      }
      result.created += fresh.length;
      if (!fresh.length || !settings.whatsapp) continue;
      const owner = await loadOwnerNoticeDelivery(client, org);
      if (!owner.enabled || !owner.phone) continue;
      const company = await client.from("organizations").select("name").eq("id", org).maybeSingle();
      const message = alertWhatsapp(String(company.data?.name ?? "Sua empresa"), fresh, `${getAppBaseUrl()}/dashboard/trafego/meta-ads`);
      const key = `meta_ads_alert:${org}:${fresh.map(a => a.dedupe).sort().join("|")}`.slice(0, 480);
      const queued = await client.from("billing_notification_events").insert({ organization_id: org, event_type: "meta_ads_alert", dedupe_key: key, channel: "whatsapp", status: "pending",
        recipient_phone: owner.phone, message_preview: message.slice(0, 480), next_attempt_at: now.toISOString(), metadata: { source: "meta_ads_alert", message_body: message } });
      if (queued.error && queued.error.code !== "23505") throw Error(queued.error.message);
      await client.from("meta_ad_alerts").update({ notified_at: now.toISOString() }).eq("organization_id", org).in("dedupe_key", fresh.map(a => a.dedupe));
      result.notified++;
    } catch { result.failed++; }
  }
  return result;
}

export async function listAlerts(client: SupabaseClient, organizationId: string) {
  const rows = await client.from("meta_ad_alerts").select("id,kind,severity,title,message,object_id,created_at,read_at,resolved_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(50);
  if (rows.error) throw Error("Não foi possível carregar os avisos.");
  return rows.data ?? [];
}
export async function markAlertsRead(client: SupabaseClient, organizationId: string) {
  const r = await client.from("meta_ad_alerts").update({ read_at: new Date().toISOString() }).eq("organization_id", organizationId).is("read_at", null);
  if (r.error) throw Error("Não foi possível marcar como lidos.");
  return { ok: true };
}
