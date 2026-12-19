import Link from "next/link";
import { notFound } from "next/navigation";
import { getOperationWorkspace, requireHeadOffice } from "@/lib/admin/operation-workspace";
import { getClientDashboardOverview } from "@/lib/client-os/dashboard-overview";
import { ClientDashboard } from "@/components/connectyhub-os/client-dashboard";
import { AdminConsole } from "@/components/connectyhub-os/admin-console";
import { getAdminDashboardOverview } from "@/lib/admin/dashboard-overview";
import { getPlatformBusinessSummary, type PlatformBusinessSummary } from "@/lib/admin/business-summary";
import { getAdminMarketingOverview } from "@/lib/tracking/admin-marketing";
import { getPlatformAnalytics } from "@/lib/analytics/platform-analytics";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Início | ConnectyHub" };

/** The single admin home: our office in the Tower, the head office numbers and the whole platform. */
export default async function AdminHome({searchParams}: {searchParams: Promise<{dias?:string}>}) {
  const w = await getOperationWorkspace();
  if (!w?.profile.isPlatformAdmin || !w.organization) notFound();
  const company = await requireHeadOffice(w.user.id, w.organization.id);
  const [overview, platform, marketing, analytics, business] = await Promise.all([
    getClientDashboardOverview({ days: (await searchParams).dias === "30" ? 30 : 7, userId: w.user.id, organizationId: company.id, company }),
    getAdminDashboardOverview(),
    getAdminMarketingOverview(),
    getPlatformAnalytics(),
    getPlatformBusinessSummary(createServiceClient()),
  ]);
  return <ClientDashboard firstName={w.profile.fullName?.trim().split(/\s+/)[0]}
    overview={overview} isPlatformAdmin headOffice userAvatarUrl={w.profile.avatarUrl}
    userLabel={w.profile.email ?? undefined} workspaceName={company.name}
    platform={<>
      <BusinessCard summary={business} />
      <AdminConsole embedded overview={platform} marketing={marketing} analytics={analytics} />
    </>} />;
}

function BusinessCard({ summary }: { summary: PlatformBusinessSummary }) {
  const value = (n: number | null) => n === null ? "—" : n.toLocaleString("pt-BR");
  const stats = [
    ["Lojas com produtos", value(summary.stores)],
    ["Pedidos em 30 dias", value(summary.orders30d)],
    ["Pedidos pagos em 30 dias", value(summary.paidOrders30d)],
    ["Agentes dos clientes", value(summary.clientAgents)],
    ["Agentes da ConnectyHub", value(summary.internalAgents)],
  ];
  return <section className="ch-report-card mt-6" aria-labelledby="ch-business-title">
    <header><h3 id="ch-business-title">Lojas, negócios e agentes</h3><Link href="/admin/clientes" className="ch-link">Abrir clientes</Link></header>
    <dl className="ch-stat-grid ch-stat-grid--4">
      {stats.map(([label, v]) => <div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}
    </dl>
  </section>;
}
