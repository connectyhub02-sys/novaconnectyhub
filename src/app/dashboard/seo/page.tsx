import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { SearchExplorerConsole } from "@/components/connectyhub-os/search-explorer-console";
import { BingConnectionStatus } from "@/components/connectyhub-os/bing-connection-status";
export const metadata = { title: "Site e buscas | ConnectyHub", robots: { index: false, follow: false } };
export default async function ClientSeoPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Fseo");
  if (!workspace.organization) redirect("/dashboard/empresa");
  return <ConnectyShell mode="client" activeHref="/dashboard/seo" isPlatformAdmin={workspace.profile.isPlatformAdmin} userLabel={workspace.profile.email ?? undefined} workspaceName={workspace.organization.name}>
    <PageHeader eyebrow="Anúncios e resultados" title="Site e buscas" description="Como sua empresa aparece nas buscas do Google e do Bing."/>
    <SearchExplorerConsole key={workspace.organization.id} endpoint={`/api/dashboard/seo?companyId=${encodeURIComponent(workspace.organization.id)}`}/>
    <BingConnectionStatus companyId={workspace.organization.id} reports/>
  </ConnectyShell>;
}
