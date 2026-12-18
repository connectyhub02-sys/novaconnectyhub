import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PanelStorefrontEditor } from "@/components/storefront-pro/editor/panel-editor";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { requireOperationCompanyAccess, getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { listClientSalesCatalogWhatsappInstances } from "@/lib/client-os/sales-catalog";
import { loadStorefrontProEditorData } from "@/lib/storefront-pro/live-server";
import { defaultStorefrontProConfig, loadStorefrontProSettings } from "@/lib/storefront-pro/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editor da loja | ConnectyHub",
  description: "Personalize o layout da sua loja: menus, banners, carrosséis, páginas, rodapé e cores.",
};

export default async function StorefrontEditorPage() {
  const workspace = await getOperationWorkspace();
  if (!workspace) redirect("/login?next=%2Fdashboard%2Floja-editor");
  if (!workspace.organization) redirect("/dashboard/empresa");

  const client = createServiceClient();
  const internalCompanyId = workspace.profile.isPlatformAdmin ? workspace.organization?.id : undefined;
  const company = await requireOperationCompanyAccess({ userId: workspace.user.id, companyId: workspace.organization.id, client });
  const live = await loadStorefrontProEditorData({ organizationId: company.id, storeName: company.name });
  const settings = await loadStorefrontProSettings({ client, organizationId: company.id, storeName: company.name, initialConfig: live.initialConfig });
  const [agentWorkspace, instances] = await Promise.all([
    getClientAgentsWorkspace({ userId: workspace.user.id, organizationId: company.id, company, client }).catch(() => null),
    listClientSalesCatalogWhatsappInstances({ internalCompanyId, userId: workspace.user.id, companyId: company.id, client }).catch(() => []),
  ]);
  const agentIds = (agentWorkspace?.agents ?? []).map((agent) => agent.id);
  const { data: behaviorRows } = agentIds.length
    ? await (internalCompanyId
      ? client.from("agent_registry").select("id, metadata").eq("scope", "platform").is("organization_id", null)
      : client.from("agent_registry").select("id, metadata").eq("organization_id", company.id)).in("id", agentIds)
    : { data: [] as Array<{ id: string; metadata: Record<string, unknown> | null }> };
  // "Atender na loja e nos produtos" (agente onipresente) fica na configuração de cada agente.
  const storefrontOn = new Map((behaviorRows ?? []).map((row) => {
    const behavior = (row.metadata as { whatsapp_behavior_config?: { storefrontEnabled?: unknown; agentEnabled?: unknown } } | null)?.whatsapp_behavior_config;
    return [row.id as string, behavior?.storefrontEnabled !== false && behavior?.agentEnabled !== false];
  }));
  // Agentes de WhatsApp da empresa, com o número conectado de cada um (o conectado primeiro).
  const agents = (agentWorkspace?.agents ?? [])
    .filter((agent) => agent.companyId === company.id && agent.status !== "archived")
    .map((agent) => {
      const mine = instances.filter((instance) => instance.agentId === agent.id);
      const instance = mine.find((item) => item.status === "connected" && item.phoneNumber) ?? mine.find((item) => item.phoneNumber) ?? null;
      return { id: agent.id, name: agent.personaName || agent.name, avatarUrl: agent.avatarUrl, phone: instance?.phoneNumber ?? null, connected: instance?.status === "connected", storefrontEnabled: storefrontOn.get(agent.id) ?? true };
    })
    .sort((a, b) => Number(b.connected) - Number(a.connected));

  return (
    <PanelStorefrontEditor
      initialConfig={settings.config}
      defaultConfig={live.initialConfig ?? defaultStorefrontProConfig(company.name)}
      initialRevision={settings.revision}
      initialPublished={settings.published}
      products={live.products}
      storeUrl={live.storeSlug ? `/loja/${encodeURIComponent(live.storeSlug)}` : null}
      agents={agents}
    />
  );
}
