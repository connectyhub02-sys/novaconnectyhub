import { NextResponse } from "next/server";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { assertOrganizationFeatureAccess, formatAccessControlError, statusForAccessControlError } from "@/lib/billing/access-control";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { OrganizationAnalyticsError, organizationAnalyticsToken, listAnalyticsProperties, organizationAnalyticsReport, selectAnalyticsProperty } from "@/lib/analytics/organization-analytics";
import { analyticsExplorer } from "@/lib/analytics/analytics-explorer";
import { homeTraffic } from "@/lib/analytics/home-traffic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
async function access(request: Request, write = false) {
  const workspace = await getCurrentWorkspace();
  if (!workspace) throw new OrganizationAnalyticsError("Sessão obrigatória.", 401);
  const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId: new URL(request.url).searchParams.get("companyId") });
  const client = createServiceClient();
  const company = await requireClientCompanyAccess({ client, userId: workspace.user.id, companyId: organizationId });
  await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" });
  const canManage = ["owner", "admin"].includes(company.role);
  if (write && !canManage) throw new OrganizationAnalyticsError("Somente gestores podem escolher a propriedade.", 403);
  return { client, organizationId, canManage };
}
function failure(error: unknown) {
  const status = error instanceof OrganizationAnalyticsError ? error.status : statusForDashboardCompanyScopeError(error, statusForAccessControlError(error, 403));
  return json(error instanceof OrganizationAnalyticsError ? { error: error.message } : formatAccessControlError(error, "Não foi possível consultar o Analytics."), status);
}
export async function GET(request: Request) {
  try {
    const ctx = await access(request);
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId);
    const propertyId = typeof integration.metadata?.analytics_property_id === "string" ? integration.metadata.analytics_property_id : "";
    const params = new URL(request.url).searchParams;
    if (params.has("home")) {
      if (!propertyId || !resourceAllowed(integration.metadata, "analytics", propertyId)) return json({ traffic: null });
      const traffic = await homeTraffic(token, propertyId, params.get("days") === "30" ? 30 : 7);
      return json({ organizationId: ctx.organizationId, traffic });
    }
    if (new URL(request.url).searchParams.has("report")) {
      if (!propertyId) throw new OrganizationAnalyticsError("Selecione a propriedade do Analytics desta empresa.");
      try { return json({ report: await analyticsExplorer(token, propertyId, new URL(request.url).searchParams), propertyId }); }
      catch (error) { throw new OrganizationAnalyticsError(error instanceof Error ? error.message : "Não foi possível consultar este relatório.", 422); }
    }
    // Members only see the explicitly selected property, never every property on the owner's Google login.
    const properties = ctx.canManage ? (await listAnalyticsProperties(token)).filter(p => resourceAllowed(integration.metadata, "analytics", p.id)) : [];
    let report = null, reportError: string | null = null;
    if (propertyId && !new URL(request.url).searchParams.has("setup")) {
      try { report = await organizationAnalyticsReport(token, propertyId); }
      catch { reportError = "Não foi possível consultar esta propriedade. Confira o acesso ou selecione outra propriedade autorizada."; }
    }
    return json({ properties, propertyId, report, reportError, canManage: ctx.canManage });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "analytics-property", maxPayloadBytes: 2048, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const ctx = await access(request, true);
    const body = await request.json();
    const property = await selectAnalyticsProperty(ctx.client, ctx.organizationId, typeof body?.propertyId === "string" ? body.propertyId : "");
    return json({ property });
  } catch (error) { return failure(error); }
}
