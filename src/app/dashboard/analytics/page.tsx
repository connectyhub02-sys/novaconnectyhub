import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { ClientAnalyticsConsole } from "@/components/connectyhub-os/client-analytics-console";

export const metadata: Metadata = { title: "Google Analytics | ConnectyHub", robots: { index: false, follow: false } };
export default async function ClientAnalyticsPage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Fanalytics");
  if (!workspace.organization) redirect("/dashboard/empresa");
  return <ConnectyShell mode="client" activeHref="/dashboard/analytics" isPlatformAdmin={workspace.profile.isPlatformAdmin} userLabel={workspace.profile.email ?? undefined} workspaceName={workspace.organization.name}>
    <PageHeader eyebrow="Anúncios e resultados" title="Google Analytics" description="Visitantes, páginas e origens das visitas à sua empresa." />
    <ClientAnalyticsConsole key={workspace.organization.id} companyId={workspace.organization.id} companyName={workspace.organization.name} />
  </ConnectyShell>;
}
