import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, Building2, CheckCircle2, ChevronDown, Store, Users } from "lucide-react";
import type { AdminDashboardOverview } from "@/lib/admin/dashboard-overview";
import type { PlatformBusinessSummary } from "@/lib/admin/business-summary";

const fmt = (n: number | null) => n === null ? "—" : n.toLocaleString("pt-BR");

/** Admin Início below the Tower: one row of platform numbers, what needs attention, clients and the details on demand. */
export function AdminPlatformOverview({ overview, business, details }: { overview: AdminDashboardOverview; business: PlatformBusinessSummary; details: ReactNode }) {
  const issues = [
    ...overview.platformHealth.filter(h => h.status !== "online").map(h => ({ key: "h" + h.name, text: `${h.name}: ${h.detail}`, href: "/admin/infrastructure", bad: h.status === "critical" })),
    ...overview.maintenanceItems.filter(m => m.status === "critical" || m.status === "warning").slice(0, 3).map(m => ({ key: "m" + m.area + m.target, text: `${m.area} · ${m.target}`, href: "/admin/maintenance", bad: m.status === "critical" })),
    ...(overview.approvals.length ? [{ key: "a", text: `${overview.approvals.length} ${overview.approvals.length === 1 ? "aprovação aguardando" : "aprovações aguardando"}`, href: "/admin/aprovacoes", bad: false }] : []),
  ];
  const online = overview.platformHealth.filter(h => h.status === "online").length;
  const health = overview.platformHealth.length ? Math.round(online / overview.platformHealth.length * 100) : null;
  const kpis: Array<[string, string, string, string?]> = [
    ["Receita mensal", overview.revenue.value, "/admin/financeiro", overview.revenue.overdue ? `+ ${overview.revenue.overdue} em atraso` : "Tudo em dia"],
    ["Clientes ativos", overview.hero.activeClients, "/admin/clientes", `${overview.hero.totalClients} no total`],
    ["Novos em 7 dias", overview.hero.newClients7d, "/admin/clientes"],
    ["Retenção", overview.retention.value, "/admin/clientes", overview.retention.trend],
    ["Pedidos pagos 30d", fmt(business.paidOrders30d), "/admin/produtos-connectyhub", `${fmt(business.orders30d)} pedidos`],
    ["Saúde do sistema", health === null ? "—" : health + "%", "/admin/infrastructure", `${online} de ${overview.platformHealth.length} serviços`],
  ];
  const clients = overview.clients.slice(0, 5);
  return <section className="ch-admin-home" aria-labelledby="ch-platform-title">
    <header className="ch-admin-home__head"><h2 id="ch-platform-title">Plataforma ConnectyHub</h2><span className="ch-meta">Todos os clientes</span></header>
    <div className="ch-admin-home__kpis">
      {kpis.map(([label, value, href, note]) => <Link key={label} href={href} prefetch={false} className="ch-admin-kpi">
        <span>{label}</span><strong>{value}</strong>{note ? <small>{note}</small> : null}</Link>)}
    </div>
    <div className="ch-admin-home__grid">
      <section className="ch-report-card" aria-labelledby="ch-attention">
        <header><h3 id="ch-attention">Precisa de você</h3><span className="ch-meta">{issues.length || "Nada"} {issues.length === 1 ? "item" : issues.length ? "itens" : "pendente"}</span></header>
        {issues.length ? <ul className="ch-admin-list">{issues.slice(0, 6).map(i => <li key={i.key}>
          <AlertTriangle size={16} className={i.bad ? "text-rose-600" : "text-amber-600"} aria-hidden/>
          <Link href={i.href} prefetch={false}>{i.text}</Link></li>)}</ul>
          : <p className="ch-admin-empty"><CheckCircle2 size={16} className="text-emerald-600" aria-hidden/>Tudo em dia. Nenhum alerta ou aprovação pendente.</p>}
      </section>
      <section className="ch-report-card" aria-labelledby="ch-clients">
        <header><h3 id="ch-clients">Clientes</h3><Link href="/admin/clientes" className="ch-link">Ver todos</Link></header>
        {clients.length ? <ul className="ch-admin-list">{clients.map(c => <li key={c.id}>
          <Building2 size={16} className="text-slate-500" aria-hidden/>
          <div className="min-w-0 flex-1"><p className="truncate font-medium">{c.company}</p><p className="ch-meta truncate">{c.plan} · {c.agents} {c.agents === 1 ? "agente" : "agentes"}</p></div>
          <span className="ch-meta">{c.mrr}</span></li>)}</ul> : <p className="ch-admin-empty">Nenhum cliente ainda.</p>}
      </section>
    </div>
    <div className="ch-admin-home__links">
      <Link href="/admin/produtos-connectyhub" prefetch={false}><Store size={16} aria-hidden/><span><b>{fmt(business.stores)}</b> lojas com produtos</span><ArrowUpRight size={14} aria-hidden/></Link>
      <Link href="/admin/clientes" prefetch={false}><Users size={16} aria-hidden/><span><b>{fmt(business.clientAgents)}</b> agentes dos clientes</span><ArrowUpRight size={14} aria-hidden/></Link>
      <Link href="/admin/whatsapp/agentes" prefetch={false}><Building2 size={16} aria-hidden/><span><b>{fmt(business.internalAgents)}</b> agentes da ConnectyHub</span><ArrowUpRight size={14} aria-hidden/></Link>
    </div>
    <details className="ch-admin-details">
      <summary><ChevronDown size={16} aria-hidden/>Detalhes da plataforma: gráficos, auditoria e infraestrutura</summary>
      <div>{details}</div>
    </details>
  </section>;
}
