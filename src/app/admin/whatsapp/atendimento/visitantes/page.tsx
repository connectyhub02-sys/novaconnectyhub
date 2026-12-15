import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { SiteVisitorsConsole } from "@/components/connectyhub-os/site-visitors-console";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { resolvePlatformOrganizationId } from "@/lib/tracking/site-visitors";
import { loadSiteVisitorFile, loadSiteVisitorsOverview, type SiteVisitorFilter } from "@/lib/tracking/site-visitors-view";

export const metadata: Metadata = {
  title: "Visitantes da loja | ConnectyHub",
  description: "Quem entrou no site e no painel da ConnectyHub, mesmo sem deixar contato.",
};

const temperatures = new Set(["frio", "morno", "quente", "robo"]);

export default async function AdminSiteVisitorsPage({ searchParams }: { searchParams: Promise<{ t?: string; v?: string }> }) {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const params = await searchParams;
  const temperature = temperatures.has(params.t ?? "") ? params.t as SiteVisitorFilter : null;
  const client = createServiceClient();
  const organizationId = await resolvePlatformOrganizationId(client);
  const [overview, file] = organizationId
    ? await Promise.all([
        loadSiteVisitorsOverview(client, { organizationId, temperature }),
        params.v ? loadSiteVisitorFile(client, { organizationId, visitorId: params.v.slice(0, 120), includePlatformEvents: true }).catch(() => null) : Promise.resolve(null),
      ])
    : [{ counts: { frio: 0, morno: 0, quente: 0, robo: 0 }, visitors: [], unavailable: true }, null] as const;
  return (
    <ConnectyShell
      activeHref="/admin/whatsapp/atendimento/visitantes"
      isPlatformAdmin
      mode="admin"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}
    >
      <SiteVisitorsConsole
        basePath="/admin/whatsapp/atendimento/visitantes"
        attendanceHref="/admin/whatsapp/atendimento"
        siteLabel="o site e o painel da ConnectyHub"
        counts={overview.counts}
        visitors={[...overview.visitors]}
        temperature={temperature}
        unavailable={overview.unavailable}
        file={file}
      />
    </ConnectyShell>
  );
}
