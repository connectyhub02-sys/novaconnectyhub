import { connection } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { socialAccess } from "@/lib/social/access";
import { socialAccountsOverview } from "@/lib/social/connections";
import { getClientIntegrationHub } from "@/lib/client-os/integrations";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { createServiceClient } from "@/lib/supabase/service";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { SocialAccountsConsole } from "@/components/connectyhub-os/social-accounts-console";
import { ClientIntegrationsConsole } from "@/components/connectyhub-os/client-integrations-console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Conexões da ConnectyHub", robots: { index: false, follow: false } };

/** ConnectyHub is a client of its own platform: its Contas conectadas is the client's page, for its own company. */
export default async function ConnectionsPage({searchParams}:{searchParams:Promise<{connection?:string}>}) {
  await connection();
  const workspace = await getOperationWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal") return <AccessDenied/>;
  const client = createServiceClient();
  const [access, hubState, { connection: outcome }, googleAvailable] = await Promise.all([
    socialAccess("admin"),
    getClientIntegrationHub({ userId: workspace.user.id, preferredCompanyId: workspace.organization.id, internalCompanyId: workspace.organization.id, client }),
    searchParams,
    loadGoogleGuidedOAuthConfig({ client }).then(() => true, () => false),
  ]);
  const overview = await socialAccountsOverview(access.client, access.organizationId, access.canManage);
  return <ConnectyShell mode="admin" activeHref="/admin/conexoes" isPlatformAdmin userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined}>
    <ClientIntegrationsConsole
      state={hubState}
      admin
      showDiagnostics
      googleAvailable={googleAvailable}
      social={<SocialAccountsConsole embedded cardsOnly overview={overview} companyId={access.organizationId} shell="admin" outcome={outcome}/>}
    />
  </ConnectyShell>;
}
