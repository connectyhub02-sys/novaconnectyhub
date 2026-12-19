"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Crown, Headset, Images, Loader2, Megaphone, ShoppingBag, Sparkles, Workflow, type LucideIcon } from "lucide-react";
import type { OfficeView, TeamMember } from "@/lib/client-os/coordination";
import { teamSectors } from "@/lib/client-os/team";

const look: Record<string, [LucideIcon, string]> = {
  management: [Crown, "bg-indigo-50 text-indigo-700 ring-indigo-100"],
  support: [Headset, "bg-emerald-50 text-emerald-700 ring-emerald-100"],
  sales: [ShoppingBag, "bg-amber-50 text-amber-700 ring-amber-100"],
  social: [Images, "bg-pink-50 text-pink-700 ring-pink-100"],
  ads: [Megaphone, "bg-violet-50 text-violet-700 ring-violet-100"],
  automation: [Workflow, "bg-cyan-50 text-cyan-700 ring-cyan-100"],
  tools: [Sparkles, "bg-blue-50 text-blue-700 ring-blue-100"],
};

function status(m: TeamMember): [string, string] {
  if (m.working) return ["Trabalhando agora", "bg-emerald-50 text-emerald-700"];
  if (/^conectad/i.test(m.state)) return ["Conectado", "bg-teal-50 text-teal-700"];
  if (/paus/i.test(m.state)) return ["Pausado", "bg-amber-50 text-amber-700"];
  if (/desconect|sem vínculo/i.test(m.state)) return [m.state, "bg-rose-50 text-rose-700"];
  return ["Disponível", "bg-slate-100 text-slate-600"];
}

/** The same team that works in the 3D office, as one roster for the selected company. */
export function OfficeAgentsPanel({ companyId }: { companyId: string | null }) {
  const [state, setState] = useState<{ id: string; view: OfficeView | null } | null>(null);
  const [sector, setSector] = useState<string>("all");
  useEffect(() => {
    if (!companyId) return;
    const request = new AbortController();
    fetch(`/api/dashboard/office/work?shell=client&view=tower&companyId=${encodeURIComponent(companyId)}`, { cache: "no-store", signal: request.signal })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then((view: OfficeView) => { if (view.organizationId === companyId) setState({ id: companyId, view }); })
      .catch(() => { if (!request.signal.aborted) setState({ id: companyId, view: null }); });
    return () => request.abort();
  }, [companyId]);
  if (!companyId) return <p className="text-sm text-slate-600">Escolha uma empresa no topo do painel para ver a equipe do escritório.</p>;
  const current = state?.id === companyId ? state : null;
  if (!current) return <p className="flex items-center gap-2 py-6 text-sm text-slate-600"><Loader2 size={16} className="animate-spin"/>Carregando a equipe do escritório…</p>;
  if (!current.view) return <p className="py-6 text-sm text-slate-600">Não foi possível carregar a equipe agora. Tente de novo em instantes.</p>;
  const members = current.view.members;
  const sectors = teamSectors.map(s => ({ id: s.id as string, name: s.name, count: members.filter(m => m.sector === s.id).length })).filter(s => s.count);
  const shown = sector === "all" ? members : members.filter(m => m.sector === sector);
  const working = members.filter(m => m.working).length;
  const sectorName = (id: string) => sectors.find(s => s.id === id)?.name ?? "";
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="rounded-lg bg-white p-2 text-blue-700 ring-1 ring-slate-200"><Building2 size={18} aria-hidden/></span>
        <div><p className="text-sm font-semibold text-slate-900">{members.length} agentes em {sectors.length} setores</p>
          <p className="text-xs text-slate-500">{working ? `${working} trabalhando agora` : "Nenhum em atividade agora"}{current.view.floor ? ` · ${current.view.floor}º andar da ConnectyHub Tower` : ""}</p></div>
      </div>
      <Link href="/dashboard" className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700">Ver no escritório 3D</Link>
    </div>
    <div role="tablist" aria-label="Setores" className="flex flex-wrap gap-1.5">
      {[{ id: "all", name: "Todos", count: members.length }, ...sectors].map(s =>
        <button key={s.id} type="button" role="tab" aria-selected={sector === s.id} onClick={() => setSector(s.id)}
          className={"rounded-full px-3 py-1 text-[13px] font-medium transition " + (sector === s.id ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300")}>
          {s.name} <span className={sector === s.id ? "text-white/70" : "text-slate-400"}>{s.count}</span></button>)}
    </div>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {shown.map(m => {
        const [Icon, tone] = look[m.sector] ?? [Building2, "bg-slate-50 text-slate-700 ring-slate-100"];
        const [label, pill] = status(m);
        return <li key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <span className={"flex size-11 shrink-0 items-center justify-center rounded-full ring-4 " + tone}><Icon size={20} aria-hidden/></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{m.name}</p>
            <p className="truncate text-xs text-slate-500">{sectorName(m.sector)}</p>
          </div>
          <span title={m.state} className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium " + pill}>{label}</span>
        </li>;
      })}
    </ul>
  </div>;
}
