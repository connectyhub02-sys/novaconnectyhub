"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, BrainCircuit, Building2, ChevronLeft, ChevronRight, Crown, GraduationCap, Headset, Images, Loader2, Megaphone, ShoppingBag, Sparkles, Users, Workflow, X, type LucideIcon } from "lucide-react";
import type { OfficeView, TeamMember } from "@/lib/client-os/coordination";
import { skills, teamSectors } from "@/lib/client-os/team";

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
  const [view, setView] = useState<"team" | "intel">("team");
  const [tour, setTour] = useState<number | null>(null);
  useEffect(() => {
    if (!companyId) return;
    const request = new AbortController();
    fetch(`/api/dashboard/office/work?shell=client&companyId=${encodeURIComponent(companyId)}`, { cache: "no-store", signal: request.signal })
      .then(res => res.ok ? res.json() : Promise.reject())
      .then((view: OfficeView) => { if (view.organizationId === companyId) setState({ id: companyId, view }); })
      .catch(() => { if (!request.signal.aborted) setState({ id: companyId, view: null }); });
    return () => request.abort();
  }, [companyId]);
  const loaded = state?.id === companyId ? state.view : null;
  useEffect(() => {
    if (!companyId || !loaded?.activity || !loaded.members.length) return;
    const key = `connectyhub:team-tour:${companyId}:${loaded.activity.id}`;
    if (window.localStorage.getItem(key)) return;
    window.localStorage.setItem(key, "1");
    const timer = window.setTimeout(() => setTour(0), 400);
    return () => window.clearTimeout(timer);
  }, [companyId, loaded]);
  if (!companyId) return <p className="text-sm text-slate-600">Escolha uma empresa no topo do painel para ver a equipe do escritório.</p>;
  const current = state?.id === companyId ? state : null;
  if (!current) return <p className="flex items-center gap-2 py-6 text-sm text-slate-600"><Loader2 size={16} className="animate-spin"/>Carregando a equipe do escritório…</p>;
  if (!current.view) return <p className="py-6 text-sm text-slate-600">Não foi possível carregar a equipe agora. Tente de novo em instantes.</p>;
  const members = current.view.members;
  const sectors = teamSectors.map(s => ({ id: s.id as string, name: s.name, count: members.filter(m => m.sector === s.id).length })).filter(s => s.count);
  const shown = sector === "all" ? members : members.filter(m => m.sector === sector);
  const working = members.filter(m => m.working).length;
  const sectorName = (id: string) => sectors.find(s => s.id === id)?.name ?? "";
  const activity = current.view.activity ?? null;
  const tabs = <div role="tablist" aria-label="Escritório de agentes" className="flex gap-1 rounded-xl bg-slate-100 p-1">
    {([["team", "Equipe", Users], ["intel", "Central de inteligência", BrainCircuit]] as const).map(([id, label, Icon]) =>
      <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
        className={"inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition " + (view === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
        <Icon size={16} aria-hidden/>{label}</button>)}
  </div>;
  if (view === "intel") return <div className="space-y-4">{tabs}<IntelligenceCenter view={current.view} /></div>;
  return <div className="space-y-4">
    {tabs}
    {activity ? <div className="flex flex-wrap items-center gap-4 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white px-4 py-3.5">
      <span className="rounded-xl bg-blue-700 p-2.5 text-white"><GraduationCap size={20} aria-hidden/></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Sua equipe é formada para {activity.label}</p>
        <p className="text-xs text-slate-600">Estes não são agentes genéricos. São funcionários digitais configurados para o ramo de atuação da sua empresa, formados pela Escola de Agentes ConnectyHub e coordenados pelo Max.</p>
      </div>
      <button type="button" onClick={() => setTour(0)} className="rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-600">Conheça sua equipe</button>
    </div> : <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Defina o ramo de atuação da empresa para receber a equipe formada para ele.</p>}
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
            {activity ? <p className={"truncate text-[11px] " + (m.formation?.status === "trained" ? "text-emerald-700" : "text-slate-400")}>{m.formation?.status === "trained" ? `Formado para ${activity.label}` : `Formação para ${activity.label} em andamento`}</p> : null}
          </div>
          <span title={m.state} className={"shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium " + pill}>{label}</span>
        </li>;
      })}
    </ul>
    {tour !== null && members[tour] ? <TeamTour members={members} index={tour} activity={activity} sectorName={sectorName} onMove={setTour} onClose={() => setTour(null)} /> : null}
  </div>;
}

const roleInfo = new Map(skills.map(s => [s.id, s]));

