import { redirect } from "next/navigation";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import { listClientSalesCatalog, listClientSalesCatalogOrders, listClientSalesCatalogPaymentSessions } from "@/lib/client-os/sales-catalog";
import { getAdminPlatformProductCatalog } from "@/lib/platform-products";
import { mapPlatformProductToClientSalesCatalogItem } from "@/lib/platform-products-sales-catalog";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { AccessDenied } from "./access-denied";
import { AttendancePerformanceDashboard } from "./attendance-performance-dashboard";
import { ConnectyShell } from "./connecty-shell";
import { GroupAutomationsConsole } from "./group-automations-console";

const baseOf = (shell: "client" | "admin") => shell === "admin" ? "/admin/whatsapp/atendimento" : "/dashboard/atendimento";

/** Atendimento › Grupos, canais e Status (automations) and Atendimento › Desempenho, the same for clients and the head office. */
export async function AttendanceAreaPage({ shell, area }: { shell: "client" | "admin"; area: "grupos" | "desempenho" }) {
  const base = baseOf(shell), href = `${base}/${area}`;
  const workspace = shell === "admin" ? await getOperationWorkspace() : await getCurrentWorkspace();
  if (!workspace) redirect(`/login?next=${encodeURIComponent(href)}`);
  if (shell === "admin" && !workspace.profile.isPlatformAdmin) return <AccessDenied />;
  const organization = workspace.organization, company = currentOrganizationToClientCompany(organization);
  if (!organization || !company) redirect("/dashboard/empresa");

  let content = <AttendancePerformanceDashboard shell={shell} />;
  if (area === "grupos") {
    const client = createServiceClient(), scope = { userId: workspace.user.id, companyId: organization.id, client }, office = shell === "admin";
    const [agentWorkspace, products, orders, sessions, instances] = await Promise.all([
      getClientAgentsWorkspace({ userId: workspace.user.id, organizationId: organization.id, company, client }).catch(() => null),
      office ? getAdminPlatformProductCatalog(client).then(catalog => catalog.products.filter(product => product.status === "active").map(product => mapPlatformProductToClientSalesCatalogItem(product, organization.id))).catch(() => []) : listClientSalesCatalog(scope).catch(() => []),
      office ? [] : listClientSalesCatalogOrders(scope).catch(() => []),
      office ? [] : listClientSalesCatalogPaymentSessions(scope).catch(() => []),
      client.from("whatsapp_instances").select("phone_number, status, metadata").eq("organization_id", organization.id).neq("status", "archived").order("updated_at", { ascending: false }),
    ]);
    const numbers = (agentWorkspace?.agents ?? []).flatMap(agent => {
      const instance = instances.data?.find(row => (row.metadata as { agent_id?: string } | null)?.agent_id === agent.id);
      return instance ? [{ agentId: agent.id, name: agent.personaName || agent.name, phone: (instance.phone_number as string | null) ?? null, avatarUrl: agent.avatarUrl, connected: instance.status === "connected" }] : [];
    });
    content = <GroupAutomationsConsole key={organization.id} shell={shell} companyId={organization.id} numbers={numbers} products={products.filter(product => product.status === "active")} orders={orders} paymentSessions={sessions} commerce={!office} performanceHref={`${base}/desempenho#automacoes`} attendanceHref={base} />;
  }
  return <ConnectyShell mode={shell} activeHref={href} isPlatformAdmin={workspace.profile.isPlatformAdmin} userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined} workspaceName={organization.name ?? workspace.profile.companyName ?? "Workspace"}>{content}</ConnectyShell>;
}
