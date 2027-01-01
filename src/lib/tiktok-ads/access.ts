import "server-only";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { assertBillableAccess } from "@/lib/billing/trial";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { privateJson } from "@/lib/google-ads/access";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { TikTokAdsError } from "./client";
import { tiktokAdsAvailable } from "./connection";

export { privateJson };
/** Owners and admins of a company that already has TikTok Ads released, with an active plan. */
export async function tiktokAdsAccess(request: Request) {
  const workspace = await getMetaWorkspace(); if (!workspace) throw new OrganizationAnalyticsError("Sessão obrigatória.", 401);
  const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId: new URL(request.url).searchParams.get("companyId") }), client = createServiceClient(), company = await requireMetaCompanyAccess({ client, userId: workspace.user.id, companyId: organizationId });
  if (!["owner", "admin"].includes(company.role)) throw new OrganizationAnalyticsError("Somente gestores podem abrir o TikTok Ads.", 403);
  if (!tiktokAdsAvailable(organizationId)) throw new OrganizationAnalyticsError("O TikTok Ads ainda não foi liberado para esta empresa.", 403);
  await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" }); await assertBillableAccess({ client, organizationId });
  const platform = company.slug === "connectyhub-platform-whatsapp" && company.planCode === "internal";
  return { client, organizationId, userId: workspace.user.id, siteUrl: platform ? "https://www.connectyhub.com.br/" : `https://www.connectyhub.com.br/loja/${encodeURIComponent(company.slug || company.id)}` };
}
export function tiktokAdsFailure(e: unknown) {
  const known = e instanceof Error && e.message.length < 480;
  return privateJson({ error: known ? e.message : "Não foi possível concluir.", uncertain: e instanceof TikTokAdsError ? !e.definitive : Boolean((e as { uncertain?: boolean })?.uncertain) }, e instanceof OrganizationAnalyticsError ? e.status : e instanceof TikTokAdsError ? (e.definitive ? 422 : 502) : statusForDashboardCompanyScopeError(e, 400));
}
