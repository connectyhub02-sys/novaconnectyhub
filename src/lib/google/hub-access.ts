import "server-only";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { resolveDashboardCompanyId } from "@/lib/client-os/dashboard-route-scope";
import { createServiceClient } from "@/lib/supabase/service";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";

/** Only company managers may inspect all assets accessible to the company's Google grant. */
export async function googleHubAccess(request: Request) {
  const workspace = await getMetaWorkspace();
  if (!workspace) throw new OrganizationAnalyticsError("Sessão obrigatória.", 401);
  const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId: new URL(request.url).searchParams.get("companyId") });
  const client = createServiceClient();
  const company = await requireMetaCompanyAccess({ client, userId: workspace.user.id, companyId: organizationId });
  if (!["owner", "admin"].includes(company.role)) throw new OrganizationAnalyticsError("Somente gestores podem configurar os serviços Google.", 403);
  await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" });
  const platform = company.slug === "connectyhub-platform-whatsapp" && company.planCode === "internal";
  const siteUrl = platform ? "https://www.connectyhub.com.br/" : `https://www.connectyhub.com.br/loja/${encodeURIComponent(company.slug || company.id)}`;
  return { client, organizationId, company, userId: workspace.user.id, siteUrl, platform };
}
