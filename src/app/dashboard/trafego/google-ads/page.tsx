import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { GoogleAdsPanel } from "@/components/connectyhub-os/google-ads-panel";
import { FeatureUpgradePanel } from "@/components/connectyhub-os/feature-upgrade-panel";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { googleAdsConnection } from "@/lib/google-ads/connection";

export const metadata: Metadata = {
  title: "Google Ads | ConnectyHub",
  description: "Criação e gestão de campanhas do Google Ads da empresa.",
};

export default async function ClientGoogleAdsPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Ftrafego%2Fgoogle-ads");
  }

  if (!workspace.organization?.id) {
    redirect("/dashboard/empresa");
  }

  const shellProps = {
    activeHref: "/dashboard/trafego/google-ads",
    isPlatformAdmin: workspace.profile.isPlatformAdmin,
    mode: "client" as const,
    userAvatarUrl: workspace.profile.avatarUrl,
    userLabel: workspace.profile.email ?? undefined,
    workspaceName: workspace.organization.name ?? workspace.profile.companyName ?? "Workspace",
  };
  const entitlement = resolvePlanFeatureEntitlement("google_ads_analytics", {
    isPlatformAdmin: workspace.profile.isPlatformAdmin,
    organizationStatus: workspace.organization.status,
    planCode: workspace.organization.planCode, featureOverrides: workspace.organization.featureOverrides,
  });

  if (!entitlement.allowed) {
    return (
      <ConnectyShell {...shellProps}>
        <FeatureUpgradePanel
          entitlement={entitlement}
          title="Google Ads"
          description="Disponível em todos os planos ativos, conforme conexão, permissões e créditos da sua conta."
        />
      </ConnectyShell>
    );
  }

  const google = await googleAdsConnection(workspace.organization.id);

  return (
    <ConnectyShell {...shellProps}><GoogleAdsPanel companyId={workspace.organization.id} {...google}/></ConnectyShell>
  );
}
