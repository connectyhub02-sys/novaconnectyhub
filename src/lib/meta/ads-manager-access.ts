import "server-only";
import { metaAnalyticsAccess, AnalyticsAccessError } from "./analytics-access";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";

/** Ads writes from the panel: only owners/admins of a company whose plan includes the traffic manager. */
export async function requireAdsManager(request: Request) {
  const access = await metaAnalyticsAccess(request);
  const { company, workspace } = access;
  const entitlement = resolvePlanFeatureEntitlement("ai_traffic_manager", {
    isPlatformAdmin: workspace.profile.isPlatformAdmin,
    organizationStatus: company.status,
    planCode: company.planCode,
    featureOverrides: company.featureOverrides,
  });
  if (!entitlement.allowed || !["owner", "admin"].includes(company.role))
    throw new AnalyticsAccessError("A gestão de anúncios exige um gestor autorizado da empresa.", 403);
  return access;
}
