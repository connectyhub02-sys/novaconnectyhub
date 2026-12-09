import { NextResponse } from "next/server";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { googleHubAccess } from "@/lib/google/hub-access";
import { organizationAnalyticsToken, listAnalyticsProperties, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { searchSites } from "@/lib/analytics/search-explorer";
import { analyticsStreams, hasGoogleScope } from "@/lib/google/service-discovery";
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
    if (propertyId && !resourceAllowed(integration.metadata, "analytics", propertyId)) throw new OrganizationAnalyticsError("Esta propriedade foi excluída desta operação.", 403);
    if (propertyId) return json({ streams: await analyticsStreams(token, propertyId) });
    const scopes: string[] = integration.scopes ?? [];
    const [properties, sites, tag] = await Promise.allSettled([
      hasGoogleScope(scopes, "analytics.readonly") ? listAnalyticsProperties(token) : Promise.reject(new Error("Autorize o Analytics.")),
      hasGoogleScope(scopes, "webmasters.readonly") ? searchSites(token) : Promise.reject(new Error("Autorize o Search Console.")),
      ctx.client.from("google_store_tags").select("measurement_id,ads_conversion_id,lead_label,enabled").eq("organization_id", ctx.organizationId).maybeSingle(),
    ]);
    return json({ connected: true, siteUrl: ctx.siteUrl, platform: ctx.platform, scopes,
      properties: properties.status === "fulfilled" ? properties.value.filter(p => resourceAllowed(integration.metadata, "analytics", p.id)) : [],
      sites: sites.status === "fulfilled" ? sites.value.filter(s => resourceAllowed(integration.metadata, "search", s.siteUrl)) : [], services: [],
      selection: { propertyId: integration.metadata?.analytics_property_id || "", streamId: integration.metadata?.analytics_stream_id || "", siteUrl: integration.metadata?.search_console_site_url || "", customerId: integration.metadata?.selected_customer_id || "" },
      tag: tag.status === "fulfilled" && !tag.value.error ? googleStoreTagFromRow(tag.value.data) : null,
      notices: [properties, sites].flatMap(r => r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : "Parte da consulta está indisponível."] : []),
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
    const action = body.action || "all";
    if (!["analytics", "search", "all"].includes(action)) throw new Error("Escolha qual serviço deseja configurar.");
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId, action === "search" ? "webmasters.readonly" : "analytics.readonly");
    const metadata = { ...integration.metadata };
    if ((action !== "search" && !resourceAllowed(metadata, "analytics", body.propertyId)) ||
        ((action === "search" || action === "all") && body.siteUrl && !resourceAllowed(metadata, "search", body.siteUrl))) {
      throw new OrganizationAnalyticsError("Este recurso foi excluído desta operação.", 403);
    }
    let property: { id: string; name: string } | null = null;
    let stream: Awaited<ReturnType<typeof analyticsStreams>>[number] | null = null;
    if (action !== "search") {
      const properties = await listAnalyticsProperties(token);
      property = properties.find(p => p.id === body.propertyId) || null;
      if (!property) throw new Error("Escolha uma propriedade autorizada do Analytics.");
      const streams = await analyticsStreams(token, property.id);
      stream = streams.find(s => s.id === body.streamId) || null;
      if (!stream) throw new Error("Escolha um fluxo Web desta propriedade.");
      Object.assign(metadata, { analytics_property_id: property.id, analytics_property_name: property.name, analytics_stream_id: stream.id, analytics_measurement_id: stream.measurementId });
    }
    let site = integration.metadata?.search_console_site_url || null;
    if (action === "search" || (action === "all" && body.siteUrl)) {
      if (!hasGoogleScope(integration.scopes ?? [], "webmasters.readonly")) throw new Error("Autorize o Search Console.");
      if (typeof body.siteUrl !== "string" || !(await searchSites(token)).some(s => s.siteUrl === body.siteUrl)) throw new Error("Escolha uma propriedade verificada nesta conexão do Search Console.");
      site = body.siteUrl;
      metadata.search_console_site_url = site;
    }
    const saved = await ctx.client.from("organization_integrations").update({ metadata, updated_at: new Date().toISOString() }).eq("id", integration.id).eq("organization_id", ctx.organizationId).eq("updated_at", integration.updated_at).select("id").maybeSingle();
    if (saved.error || !saved.data) throw new Error("A conexão mudou. Atualize a página e tente novamente.");
    return json({ property, stream, siteUrl: site });
  } catch (error) { return failure(error); }
}
