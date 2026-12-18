import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { SalesCatalogConsole } from "@/components/connectyhub-os/sales-catalog-console";
import { listOperationCompanies, getOperationWorkspace } from "@/lib/admin/operation-workspace";
import {
  listClientSalesCatalog,
  listClientSalesCatalogOrders,
  listClientSalesCatalogPaymentIntegrations,
  listClientSalesCatalogPaymentSessions,
  listClientSalesCatalogSettings,
  listClientSalesCatalogShippingSettings,
  listClientSalesCatalogWhatsappInstances,
} from "@/lib/client-os/sales-catalog";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Catálogo e pedidos | ConnectyHub",
  description: "Catalogo de itens que o agente pode apresentar e enviar no WhatsApp.",
};

export default async function DashboardLinksPage() {
  const workspace = await getOperationWorkspace();

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Flinks");
  }

  const client = createServiceClient();
  const internalCompanyId = workspace.profile.isPlatformAdmin ? workspace.organization?.id : undefined;
  const [companies, items, settings, shippingSettings, orders, paymentIntegrations, paymentSessions, whatsappInstances] = await Promise.all([
    listOperationCompanies(workspace.user.id, client),
    listClientSalesCatalog({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogSettings({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogShippingSettings({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogOrders({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogPaymentIntegrations({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogPaymentSessions({ internalCompanyId, userId: workspace.user.id, client }),
    listClientSalesCatalogWhatsappInstances({ internalCompanyId, userId: workspace.user.id, client }),
  ]);
  const companyLocationEntries = await Promise.all(
    companies.map(async (company) => [
      company.id,
      await listOrganizationLocations(client, company.id),
    ] as const),
  );
  const companyLocations = Object.fromEntries(companyLocationEntries);
  const organization = workspace.organization;

  return (
    <ConnectyShell
      activeHref="/dashboard/links"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <SalesCatalogConsole
        initialCompanies={onlySelectedCompany(companies, organization?.id)}
        initialCompanyLocations={companyLocations}
        initialCompanyId={organization?.id ?? companies[0]?.id ?? null}
        initialItems={items}
        initialOrders={orders}
        initialPaymentIntegrations={paymentIntegrations}
        initialPaymentSessions={paymentSessions}
        initialSettings={settings}
        initialShippingSettings={shippingSettings}
        initialWhatsappInstances={whatsappInstances}
      />
    </ConnectyShell>
  );
}

/** O seletor do menu escolhe a empresa; a página mostra só ela. */
function onlySelectedCompany<T extends { id: string }>(companies: T[], selectedId: string | null | undefined) {
  const selected = companies.filter((company) => company.id === selectedId);
  return selected.length ? selected : companies;
}
