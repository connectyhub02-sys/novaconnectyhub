import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { SearchExplorerConsole } from "@/components/connectyhub-os/search-explorer-console";
import { BingConnectionStatus } from "@/components/connectyhub-os/bing-connection-status";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
export const metadata = { title: "Busca orgânica | ConnectyHub", robots: { index: false, follow: false } };
export default async function SeoPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied/>;
  return <ConnectyShell mode="admin" activeHref="/admin/seo" isPlatformAdmin userLabel={workspace.profile.email ?? "Administrador"}>
    <PageHeader eyebrow="Divulgação" title="Busca orgânica" description="Consultas, páginas, indexação e desempenho da ConnectyHub nos buscadores."/>
    <SearchExplorerConsole endpoint="/api/admin/seo" admin/>
    <BingConnectionStatus admin reports/>
  </ConnectyShell>;
}
