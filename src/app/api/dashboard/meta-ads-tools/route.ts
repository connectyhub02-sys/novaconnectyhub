import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { listAlerts, loadMetaAdSettings, markAlertsRead, saveMetaAdSettings } from "@/lib/meta/ads-alerts";
import { readAlertSettings } from "@/lib/meta/ads-alerts-model";
import { parseLeadMessage } from "@/lib/meta/lead-message-model";
import { listLeadMessages } from "@/lib/meta/lead-first-message";
import { readAdsPaymentSummary } from "@/lib/meta/ads-payment";
import { loadAdsLeadsContext } from "@/lib/meta/ads-leads-context";
import { readNicheInsights } from "@/lib/meta/niche-insights";
import { officialConnection, listOfficialTemplates } from "@/lib/meta/whatsapp-cloud";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir." },
  statusForDashboardCompanyScopeError(e, e instanceof AnalyticsAccessError ? e.status : 400));

/** Meta Ads tools: alerts, payment of the ad account, first message to form leads and niche research. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const p = new URL(request.url).searchParams, view = p.get("view");
    if (view === "alerts") {
      const [alerts, settings] = await Promise.all([listAlerts(client, organizationId), loadMetaAdSettings(client, organizationId)]);
      return json({ alerts, settings: settings.alerts });
    }
    if (view === "payment") return json(await readAdsPaymentSummary(await loadAdsLeadsContext(client, organizationId)));
    if (view === "lead_message") {
      const [settings, sends, connection] = await Promise.all([loadMetaAdSettings(client, organizationId), listLeadMessages(client, organizationId), officialConnection(client, organizationId).catch(() => null)]);
      const templates = connection ? (await listOfficialTemplates(client, connection).catch(() => [])).filter(t => t.status === "APPROVED" && t.category !== "AUTHENTICATION")
        .map(t => ({ name: t.name, language: t.language, category: t.category, body: t.components.find(c => c.type === "BODY")?.text ?? "" })) : [];
      const forms = await client.from("meta_lead_forms").select("form_id,name").eq("organization_id", organizationId).eq("enabled", true).limit(100);
      return json({ settings: settings.leadMessage, sends, official: Boolean(connection), templates, forms: (forms.data ?? []).map(f => ({ id: String(f.form_id), name: String(f.name ?? f.form_id) })) });
    }
    if (view === "niche") return json(await readNicheInsights(client, organizationId, p.get("q")));
    throw Error("Consulta inválida.");
  } catch (e) { return failure(e); }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ads-tools", maxPayloadBytes: 12000, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request);
    const raw = await request.text();
    if (raw.length > 12000) throw Error("Dados inválidos.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (body.action === "alerts_save") { const alerts = readAlertSettings(body.settings); await saveMetaAdSettings(client, organizationId, workspace.user.id, { alerts }); return json({ settings: alerts }); }
    if (body.action === "alerts_read") return json(await markAlertsRead(client, organizationId));
    if (body.action === "lead_message_save") {
      const lead = parseLeadMessage(body.settings);
      if (lead.enabled && body.confirm !== true) throw Error("Confirme que a pessoa foi avisada no formulário de que será chamada no WhatsApp.");
      await saveMetaAdSettings(client, organizationId, workspace.user.id, { lead_message: lead });
      return json({ settings: lead });
    }
    throw Error("Ação inválida.");
  } catch (e) { return failure(e); }
}
