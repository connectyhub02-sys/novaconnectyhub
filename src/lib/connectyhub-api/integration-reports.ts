import "server-only";
import { organizationAnalyticsReport, organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { searchExplorer } from "@/lib/analytics/search-explorer";
import { bingReport, bingSites } from "@/lib/bing/api";
import { bingRange } from "@/lib/bing/model";
import { bingConnection, bingToken } from "@/lib/bing/storage";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { googleAdsRead } from "@/lib/google/ads-accounts";
import { merchantServiceAuthorization } from "@/lib/google/merchant-platform";
import { merchantOverview } from "@/lib/google/merchant-service";
import { childPath, googleAccountPath, scopeGranted, serviceAvailable } from "@/lib/google/services-policy";
import { getServiceConnection } from "@/lib/google/services-store";
import { gtmContainers } from "@/lib/google/tagmanager-service";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";
import type { IntegrationRoute } from "./integration-policy";

function unavailable(): never {
  throw new GatewayHttpError(409, "asset_unavailable", "Confira a conexão, as permissões e a seleção do recurso no painel da empresa.");
}

export async function integrationReport(auth: GatewayAuthContext, service: IntegrationRoute, params: URLSearchParams) {
  const { client, apiClient: { organization_id: org } } = auth;
  if (service === "bing") {
    const { token, connection } = await bingToken(client, org);
    const site = connection.site_url;
    if (!site || !(await bingSites(token)).some(s => s.url === site && s.verified)) unavailable();
    const report = await bingReport(token, site, bingRange(params.get("days")));
    const latest = await bingConnection(client, org);
    if (!latest || latest.revision !== connection.revision || latest.status !== "connected" || latest.site_url !== site) unavailable();
    return { site, report };
  }
  if (service === "merchant" || service === "tagmanager") {
    if (!serviceAvailable(service, false)) unavailable();
    const row = await getServiceConnection(client, org, service);
    if (!row?.account_path || row.config.disabled || row.organization_id !== org) unavailable();
    const account = googleAccountPath(service, row.account_path);
    let data;
    if (service === "merchant") {
      const { token, integration } = await merchantServiceAuthorization(client, row, org);
      if (!scopeGranted(integration.scopes ?? [], "content")) unavailable();
      const overview = await merchantOverview(token, account);
      // Return counts, never raw shipping policies, feed credentials or provider errors.
      const count = (name: string) => {
        const value = overview[name]?.data;
        return Array.isArray(value) ? value.length : null;
      };
      data = { account, source: row.config.dataSource ?? null, products: count("products"), issues: count("issues"), sources: count("sources"),
        returnPolicies: count("returns"), automatic: row.automatic, lastRunAt: row.last_run_at };
    } else {
      const { token, integration } = await organizationAnalyticsToken(client, org, null);
      if (!scopeGranted(integration.scopes ?? [], "tagmanager.readonly") || !row.config.containerPath) unavailable();
      const path = childPath(row.config.containerPath, account, "containers");
      const container = (await gtmContainers(token, account)).find(c => c.path === path);
      if (!container) unavailable();
      data = { path, versionPath: row.config.versionPath ?? null, fingerprint: row.config.fingerprint ?? null, ids: row.config.ids ?? [], name: container.name, publicId: container.publicId, published: row.config.published === true };
    }
    const latest = await getServiceConnection(client, org, service);
    if (!latest || latest.updated_at !== row.updated_at || latest.account_path !== account || latest.config.disabled) unavailable();
    return data;
  }
  if (service !== "analytics" && service !== "search" && service !== "ads") unavailable();
  const permission = { analytics: "analytics.readonly", search: "webmasters.readonly", ads: "adwords" } as const;
  const { token, integration } = await organizationAnalyticsToken(client, org, permission[service]);
  const metadata = integration.metadata;
  let data;
  if (service === "analytics") {
    const property = String(metadata?.analytics_property_id || "");
    if (!property || !resourceAllowed(metadata, "analytics", property)) unavailable();
    data = await organizationAnalyticsReport(token, property);
  } else if (service === "search") {
    const site = String(metadata?.search_console_site_url || "");
    if (!site || !resourceAllowed(metadata, "search", site)) unavailable();
    data = { site, report: await searchExplorer(token, site, params) };
  } else {
    const id = String(metadata?.selected_customer_id || "");
    if (!/^\d{10}$/.test(id) || !resourceAllowed(metadata, "google_ads", id)) unavailable();
    const login = metadata?.selected_login_customer_id || null;
    if (login && (!/^\d{10}$/.test(login) || !resourceAllowed(metadata, "google_ads", login))) unavailable();
    const config = await loadGoogleGuidedOAuthConfig({ client });
    const result = await googleAdsRead(token, config, id,
      "SELECT customer.id, customer.currency_code, campaign.id, campaign.name, campaign.status, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM campaign WHERE segments.date DURING LAST_30_DAYS ORDER BY metrics.cost_micros DESC LIMIT 100", login);
    data = { customerId: id, campaigns: (result.results ?? []).map((r: {customer:{id:string;currencyCode:string};campaign:unknown;metrics:unknown}) => {
      if (String(r.customer.id) !== id) unavailable();
      return { currencyCode: r.customer.currencyCode, campaign: r.campaign, metrics: r.metrics };
    }) };
  }
  const latest = await client.from("organization_integrations").select("status,updated_at")
    .eq("organization_id", org).eq("id", integration.id).maybeSingle();
  if (latest.error || latest.data?.status !== "connected" || latest.data.updated_at !== integration.updated_at) unavailable();
  return data;
}
