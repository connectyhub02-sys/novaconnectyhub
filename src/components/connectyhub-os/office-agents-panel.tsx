"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Loader2 } from "lucide-react";
import type { OfficeView } from "@/lib/client-os/coordination";
import { teamSectors } from "@/lib/client-os/team";

/** The same team that works in the 3D office, listed by sector for the selected company. */
export function OfficeAgentsPanel({ companyId }: { companyId: string | null }) {
  const [state, setState] = useState<{ id: string; view: OfficeView | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (!companyId) return;
    const request = new AbortController();
    fetch(`/api/dashboard/office/work?shell=client&view=tower&companyId=${encodeURIComponent(companyId)}`, { cache: "no-store", signal: request.signal })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then((view: OfficeView) => { if (view.organizationId === companyId) setState({ id: companyId, view, failed: false }); })
      .catch(() => { if (!request.signal.aborted) setState({ id: companyId, view: null, failed: true }); });
    return () => request.abort();
  }, [companyId]);
  if (!companyId) return <p className="text-sm text-slate-600">Escolha uma empresa no topo do painel para ver a equipe do escritório.</p>;
  const current = state?.id === companyId ? state : null;
  if (!current) return <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={16} className="animate-spin"/>Carregando a equipe do escritório…</p>;
  if (!current.view) return <p className="text-sm text-slate-600">Não foi possível carregar a equipe agora. Tente de novo em instantes.</p>;
  const members = current.view.members;
  const sectors = teamSectors.map(s => ({ ...s, people: members.filter(m => m.sector === s.id) })).filter(s => s.people.length);
  return <div className="space-y-3">
    <p className="text-sm text-slate-600">Quem trabalha para esta empresa no escritório e o papel de cada um. Os agentes de atendimento aparecem também na aba Agentes.</p>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {sectors.map(s => <section key={s.id} className="rounded-xl border border-slate-200 bg-white">
        <h3 className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-sm font-semibold"><Building2 size={15} className="text-slate-500"/>{s.name}</h3>
        <ul className="divide-y divide-slate-100">{s.people.map(m => <li key={m.id} className="flex items-center gap-2 px-4 py-2">
          <span className={"size-2 shrink-0 rounded-full " + (m.working ? "bg-emerald-500" : "bg-slate-300")} aria-hidden/>
          <div className="min-w-0"><p className="truncate text-sm font-medium">{m.name}</p><p className="truncate text-xs text-slate-500">{m.state}</p></div></li>)}</ul>
      </section>)}
    </div>
    {current.view.floor ? <p className="text-xs text-slate-500">Esta equipe fica no {current.view.floor}º andar da ConnectyHub Tower. <Link href="/dashboard" className="font-medium text-blue-700">Ver no escritório 3D</Link></p> : null}
  </div>;
}
