import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAdsManager } from "./ads-manager";
import { resultOf, sumManager, type ManagerMetrics } from "./ads-manager-model";
import { duePeriod, parseReport, reportMessage, type ReportSchedule } from "./ads-reports-model";
import { loadOwnerNoticeDelivery } from "@/lib/billing/account-notice-preferences";
import { getAppBaseUrl } from "@/lib/sales-catalog/mercado-pago";

/** Saved views of the Ads Manager, and the daily or weekly summary sent by WhatsApp to the account owner. */
const table = "meta_ad_reports";
async function audit(client: SupabaseClient, actorId: string | null, organizationId: string, event: string, metadata: Record<string, unknown>) {
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: event, target_table: table, metadata: { organization_id: organizationId, ...metadata } });
}

export async function listReports(client: SupabaseClient, organizationId: string) {
  const rows = await client.from(table).select("id,name,config,schedule,last_sent_at,created_at").eq("organization_id", organizationId).is("archived_at", null).order("created_at", { ascending: false }).limit(50);
  if (rows.error) throw Error("Não foi possível abrir os relatórios salvos.");
  const owner = await loadOwnerNoticeDelivery(client, organizationId).catch(() => null);
  return { reports: rows.data ?? [], whatsapp: owner ? { phone: owner.phone ? `•••• ${String(owner.phone).slice(-4)}` : null, enabled: owner.enabled } : null };
}

export async function saveReport(client: SupabaseClient, organizationId: string, actorId: string, raw: Record<string, unknown>) {
  const { name, schedule, config } = parseReport(raw);
  const id = typeof raw.id === "string" && /^[0-9a-f-]{36}$/i.test(raw.id) ? raw.id : null;
  const result = id
    ? await client.from(table).update({ name, schedule, config, updated_at: new Date().toISOString() }).eq("id", id).eq("organization_id", organizationId).is("archived_at", null).select("id").maybeSingle()
    : await client.from(table).insert({ organization_id: organizationId, name, schedule, config, created_by: actorId }).select("id").single();
  if (result.error || !result.data) throw Error("Não foi possível salvar o relatório.");
  await audit(client, actorId, organizationId, "meta_report_save", { report_id: result.data.id, name, schedule });
  return { ok: true, id: result.data.id };
}

export async function archiveReport(client: SupabaseClient, organizationId: string, actorId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw Error("Relatório inválido.");
  const result = await client.from(table).update({ archived_at: new Date().toISOString(), schedule: "none" }).eq("id", id).eq("organization_id", organizationId).is("archived_at", null).select("id,name").maybeSingle();
  if (result.error || !result.data) throw Error("Relatório não encontrado.");
  await audit(client, actorId, organizationId, "meta_report_archive", { report_id: id, name: result.data.name });
  return { ok: true };
}

/** Runs every hour: queues each due summary once per period, through the owner's notice WhatsApp (respecting opt-out). */
export async function sendDueReports(client: SupabaseClient, now = new Date()) {
  const rows = await client.from(table).select("id,organization_id,name,config,schedule,last_period").is("archived_at", null).neq("schedule", "none").limit(500);
  if (rows.error) throw Error("Não foi possível carregar os relatórios agendados.");
  let queued = 0, skipped = 0, failed = 0;
  for (const r of rows.data ?? []) {
    const period = duePeriod(r.schedule as ReportSchedule, now, r.last_period);
    if (!period) continue;
    try {
      const owner = await loadOwnerNoticeDelivery(client, r.organization_id);
      if (!owner.enabled || !owner.phone) { skipped++; await client.from(table).update({ last_period: period.key }).eq("id", r.id); continue; }
      const { config } = parseReport({ name: r.name, config: r.config });
      const report = await readAdsManager(client, r.organization_id, { level: config.level, since: period.since, until: period.until });
      const metrics = report.rows.map(x => x.metrics).filter((m): m is ManagerMetrics => Boolean(m));
      const totals = sumManager(metrics);
      const results = report.rows.map(x => ({ name: x.name, spend: x.metrics?.spend ?? 0, result: resultOf(x.metrics, x.goal) }));
      const labels = [...new Set(results.filter(x => x.result?.value).map(x => x.result!.label))];
      const org = await client.from("organizations").select("name").eq("id", r.organization_id).maybeSingle();
      const message = reportMessage({ reportName: r.name, company: String(org.data?.name ?? "Sua empresa"), since: period.since, until: period.until,
        totals: { spend: totals.spend, results: results.reduce((n, x) => n + (x.result?.value ?? 0), 0), resultLabel: labels.length === 1 ? labels[0] : "Resultados", impressions: totals.impressions, linkClicks: totals.linkClicks },
        top: results.filter(x => x.spend > 0).sort((a, b) => b.spend - a.spend).map(x => ({ name: x.name, spend: x.spend, results: x.result?.value ?? 0, label: x.result?.label ?? "resultados" })),
        panelUrl: `${getAppBaseUrl()}/dashboard/trafego/meta-ads` });
      const insert = await client.from("billing_notification_events").insert({ organization_id: r.organization_id, event_type: "meta_ads_report", dedupe_key: `meta_ads_report:${r.id}:${period.key}`,
        channel: "whatsapp", status: "pending", recipient_phone: owner.phone, message_preview: message.slice(0, 480), next_attempt_at: now.toISOString(),
        metadata: { source: "meta_ads_report", report_id: r.id, message_body: message } });
      // A duplicate key means it was already queued for this period: never send twice.
      if (insert.error && insert.error.code !== "23505") throw Error(insert.error.message);
      await client.from(table).update({ last_period: period.key, last_sent_at: now.toISOString() }).eq("id", r.id);
      queued++;
    } catch (e) {
      failed++;
      await audit(client, null, r.organization_id, "meta_report_failed", { report_id: r.id, period: period.key, reason: e instanceof Error ? e.message.slice(0, 300) : "erro" }).catch(() => {});
    }
  }
  return { queued, skipped, failed };
}
