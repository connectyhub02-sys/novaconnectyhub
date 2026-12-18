import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClientAgendaCenter } from "@/components/connectyhub-os/client-agenda-center";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { listOperationCompanies, getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import {
  listClientSalesCatalogSettings,
  listClientSalesCatalogWhatsappInstances,
} from "@/lib/client-os/sales-catalog";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agenda | ConnectyHub",
  description: "Calendário, serviços e reservas da sua empresa.",
};

export default async function DashboardAgendaPage({ searchParams }: { searchParams: Promise<{ companyId?: string }> }) {
  const workspace = await getOperationWorkspace();

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Fagenda");
  }

  const client = createServiceClient();
  const internalCompanyId = workspace.profile.isPlatformAdmin ? workspace.organization?.id : undefined;
  const [companies, settings, whatsappInstances] = await Promise.all([
    listOperationCompanies(workspace.user.id, client),
    listClientSalesCatalogSettings({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogWhatsappInstances({ internalCompanyId, userId: workspace.user.id, client }),
  ]);
  const organization = workspace.organization;
  const requestedCompanyId = (await searchParams).companyId;
  const selectedCompanyId = companies.some(company => company.id === requestedCompanyId) ? requestedCompanyId : null;
  const organizationCompanyId = organization && companies.some((company) => company.id === organization.id)
    ? organization.id
    : null;
  const agentWorkspace = organization
    ? await getClientAgentsWorkspace({
        userId: workspace.user.id,
        organizationId: organization.id,
        company: currentOrganizationToClientCompany(organization),
      })
    : null;

  return (
    <ConnectyShell
      activeHref="/dashboard/agenda"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <ClientAgendaCenter
        agents={agentWorkspace?.agents ?? []}
        companies={onlySelectedCompany(companies, organizationCompanyId ?? selectedCompanyId)}
        initialCompanyId={organizationCompanyId ?? selectedCompanyId ?? companies[0]?.id ?? null}
        initialSettings={settings}
        whatsappInstances={whatsappInstances}
      />
    </ConnectyShell>
  );
}

/** O seletor do menu escolhe a empresa; a página mostra só ela. */
function onlySelectedCompany<T extends { id: string }>(companies: T[], selectedId: string | null | undefined) {
  const selected = companies.filter((company) => company.id === selectedId);
  return selected.length ? selected : companies;
}
