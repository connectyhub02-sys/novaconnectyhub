import { NextResponse } from "next/server";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { createServiceClient } from "@/lib/supabase/service";
import { assertOrganizationFeatureAccess, statusForAccessControlError } from "@/lib/billing/access-control";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { adsDiagnostics } from "@/lib/google/ads-diagnostics";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET(request: Request) {
  try {
    const workspace = await getMetaWorkspace();
    if (!workspace) return json({ error: "Sessão obrigatória." }, 401);
    const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId: new URL(request.url).searchParams.get("companyId") });
    const client = createServiceClient();
    await requireMetaCompanyAccess({ client, userId: workspace.user.id, companyId: organizationId });
    if (!workspace.profile.isPlatformAdmin) await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" });
    return json(await adsDiagnostics(client, organizationId));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return json({ error: /^(O Google|Conecte|Reconecte|Selecione)/.test(message) ? message : "Não foi possível consultar o diagnóstico Google Ads desta empresa." }, error instanceof OrganizationAnalyticsError ? error.status : statusForDashboardCompanyScopeError(error, statusForAccessControlError(error, 403)));
  }
}
