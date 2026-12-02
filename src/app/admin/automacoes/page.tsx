import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import type { AdminWhatsappCampaignsWorkspace } from "@/components/connectyhub-os/admin-whatsapp-campaigns-console";
import { PlatformAutomationsCenter } from "@/components/connectyhub-os/platform-automations-center";
import { getPlatformWhatsappAgentsWorkspace } from "@/lib/admin/platform-whatsapp-agents";
import { getPlatformAutomationsCatalog } from "@/lib/automations/platform-automations";
import { getAdminPlatformProductCatalog } from "@/lib/platform-products";
import { mapPlatformProductToClientSalesCatalogItem } from "@/lib/platform-products-sales-catalog";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "Automacoes | ConnectyHub",
  description: "Fluxos de follow-up, grupos e status WhatsApp, mensagens de billing e automacoes comerciais da ConnectyHub.",
};

export default async function AdminAutomacoesPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const [catalog, agentsWorkspace, productCatalog] = await Promise.all([
    getPlatformAutomationsCatalog(),
    getPlatformWhatsappAgentsWorkspace().catch(() => ({ sectors: [], agents: [] })),
    getAdminPlatformProductCatalog().catch(() => ({ products: [] })),
  ]);

  const sectorByCode = new Map(agentsWorkspace.sectors.map((sector) => [sector.sectorCode, sector.id]));
  const fallbackSectorId = agentsWorkspace.sectors[0]?.id ?? "";

  const whatsappWorkspace: AdminWhatsappCampaignsWorkspace = {
    sectors: agentsWorkspace.sectors.map((sector) => ({
      id: sector.id,
      name: sector.name,
      description: sector.description,
      status: sector.status,
    })),
    agents: agentsWorkspace.agents.map((agent) => ({
      id: agent.id,
      companyId: agent.sectorId ?? sectorByCode.get(agent.sectorCode) ?? fallbackSectorId,
      name: agent.name,
      personaName: agent.personaName,
      roleTitle: agent.roleTitle,
      status: agent.status,
    })),
    products: productCatalog.products
      .filter((product) => product.status === "active")
      .map((product) => mapPlatformProductToClientSalesCatalogItem(product, fallbackSectorId || "connectyhub-platform")),
  };

  return (
    <PlatformAutomationsCenter
      catalog={catalog}
      userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}
      whatsappWorkspace={whatsappWorkspace}
    />
  );
}
