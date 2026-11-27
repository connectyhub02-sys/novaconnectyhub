import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { GoogleHub } from "@/components/connectyhub-os/google-hub";
import { FeatureUpgradePanel } from "@/components/connectyhub-os/feature-upgrade-panel";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
export const metadata = { title: "Central Google | ConnectyHub" };
export default async function Page() {
  await connection();
  const w = await getCurrentWorkspace();
  if (!w) redirect("/login?next=%2Fdashboard%2Fgoogle");
  if (!w.organization) redirect("/dashboard/empresa");
  const entitlement = resolvePlanFeatureEntitlement("google_ads_analytics", { isPlatformAdmin: w.profile.isPlatformAdmin, organizationStatus: w.organization.status, planCode: w.organization.planCode, featureOverrides: w.organization.featureOverrides });
  return <ConnectyShell activeHref="/dashboard/google" mode="client" isPlatformAdmin={w.profile.isPlatformAdmin} workspaceName={w.organization.name} userLabel={w.profile.email ?? undefined} userAvatarUrl={w.profile.avatarUrl}>{entitlement.allowed ? <GoogleHub companyId={w.organization.id} mode="client" /> : <FeatureUpgradePanel entitlement={entitlement} title="Central Google" description="Configure os serviços Google desta empresa." />}</ConnectyShell>;
}
