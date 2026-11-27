import { NextResponse } from "next/server";
import { googleHubAccess } from "@/lib/google/hub-access";
import { organizationAnalyticsToken, listAnalyticsProperties, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { searchSites } from "@/lib/analytics/search-explorer";
import { analyticsStreams, discoverAdditionalGoogleServices, hasGoogleScope } from "@/lib/google/service-discovery";
import { googleStoreTagFromRow } from "@/lib/google/store-tag-policy";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error ? e.message : "Consulta indisponível." }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422));
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request);
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId, null);
    const propertyId = new URL(request.url).searchParams.get("propertyId");
    if (propertyId) return json({ streams: await analyticsStreams(token, propertyId) });
    const scopes: string[] = integration.scopes ?? [];
    const [properties, sites, services, tag] = await Promise.allSettled([
      hasGoogleScope(scopes, "analytics.readonly") ? listAnalyticsProperties(token) : Promise.reject(new Error("Autorize o Analytics.")),
      hasGoogleScope(scopes, "webmasters.readonly") ? searchSites(token) : Promise.reject(new Error("Autorize o Search Console.")),
      discoverAdditionalGoogleServices(token, scopes),
      ctx.client.from("google_store_tags").select("measurement_id,ads_conversion_id,lead_label,enabled").eq("organization_id", ctx.organizationId).maybeSingle(),
    ]);
    return json({ connected: true, siteUrl: ctx.siteUrl, platform: ctx.platform, scopes,
      properties: properties.status === "fulfilled" ? properties.value : [],
      sites: sites.status === "fulfilled" ? sites.value : [], services: services.status === "fulfilled" ? services.value : [],
      selection: { propertyId: integration.metadata?.analytics_property_id || "", streamId: integration.metadata?.analytics_stream_id || "", siteUrl: integration.metadata?.search_console_site_url || "", customerId: integration.metadata?.selected_customer_id || "" },
      tag: tag.status === "fulfilled" && !tag.value.error ? googleStoreTagFromRow(tag.value.data) : null,
      notices: [properties, sites, services].flatMap(r => r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "Parte da consulta está indisponível."] : []),
    });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-hub", maxPayloadBytes: 4096, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const ctx = await googleHubAccess(request);
    const body = await request.json();
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId);
    const properties = await listAnalyticsProperties(token);
    const property = properties.find(p => p.id === body.propertyId);
    if (!property) throw new Error("Escolha uma propriedade autorizada do Analytics.");
    const streams = await analyticsStreams(token, property.id);
    const stream = streams.find(s => s.id === body.streamId);
    if (!stream) throw new Error("Escolha um fluxo Web desta propriedade.");
    let site = integration.metadata?.search_console_site_url || null;
    if (body.siteUrl) {
      if (!hasGoogleScope(integration.scopes ?? [], "webmasters.readonly")) throw new Error("Autorize o Search Console.");
      if (!(await searchSites(token)).some(s => s.siteUrl === body.siteUrl)) throw new Error("Escolha uma propriedade verificada nesta conexão do Search Console.");
      site = body.siteUrl;
    }
    const saved = await ctx.client.from("organization_integrations").update({ metadata: { ...integration.metadata, analytics_property_id: property.id, analytics_property_name: property.name, analytics_stream_id: stream.id, analytics_measurement_id: stream.measurementId, search_console_site_url: site }, updated_at: new Date().toISOString() }).eq("id", integration.id).eq("organization_id", ctx.organizationId).eq("updated_at", integration.updated_at).select("id").maybeSingle();
    if (saved.error || !saved.data) throw new Error("A conexão mudou. Atualize a página e tente novamente.");
    return json({ property, stream, siteUrl: site });
  } catch (error) { return failure(error); }
}