function TeamTour({ members, index, activity, sectorName, onMove, onClose }: {
  members: TeamMember[]; index: number; activity: { id: string; label: string } | null; sectorName: (id: string) => string;
  onMove: (i: number) => void; onClose: () => void;
}) {
  const m = members[index];
  const [Icon, tone] = look[m.sector] ?? [Building2, "bg-slate-50 text-slate-700 ring-slate-100"];
  const role = roleInfo.get(m.id);
  const ramo = activity?.label ?? "o seu negócio";
  const what = m.human ? "Atende seus clientes no WhatsApp, Instagram e Messenger, qualifica os contatos e avisa você das vendas e pedidos." : role?.steps ?? m.title ?? "";
  const trained = m.formation?.status === "trained";
  return <div className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/55 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-labelledby="tour-title" className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
      <div className="relative bg-gradient-to-br from-slate-900 to-blue-900 px-6 pb-6 pt-5 text-white">
        <button type="button" onClick={onClose} aria-label="Fechar apresentação" className="absolute right-3 top-3 rounded-lg p-1.5 text-white/70 hover:bg-white/10"><X size={18}/></button>
        <p className="text-[11px] uppercase tracking-wider text-white/60">Conheça sua equipe · {index + 1} de {members.length}</p>
        <div className="mt-4 flex items-center gap-4">
          <span className={"flex size-16 shrink-0 items-center justify-center rounded-full ring-4 " + tone}><Icon size={28} aria-hidden/></span>
          <div className="min-w-0"><h2 id="tour-title" className="text-xl font-semibold">{m.name}</h2>
            <p className="text-sm text-white/75">{sectorName(m.sector)}{role?.title ? ` · ${role.title}` : ""}</p></div>
        </div>
      </div>
      <div className="space-y-3 px-6 py-5">
        <p className="text-sm font-medium text-slate-900">{m.sector === "management" ? `Coordena toda a equipe para ${ramo}.` : `Trabalha para ${ramo}.`}</p>
        <p className="text-sm leading-relaxed text-slate-600">{what}</p>
        <p className={"flex items-center gap-2 rounded-lg px-3 py-2 text-xs " + (trained ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-600")}>
          <GraduationCap size={15} aria-hidden/>
          {trained ? `Formado pela Escola de Agentes ConnectyHub para ${ramo} · versão ${m.formation?.version}` : `Formação específica para ${ramo} em andamento na Escola de Agentes ConnectyHub. Enquanto isso, trabalha com a formação geral da função.`}
        </p>
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3">
        <button type="button" disabled={index === 0} onClick={() => onMove(index - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"><ChevronLeft size={16}/>Anterior</button>
        <div className="flex gap-1" aria-hidden>{members.map((_, i) => <span key={i} className={"size-1.5 rounded-full " + (i === index ? "bg-blue-700" : "bg-slate-200")} />)}</div>
        {index < members.length - 1
          ? <button type="button" onClick={() => onMove(index + 1)} className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Próximo<ChevronRight size={16}/></button>
          : <button type="button" onClick={onClose} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Começar</button>}
      </div>
    </div>
  </div>;
}


/** What each agent did and how it is doing: the team's shared memory. Max reads the same records to coordinate the team. */
function IntelligenceCenter({ view }: { view: OfficeView }) {
  const tasks = view.tasks ?? [];
  const journal = view.journal ?? [];
  const names = new Map(view.members.map(m => [m.human ? "support" : m.id, m.name]));
  const reports = view.members.map(m => {
    const role = m.human ? "support" : m.id;
    const notes = journal.filter(e => e.roleId === role);
    const own = tasks.filter(t => t.skill === m.id);
    return { m, notes, own, last: notes[0]?.summary ?? own[0]?.brief ?? null, when: notes[0]?.createdAt ?? own[0]?.created_at ?? null };
  });
  const active = view.members.filter(m => m.working).length;
  const reporting = reports.filter(r => r.notes.length || r.own.length).length;
  const day = (v: string) => new Date(v).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-3">
      {([["Agentes na equipe", view.members.length], ["Trabalhando agora", active], ["Com relatório", reporting]] as const).map(([label, value]) =>
        <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-semibold tabular-nums text-slate-900">{value}</p></div>)}
    </div>
    <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600"><BrainCircuit size={15} className="mt-0.5 shrink-0 text-blue-700" aria-hidden/>
      Cada agente registra aqui o que fez. Os outros agentes leem estes registros antes de trabalhar, e o Max usa o mesmo relatório para coordenar a equipe.</p>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <ul className="space-y-2">
        {reports.map(({ m, notes, own, last, when }) => {
          const [Icon, tone] = look[m.sector] ?? [Building2, "bg-slate-50 text-slate-700 ring-slate-100"];
          const count = notes.length + own.length;
          return <li key={m.id} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-3">
              <span className={"flex size-9 shrink-0 items-center justify-center rounded-full ring-4 " + tone}><Icon size={16} aria-hidden/></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{m.name}</p>
                <p className="truncate text-xs text-slate-500">{m.working ? "Trabalhando agora" : m.state}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"><Activity size={12} aria-hidden/>{count} {count === 1 ? "registro" : "registros"}</span>
            </div>
            <p className={"mt-2 border-t border-slate-100 pt-2 text-xs " + (last ? "text-slate-600" : "text-slate-400")}>
              {last ? <><span className="font-medium text-slate-800">Último: </span>{last}{when ? <span className="text-slate-400"> · {day(when)}</span> : null}</> : "Ainda sem registros."}
            </p>
          </li>;
        })}
      </ul>
      <section aria-labelledby="team-timeline" className="h-fit rounded-xl border border-slate-200 bg-white">
        <h3 id="team-timeline" className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">Linha do tempo da equipe</h3>
        {journal.length ? <ol className="max-h-[32rem] space-y-3 overflow-y-auto px-4 py-3">
          {journal.slice(0, 25).map(e => <li key={e.id} className="border-l-2 border-blue-200 pl-3 text-xs">
            <p className="text-slate-400">{day(e.createdAt)} · <span className="font-medium text-slate-700">{names.get(e.roleId) ?? roleInfo.get(e.roleId)?.specialist ?? e.roleId}</span></p>
            <p className="mt-0.5 text-slate-600">{e.summary}</p>
          </li>)}
        </ol> : <p className="px-4 py-4 text-xs text-slate-500">Quando a equipe publicar, criar peças, analisar campanhas ou receber tarefas, tudo aparece aqui.</p>}
      </section>
    </div>
  </div>;
}
