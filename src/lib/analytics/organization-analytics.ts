import "server-only";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import type { AnalyticsReport } from "./platform-analytics";

export type AnalyticsProperty = { id: string; name: string };
type GoogleReport = { rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[] };
export class OrganizationAnalyticsError extends Error {
  constructor(message: string, public status = 422) { super(message); }
}

/** Only this organization's connected Google grant is eligible. Never use a platform reader/token. */
export async function organizationAnalyticsToken(client: SupabaseClient, organizationId: string, permission: "analytics.readonly" | "webmasters.readonly" | "adwords" | null = "analytics.readonly") {
  const { data: integration, error } = await client.from("organization_integrations")
    .select("id,status,metadata,scopes,updated_at").eq("organization_id", organizationId).eq("provider_id", "google-growth").maybeSingle();
  if (error) throw new OrganizationAnalyticsError("Não foi possível consultar a conexão Google.", 503);
  if (integration?.status !== "connected") throw new OrganizationAnalyticsError("Conecte o Google desta empresa para consultar seus serviços.");
  if (permission && !integration.scopes?.includes(`https://www.googleapis.com/auth/${permission}`) && !integration.scopes?.includes(permission)) {
    throw new OrganizationAnalyticsError(`Reconecte o Google e autorize a leitura do ${permission === "analytics.readonly" ? "Analytics" : permission === "adwords" ? "Google Ads" : "Search Console"}.`);
  }
  const credential = await client.from("integration_credentials").select("encrypted_value")
    .eq("scope", "organization").eq("organization_id", organizationId).eq("integration_id", "google-ads")
    .eq("env_name", "GOOGLE_ADS_REFRESH_TOKEN").maybeSingle();
  if (credential.error || !credential.data?.encrypted_value) throw new OrganizationAnalyticsError("Reconecte o Google desta empresa.");
  let refreshToken: string;
  try { refreshToken = decryptCredentialValue(credential.data.encrypted_value); }
  catch { throw new OrganizationAnalyticsError("Reconecte o Google desta empresa."); }
  const config = await loadGoogleGuidedOAuthConfig({ client });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: config.clientId, client_secret: config.clientSecret }),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || typeof body?.access_token !== "string") throw new OrganizationAnalyticsError("A autorização Google expirou ou foi revogada. Reconecte esta empresa.");
  return { token: body.access_token as string, integration };
}

export async function listAnalyticsProperties(token: string): Promise<AnalyticsProperty[]> {
  const properties: AnalyticsProperty[] = [];
  let pageToken = "";
  for (let page = 0; page < 20; page++) {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
    url.searchParams.set("pageSize", "200");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new OrganizationAnalyticsError("Não foi possível listar as propriedades. Confira a permissão de leitura do Analytics e tente novamente.", 502);
    const data = await response.json();
    for (const account of data.accountSummaries ?? []) for (const property of account.propertySummaries ?? []) {
      const match = /^properties\/(\d+)$/.exec(property.property ?? "");
      if (match) properties.push({ id: match[1], name: String(property.displayName || match[1]) });
    }
    pageToken = data.nextPageToken ?? "";
    if (!pageToken) return properties;
  }
  throw new OrganizationAnalyticsError("A conta possui muitas propriedades. Tente uma conta Google com acesso somente às propriedades desta empresa.");
}

export async function selectAnalyticsProperty(client: SupabaseClient, organizationId: string, propertyId: string) {
  if (!/^\d{1,20}$/.test(propertyId)) throw new OrganizationAnalyticsError("Escolha uma propriedade válida.");
  const { token, integration } = await organizationAnalyticsToken(client, organizationId);
  if (!resourceAllowed(integration.metadata, "analytics", propertyId)) throw new OrganizationAnalyticsError("Esta propriedade foi excluída desta operação.", 403);
  const properties = await listAnalyticsProperties(token);
  const property = properties.find(item => item.id === propertyId);
  if (!property) throw new OrganizationAnalyticsError("Propriedade fora da conexão Google desta empresa.", 403);
  const saved = await client.from("organization_integrations").update({
    metadata: { ...integration.metadata, analytics_property_id: property.id, analytics_property_name: property.name }, updated_at: new Date().toISOString(),
  }).eq("id", integration.id).eq("organization_id", organizationId).eq("updated_at", integration.updated_at).select("id").maybeSingle();
  if (saved.error || !saved.data) throw new OrganizationAnalyticsError("A conexão mudou. Atualize a página e selecione novamente.", 409);
  return property;
}

export async function organizationAnalyticsReport(token: string, propertyId: string): Promise<AnalyticsReport> {
  if (!/^\d{1,20}$/.test(propertyId)) throw new OrganizationAnalyticsError("Selecione a propriedade do Analytics desta empresa.");
  const report: AnalyticsReport = { status: "connected", detail: "Dados da propriedade escolhida por esta empresa. Relatórios consolidados podem levar 24–48 horas para atualizar.", propertyId,
    measurementId: "", generatedAt: new Date().toISOString(), users: null, sessions: null, views: null, realtimeUsers: null, pages: [], sources: [] };
  const run = async (body: unknown, realtime = false): Promise<GoogleReport> => {
    const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${realtime ? "runRealtimeReport" : "runReport"}`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!response.ok) throw new OrganizationAnalyticsError("O Google não disponibilizou o relatório. Confira o acesso à propriedade selecionada ou tente novamente.", 502);
    return response.json();
  };
  const range = { dateRanges: [{ startDate: "29daysAgo", endDate: "today" }] };
  const [totals, pages, sources, realtime] = await Promise.allSettled([
    run({ ...range, metrics: [{ name: "totalUsers" }, { name: "sessions" }, { name: "screenPageViews" }] }),
    run({ ...range, dimensions: [{ name: "pagePath" }], metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }], orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: 10 }),
    run({ ...range, dimensions: [{ name: "sessionSourceMedium" }], metrics: [{ name: "sessions" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 10 }),
    run({ metrics: [{ name: "activeUsers" }] }, true),
  ]);
  if (totals.status === "rejected") throw totals.reason;
  const n = (value?: string) => Number(value || 0);
  const metrics = totals.value.rows?.[0]?.metricValues;
  report.users = n(metrics?.[0]?.value); report.sessions = n(metrics?.[1]?.value); report.views = n(metrics?.[2]?.value);
  if (pages.status === "fulfilled") report.pages = (pages.value.rows ?? []).map(row => ({ path: row.dimensionValues?.[0]?.value || "/", views: n(row.metricValues?.[0]?.value), users: n(row.metricValues?.[1]?.value) }));
  if (sources.status === "fulfilled") report.sources = (sources.value.rows ?? []).map(row => ({ source: row.dimensionValues?.[0]?.value || "(not set)", sessions: n(row.metricValues?.[0]?.value) }));
  if (realtime.status === "fulfilled") report.realtimeUsers = n(realtime.value.rows?.[0]?.metricValues?.[0]?.value);
  if ([pages, sources, realtime].some(result => result.status === "rejected")) report.detail += " Parte dos relatórios está temporariamente indisponível.";
  return report;
}
