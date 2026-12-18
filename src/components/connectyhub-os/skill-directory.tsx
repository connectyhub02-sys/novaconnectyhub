"use client";

import { useState } from "react";
import { operationTools } from "@/lib/admin/operation-model";
import Link from "next/link";
import { StudioSettings } from "./studio-settings";
import { Bot, ChevronRight, ShieldCheck, Users } from "lucide-react";
import { skills, planNames, skillsFor, officePlans, teamSectors, type OfficePlan } from "@/lib/client-os/team";

export function SkillDirectory() {
  const [plan, setPlan] = useState<OfficePlan>("scale");
  const [sector, setSector] = useState("");
  const [selected, select] = useState("design");
  const list = skillsFor(plan).filter(s => !sector || s.sector === sector);
  const current = list.find(s => s.id === selected) ?? list[0];
  const operation = operationTools[current.id];
  const [paused,setPaused]=useState<string[]|null>(null);
  const [busy,wait]=useState(false);
  const [failure,warn]=useState(false);
  async function sync(change=false){
    const url="/api/admin/office-skills";
    const stop=!paused?.includes(current.id);
    if(change&&!window.confirm((stop?"Pausar":"Retomar")+" novas tarefas de “"+current.title+"” para todas as empresas, inclusive a sede? O uso direto da ferramenta continuará disponível."))return;
    wait(true);warn(false);
    try{
      if(change){
        const update=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({skill:current.id,version:current.version,paused:stop})});
        if(!update.ok)throw Error();
      }
      const res=await fetch(url,{cache:"no-store"});
      if(!res.ok)throw Error();
      setPaused(await res.json());
    }catch{warn(true);setPaused(null)}finally{wait(false)}
  }
  const field = "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm";
  return <div className="mx-auto max-w-6xl space-y-4 text-slate-900">
    <header><p className="text-xs font-semibold text-blue-700">Desenvolvimento</p>
      <h1 className="text-2xl font-semibold tracking-tight">Central de skills</h1>
      <p className="text-sm text-slate-600">Catálogo da equipe digital · {skills.length} funções documentadas em {teamSectors.length} setores</p>
    </header>
    <StudioSettings/>
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-xs">Modelo de equipe
        <select className={field} value={plan} onChange={e=>setPlan(e.target.value as OfficePlan)}>
          {officePlans.map(p=><option value={p} key={p}>{planNames[p]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-xs">Setor
        <select className={field} value={sector} onChange={e=>setSector(e.target.value)}>
          <option value="">Todos os setores</option>
          {teamSectors.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
        </select>
      </label>
      <p className="mb-2 text-xs text-slate-600">{list.length} de {skills.length} skills</p>
    </div>
    <div className="grid items-start gap-4 md:grid-cols-[minmax(16rem,2fr)_3fr]">
      <div aria-label="Skills da equipe" className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white md:max-h-[60vh]">
        {list.map(s=><button type="button" key={s.id} onClick={()=>select(s.id)} aria-pressed={current.id === s.id}
          className="flex w-full items-center justify-between gap-2 p-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
          <span><strong className="block font-semibold">{s.title}</strong><span className="text-xs text-slate-600">{s.specialist}</span></span><ChevronRight className="shrink-0" size={15}/>
        </button>)}
      </div>
      <section aria-live="polite" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <div className="flex items-center gap-3"><Bot size={24} className="text-blue-700"/>
          <div><p className="text-xs text-slate-500">{teamSectors.find(s=>s.id===current.sector)?.name} · Ficha v{current.version}</p>
          <h2 className="text-lg font-semibold">{current.title}</h2></div></div>
        <div><strong>{current.specialist}</strong><p className="mt-1 leading-6 text-slate-700">{current.steps}</p></div>
        {current.id!=="coordination"&&<div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-xs text-slate-600">Novas tarefas desta função em todas as empresas e na sede. A pausa preserva o histórico e o acesso direto às ferramentas.</p>
          <button disabled={busy} className="rounded-lg border border-slate-200 px-3 py-2 font-medium text-blue-800" onClick={()=>sync(!!paused)}>
            {busy?"Consultando…":!paused?"Consultar estado":paused.includes(current.id)?"Retomar tarefas":"Pausar novas tarefas"}</button>
          {failure&&<p role="alert">Estado indisponível. Consulte novamente antes de alterar.</p>}
        </div>}
        {current.partners && <div className="flex items-center gap-2"><Users size={16}/>Em conjunto com {current.partners}</div>}
        <div className="space-y-2 rounded-xl bg-slate-50 p-3">
          <strong className="flex items-center gap-2"><ShieldCheck size={16}/>Acesso e consumo</strong>
          <p>Equipe a partir do {planNames[current.from]} · {current.href ? "Ferramenta do painel" : "Em preparação"}</p>
          <p>{current.cost}</p>
        </div>
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <strong>Disponibilidade nos painéis</strong>
          <p className="break-all text-xs text-slate-600">Cliente · {current.href ?? "Integração pendente"}</p>
          {current.id==="design" && <p className="text-xs text-slate-600">O editor manual está incluído no Start, Pro e Scale ativos. O especialista integra a equipe Scale.</p>}
          <p className="text-xs text-slate-600">Nossa operação · {operation.note}</p>
          {operation.href && <Link href={operation.href} prefetch={false} className="inline-flex rounded-lg bg-blue-700 px-4 py-2 text-white">Abrir na nossa operação</Link>}
        </div>
      </section>
    </div>
    <p className="text-xs text-slate-600">A distribuição é a referência da equipe. Cada ferramenta valida o acesso da empresa. As fichas descrevem as tarefas e não iniciam execuções automáticas.</p>
  </div>;
}
