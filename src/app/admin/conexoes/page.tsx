import Link from "next/link";
import { connection } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { socialAccess } from "@/lib/social/access";
import { socialAccountsOverview } from "@/lib/social/connections";
import { getClientIntegrationHub } from "@/lib/client-os/integrations";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { createServiceClient } from "@/lib/supabase/service";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AccountTile, SocialAccountsConsole } from "@/components/connectyhub-os/social-accounts-console";
import { tiktokAdsConnection } from "@/lib/tiktok-ads/connection";
import { ClientIntegrationsConsole } from "@/components/connectyhub-os/client-integrations-console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conexões da ConnectyHub", robots: { index: false, follow: false } };

/** ConnectyHub is a client of its own platform: its Contas conectadas is the client's page, for its own company. */
export default async function ConnectionsPage({searchParams}:{searchParams:Promise<{connection?:string;tiktokSocial?:string}>}) {
  await connection();
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") return <AccessDenied/>;
  const client = createServiceClient();
  const [access, hubState, { connection: outcome, tiktokSocial: tiktokOutcome }, googleAvailable] = await Promise.all([
    socialAccess("admin"),
    getClientIntegrationHub({ userId: workspace.user.id, preferredCompanyId: workspace.organization.id, internalCompanyId: workspace.organization.id, client }),
    searchParams,
    loadGoogleGuidedOAuthConfig({ client }).then(() => true, () => false),
  ]);
  const [overview, tiktokAds] = await Promise.all([socialAccountsOverview(access.client, access.organizationId, access.canManage), tiktokAdsConnection(access.organizationId, client)]);
  return <ConnectyShell mode="admin" activeHref="/admin/conexoes" isPlatformAdmin userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined}>
    <ClientIntegrationsConsole
      state={hubState}
      admin
      showDiagnostics
      googleAvailable={googleAvailable}
      social={<>
        <SocialAccountsConsole embedded cardsOnly overview={overview} companyId={access.organizationId} shell="admin" outcome={outcome} tiktokOutcome={tiktokOutcome}/>
        <AccountTile brands={["tiktok"]} name="TikTok Ads" tone={tiktokAds.connected ? "ok" : "attention"} status={tiktokAds.connected ? "Anúncios conectados" : "Anúncios aprovados, falta conectar"} account={tiktokAds.advertisers.find(a => a.id === tiktokAds.selected)?.name ?? "Gasto, campanhas e leads"}>
          <Link href="/admin/trafego/tiktok-ads" className="inline-flex min-h-9 w-full items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-[13px] font-semibold text-white hover:bg-blue-700">{tiktokAds.connected ? "Abrir TikTok Ads" : "Conectar TikTok Ads"}</Link>
          <Link href="/admin/conexoes/tiktok-empresas" className="inline-flex min-h-9 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-[13px] text-slate-700 hover:bg-slate-50">Ver demonstração</Link>
        </AccountTile>
      </>}
    />
  </ConnectyShell>;
}
