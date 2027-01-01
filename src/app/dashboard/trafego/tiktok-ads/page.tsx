import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { TikTokAdsPanel } from "@/components/connectyhub-os/tiktok-ads-panel";
import { FeatureUpgradePanel } from "@/components/connectyhub-os/feature-upgrade-panel";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { tiktokAdsConnection } from "@/lib/tiktok-ads/connection";

export const metadata: Metadata = {
  title: "TikTok Ads | ConnectyHub",
  description: "Criação e gestão de campanhas do TikTok Ads da empresa.",
};

export default async function ClientTikTokAdsPage({ searchParams }: { searchParams: Promise<{ tiktok?: string | string[] }> }) {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Ftrafego%2Ftiktok-ads");
  }

  if (!workspace.organization?.id) {
    redirect("/dashboard/empresa");
  }

  const shellProps = {
    activeHref: "/dashboard/trafego/tiktok-ads",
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
          title="TikTok Ads"
          description="Disponível em todos os planos ativos, conforme conexão, permissões e créditos da sua conta."
        />
      </ConnectyShell>
    );
  }

  const tiktok = await tiktokAdsConnection(workspace.organization.id), { tiktok: told } = await searchParams, outcome = typeof told === "string" ? told : undefined;

  return (
    <ConnectyShell {...shellProps}><TikTokAdsPanel companyId={workspace.organization.id} connection={tiktok} outcome={outcome}/></ConnectyShell>
  );
}
