"use client";

import Link from "next/link";
import { TeamDesk } from "./team-desk";
import { AgentPhoto } from "./agent-photo";
import { useEffect, useState } from "react";
import { Bot, ChartNoAxesCombined, Headset, Images, RefreshCw, Store, Workflow, Wrench } from "lucide-react";
import { officePlans, planNames, teamTier, skillsFor, teamSectors, teamCapacity } from "@/lib/client-os/team";
import { type OfficeSnapshot } from "@/lib/client-os/office";

const styles = {
  management: [Bot, "bg-indigo-50 text-indigo-700"],
  support: [Headset, "bg-teal-50 text-teal-700"],
  sales: [Store, "bg-amber-50 text-amber-700"],
  social: [Images, "bg-pink-50 text-pink-700"],
  ads: [ChartNoAxesCombined, "bg-blue-50 text-blue-700"],
  automation: [Workflow, "bg-violet-50 text-violet-700"],
  tools: [Wrench, "bg-cyan-50 text-cyan-700"],
} as const;

function upgradeMessage(companyId: string, code: string | null) {
  const tier = teamTier(code);
  if (!tier || code === "internal") return "";
  try {
    const key = "office-plan:" + companyId;
    const previous = teamTier(localStorage.getItem(key));
    localStorage.setItem(key, code ?? "");
    if (previous && officePlans.indexOf(previous) < officePlans.indexOf(tier)) {
      return "Nossa equipe cresceu! Veja as novas funções do plano " + planNames[tier] + ".";
    }
  } catch { /* Storage may be disabled. */ }
  return "";
}

function presence(a: OfficeSnapshot["attendants"][number]) {
  if (a.status === "paused") return "Pausado";
  if (a.status === "needs_review") return "Revisar configuração";
  if (a.channel === "unknown") return "Conexão sem confirmação";
  if (a.channel === "unlinked") return "Vincular WhatsApp";
  if (a.channel === "disconnected") return "WhatsApp desconectado";
  if (a.running) return "Em execução";
  if (a.running === null) return "Conectado · atividade indisponível";
  return a.status === "online" ? "Conectado" : "WhatsApp conectado · agente inativo";
}

export function CompanyOffice({ companyId }: { companyId: string }) {
  const [snapshot, setSnapshot] = useState<OfficeSnapshot | null>(null);
  const [news, setNews] = useState<{ company: string; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    async function load() {
      clearTimeout(timer);
      request?.abort();
      if (document.hidden) { setSnapshot(null); return; }
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch("/api/dashboard/office?companyId=" + encodeURIComponent(companyId),
          { cache: "no-store", signal: controller.signal });
        if (!res.ok) throw Error();
        const data: OfficeSnapshot = await res.json();
        if (data.organizationId !== companyId) throw Error();
        if (request === controller) {
          setSnapshot(data); setFailed(false);
          const text = upgradeMessage(companyId, data.plan?.code ?? null);
          if (text) setNews({ company: companyId, text });
        }
      } catch {
        if (request === controller) { setSnapshot(null); setFailed(true); }
      } finally {
        clearTimeout(timeout);
        if (request === controller && !document.hidden) timer = setTimeout(load, 30000);
      }
    }
    void load();
    document.addEventListener("visibilitychange", load);
    return () => {
      document.removeEventListener("visibilitychange", load);
      clearTimeout(timer);
      request?.abort();
      request = undefined;
    };
  }, [companyId, revision]);

  const data = snapshot?.organizationId === companyId ? snapshot : null;
  const tier = teamTier(data?.plan?.code ?? null);
  const roles = skillsFor(tier);
  const limit = data?.plan?.agentLimit;
  const capacity = tier && limit != null && limit < Number.MAX_SAFE_INTEGER ? teamCapacity(tier, limit) : null;
  return <section aria-label="Escritório da empresa" className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-700"><Bot size={22}/></span>
        <div><h2 className="font-semibold">Escritório da empresa</h2>
          <p className="text-xs text-slate-500">7 setores{tier && data?.plan?.code !== "internal" && <> · {data?.plan?.code === "trial" ? "Teste" : planNames[tier]}{capacity && <> · até {capacity} funções e atendentes</>}</>}</p></div>
      </div>
      <button type="button" onClick={() => refresh(v => v + 1)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-blue-700">
        <RefreshCw size={14}/>Atualizar {data && "· " + new Date(data.observedAt).toLocaleTimeString("pt-BR")}
      </button>
    </header>
    <TeamDesk companyId={companyId} shell="client" floor={data?.floor}/>
    {news?.company === companyId && <div role="status" className="mt-3 flex justify-between gap-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
      {news.text}<button type="button" onClick={()=>setNews(null)}>Fechar</button>
    </div>}
    <div className="my-3 grid items-start gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {teamSectors.map(dept => {
        const [Icon, color] = styles[dept.id];
        const members = roles.filter(s=>s.sector===dept.id);
        return <details key={dept.id} className="group rounded-xl border border-slate-200 p-3">
          <summary className="flex cursor-pointer list-none items-center gap-3">
            <span className={"grid size-9 shrink-0 place-items-center rounded-xl " + color}><Icon size={18}/></span>
            <span className="min-w-0 text-sm font-semibold">{dept.name}
              <span className="block text-xs font-normal text-slate-600">{dept.id === "support" ?
                (data ? data.attendants.length + " atendente(s) cadastrado(s)" : "Agentes de WhatsApp") :
                members.length ? members.map(m=>m.specialist).join(" · ") : "Ferramentas do setor"}</span>
            </span><span aria-hidden className="ml-auto text-blue-700 group-open:rotate-180">⌄</span>
          </summary>
          <div className="mt-3 space-y-3 border-t border-slate-100 pt-2 text-xs">
            {members.map(m=><div key={m.id}>
              <strong className="flex items-center gap-1">{dept.id !== "support" && <Bot size={15}/>}{m.title}</strong>
              <p className="mt-1 text-slate-600">{m.steps}</p><p className="mt-1 text-slate-500">{m.cost}</p>
              {m.id==="design" && m.href && <Link className="mt-2 inline-block rounded-lg bg-blue-700 px-3 py-2 text-white" href={m.href}>Montar criativo</Link>}
            </div>)}
            <div className="flex flex-wrap gap-2">
              {("roles" in dept ? dept.roles : [["Empresa","/dashboard/empresa"]]).map(([label, href])=>
                <Link key={href} href={href} prefetch={false} className="rounded-lg border border-slate-200 px-2 py-1.5 font-medium text-blue-700">{label}</Link>)}
            </div>
          </div>
        </details>;
      })}
    </div>
    <h3 className="mb-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600">Atendentes de WhatsApp</h3>
    {data?.partial && <p role="status" className="text-xs text-amber-800">Alguns registros ou estados estão indisponíveis.</p>}
    {!data ? <p role="status" className="text-sm text-slate-500">{failed ? "Não foi possível atualizar os atendentes." : "Consultando atendentes…"}</p> :
      data.attendants.length ? <ul className="grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
        {data.attendants.map(a => <li key={a.id} className="flex min-w-0 items-center gap-3 px-2 py-1">
          <AgentPhoto name={a.name} src={a.avatar} size="md" />
          <div className="min-w-0"><p className="truncate text-sm font-medium">{a.name}</p>
            <p className={presence(a) === "Em execução" ? "text-xs text-emerald-700" : "text-xs text-slate-500"}>{presence(a)}</p></div>
        </li>)}
      </ul> : <Link className="text-sm text-blue-700 hover:underline" href="/dashboard/whatsapp">Configurar o primeiro atendente</Link>}
  </section>;
}
