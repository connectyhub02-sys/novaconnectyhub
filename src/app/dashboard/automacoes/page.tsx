import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClientAutomationsCenter } from "@/components/connectyhub-os/client-automations-center";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { listOperationCompanies, getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import {
  listClientSalesCatalogSettings,
  listClientSalesCatalogWhatsappInstances,
} from "@/lib/client-os/sales-catalog";
import { getPlatformAutomationsCatalog } from "@/lib/automations/platform-automations";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Automações | ConnectyHub",
  description: "Mensagens automaticas, WhatsApp de envio e ofertas extras do checkout.",
};

export default async function DashboardAutomacoesPage() {
  const workspace = await getOperationWorkspace();

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Fautomacoes");
  }

  const client = createServiceClient();
  const internalCompanyId = workspace.profile.isPlatformAdmin ? workspace.organization?.id : undefined;
  const [companies, settings, whatsappInstances, platform] = await Promise.all([
    listOperationCompanies(workspace.user.id, client),
    listClientSalesCatalogSettings({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogWhatsappInstances({ internalCompanyId, userId: workspace.user.id, client }),
    workspace.profile.isPlatformAdmin && workspace.organization?.planCode === "internal"
      ? getPlatformAutomationsCatalog() : null,
  ]);
  const organization = workspace.organization;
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
      activeHref="/dashboard/automacoes"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <ClientAutomationsCenter
        agents={agentWorkspace?.agents ?? []}
        companies={onlySelectedCompany(companies, organizationCompanyId)}
        initialCompanyId={organizationCompanyId ?? companies[0]?.id ?? null}
        initialSettings={settings}
        platform={platform}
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
