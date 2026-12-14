import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { SiteVisitorsConsole } from "@/components/connectyhub-os/site-visitors-console";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { loadSiteVisitorFile, loadSiteVisitorsOverview, type SiteVisitorTemperature } from "@/lib/tracking/site-visitors-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Visitantes do site | ConnectyHub",
  description: "Quem entrou no site e na loja, mesmo sem deixar contato, e o caminho que fez.",
};

const temperatures = new Set(["frio", "morno", "quente"]);

export default async function SiteVisitorsPage({ searchParams }: { searchParams: Promise<{ t?: string; v?: string }> }) {
  const workspace = await getCurrentWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Fatendimento%2Fvisitantes");
  if (!workspace.organization) redirect("/dashboard/empresa");
  const params = await searchParams;
  const temperature = temperatures.has(params.t ?? "") ? params.t as SiteVisitorTemperature : null;
  const organizationId = workspace.organization.id;
  const client = createServiceClient();
  const [overview, file] = await Promise.all([
    loadSiteVisitorsOverview(client, { organizationId, temperature }),
    params.v ? loadSiteVisitorFile(client, { organizationId, visitorId: params.v.slice(0, 120) }).catch(() => null) : Promise.resolve(null),
  ]);
  const profile = workspace.profile;
  return (
    <ConnectyShell
      activeHref="/dashboard/atendimento/visitantes"
      isPlatformAdmin={profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={profile.avatarUrl}
      userLabel={profile.email ?? undefined}
      workspaceName={workspace.organization.name ?? profile.companyName ?? "Workspace"}
    >
      <SiteVisitorsConsole
        basePath="/dashboard/atendimento/visitantes"
        attendanceHref="/dashboard/atendimento"
        siteLabel="seu site e sua loja"
        counts={overview.counts}
        visitors={overview.visitors}
        temperature={temperature}
        unavailable={overview.unavailable}
        file={file}
      />
    </ConnectyShell>
  );
}
