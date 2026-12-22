"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RefreshCw } from "lucide-react";
import { activityText, journeys, statusLabels, type Activity } from "@/lib/automations/activity-display";
import { calendarDate } from "@/lib/automations/calendar-view";
import type { FollowUpResultRow } from "@/lib/automations/follow-up-results";
import { AutomationHint } from "./automation-setting";

const field="h-9 min-w-0 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800";
const button=field+" inline-flex items-center justify-center gap-1.5 font-medium hover:bg-slate-50 disabled:opacity-50";
const endpoint=(companyId:string)=>"/api/dashboard/automations/monitor?companyId="+encodeURIComponent(companyId);
const brl=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const time=(date:Date,zone:string)=>date.toLocaleTimeString("pt-BR",{timeZone:zone});

function useMonitor<T>(url:string,delay:number,paused=false) {
  const [snapshot,setSnapshot]=useState<{url:string;data:T;at:Date}>();
  const [error,setError]=useState("");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(paused) return;
    let timer:ReturnType<typeof setTimeout>;
    let request:AbortController|undefined;
    async function refresh(){
      clearTimeout(timer);
      request?.abort();
      if(document.hidden) return;
      const controller=new AbortController();
      request=controller;
      try {
        const response=await fetch(url,{signal:controller.signal,cache:"no-store"});
        const data=await response.json();
        if(!response.ok) throw new Error(data.error);
        if(!controller.signal.aborted){setError("");setSnapshot({url,data,at:new Date()});}
      } catch {
        if(!controller.signal.aborted) setError("Falha na atualização. Tentando novamente…");
      } finally {
        if(!controller.signal.aborted) timer=setTimeout(refresh,delay);
      }
    }
    document.addEventListener("visibilitychange",refresh);
    void refresh();
    return ()=>{clearTimeout(timer);request?.abort();document.removeEventListener("visibilitychange",refresh)};
  },[url,delay,paused,revision]);
  return {snapshot:snapshot?.url===url?snapshot:undefined,error,refresh:()=>setRevision(r=>r+1)};
}

function DownloadReport({companyId,zone}:{companyId:string;zone:string}) {
  const [from,setFrom]=useState(()=>calendarDate(new Date(),zone));
  const [to,setTo]=useState(from);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function download(){
    setBusy(true);setError("");
    try {
      const result=await fetch(endpoint(companyId)+"&"+new URLSearchParams({mode:"csv",from,to}),{cache:"no-store"});
      if(!result.ok || !result.headers.get("content-type")?.includes("text/csv")){
        const body=await result.json().catch(()=>null);
        setError(body?.error||"Falha ao baixar o relatório.");return;
      }
      const url=URL.createObjectURL(await result.blob());
      const a=document.createElement("a");
      a.href=url;a.download="atividade-"+from+"-"+to+".csv";a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{setError("Falha ao baixar o relatório.");}finally{setBusy(false)}
  }
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-end gap-2 text-xs font-medium text-slate-600">
      <label className="grid gap-1">De<input className={field} type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
      <label className="grid gap-1">Até<input className={field} type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      <button type="button" className={button} disabled={!from||!to||from>to||busy} onClick={download}><Download size={15}/>{busy?"Baixando…":"Baixar CSV"}</button>
    </div>
    <p className="text-xs text-slate-500">Todas as execuções pela última atualização no período, sem os filtros da tela. Fuso {zone.replaceAll("_"," ")}.</p>
    {from>to && <p role="alert" className="text-xs text-rose-700">A data final deve ser igual ou posterior à inicial.</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </div>;
}

export function FollowUpActivity({companyId}:{companyId:string}){
  const [paused,setPaused]=useState(false);
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [following,setFollowing]=useState(true);
  const view=useRef<HTMLDivElement>(null);
  const {snapshot,error,refresh}=useMonitor<{items:Activity[];timezone:string}>(endpoint(companyId)+"&mode=live",10000,paused);
  const zone=snapshot?.data.timezone??"America/Sao_Paulo";
  const rows=(snapshot?.data.items??[]).filter(row=>(!status||status===row.status) &&
    Object.values(activityText(row)).join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  useEffect(()=>{
    if(following && view.current) view.current.scrollTop=view.current.scrollHeight;
  },[snapshot,following,status,search]);
  async function close(dispatchId:string){
    setBusy(true);setNotice("");
    try{
      const response=await fetch("/api/dashboard/automations",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({companyId,action:"close_uncertain",dispatchId})});
      if(!response.ok) throw new Error();
      setPaused(false);refresh();setNotice("Verificação encerrada sem reenvio.");
    }catch{setNotice("Não foi possível encerrar. Atualize a atividade e tente novamente.");}
    finally{setBusy(false)}
  }
  return <section className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="flex items-center font-semibold">Atividade de relacionamento<AutomationHint label="Atividade">Últimas 100 execuções. As linhas mostram o estado mais recente de cada execução, em ordem de atualização. A consulta é renovada a cada 10 segundos.</AutomationHint></h2>
      <button type="button" className={button+" ml-auto"} disabled={!snapshot} onClick={()=>{setPaused(!paused);setFollowing(true)}}>
        {paused?<Play size={14}/>:<Pause size={14}/>}{paused?"Retomar":"Pausar"}</button>
      <button type="button" aria-label="Atualizar atividade" className={button} onClick={()=>{setPaused(false);refresh()}}><RefreshCw size={15}/></button>
    </div>
    <div className="flex flex-wrap gap-2">
      <input className={field+" flex-auto"} type="search" aria-label="Buscar atividade" placeholder="Buscar contato ou automação" value={search} onChange={e=>setSearch(e.target.value)}/>
      <select className={field} value={status} aria-label="Filtrar por status" onChange={e=>setStatus(e.target.value)}>
        <option value="">Todos os status</option>
        {Object.entries(statusLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
    </div>
    <div className="overflow-hidden rounded-xl bg-[#0b1426] text-[#f1f5f9]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 text-xs">
        <span className={paused||error?"text-[#fcd34d]":"text-[#6ee7b7]"}>● {paused?"Pausada":error?"Reconectando":snapshot?"Ao vivo · 10 s":"Conectando…"}</span>
        <span className="text-[#cbd5e1]">{rows.length} registros {snapshot && "· "+time(snapshot.at,zone)}</span>
        {!following && <button type="button" className="text-[#7dd3fc] underline" onClick={()=>setFollowing(true)}>Ir ao fim ↓</button>}
      </div>
      <div role="log" aria-live="off" aria-label="Execuções recentes" tabIndex={0} ref={view}
        onScroll={e=>{const el=e.currentTarget;setFollowing(el.scrollHeight-el.clientHeight-el.scrollTop<20)}}
        className="h-[clamp(16rem,48dvh,36rem)] overflow-auto overscroll-contain px-3 py-2 font-mono text-xs leading-5 [overflow-anchor:none]">
        {!rows.length && <p className="p-2 text-[#a5b5ce]">{error || (!snapshot?"Carregando…":search||status?"Nenhuma execução corresponde aos filtros.":"Aguardando as primeiras execuções…")}</p>}
        {rows.map(row=>{
          const text=activityText(row);
          const color=row.status==="sent"?"text-[#6ee7b7]":row.status==="failed"?"text-[#fda4af]":row.status==="uncertain"?"text-[#fcd34d]":"text-[#67e8f9]";
          return <div key={row.id} className="border-b border-white/5 py-1 [overflow-wrap:anywhere]">
            <time dateTime={row.updated_at} className="text-[#a5b5ce]">{new Date(row.updated_at).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"medium",timeZone:zone})}</time>{" "}
            <span className={color}>[{text.status}]</span>{" "}{text.journey} · <strong className="font-medium text-[#bae6fd]">{text.lead}</strong>
            {row.status==="pending" && <span> · previsto para {new Date(row.scheduled_for).toLocaleString("pt-BR",{timeZone:zone})}</span>}
            {text.detail && <span className="text-[#a5b5ce]"> · {text.detail}</span>}
            {row.status==="uncertain" && <button type="button" className="ml-2 text-[#fde68a] underline" disabled={busy} onClick={()=>close(row.id)}>Conferi a conversa. Encerrar sem reenviar</button>}
          </div>
        })}
      </div>
    </div>
    {(notice||error) && <p role="status" className="text-sm">{notice||error}</p>}
    {snapshot && <DownloadReport companyId={companyId} zone={zone}/>}
  </section>;
}

export function FollowUpResults({companyId}:{companyId:string}){
  const [days,setDays]=useState("30"),[kind,setKind]=useState("");
  const {snapshot,error,refresh}=useMonitor<{rows:FollowUpResultRow[]}>(endpoint(companyId)+"&mode=results&days="+days,60000);
  const rows=(snapshot?.data.rows??[]).filter(row=>!kind||row.kind===kind);
  const sum=(key:"sales"|"revenue"|"sent"|"replied")=>rows.reduce((total,row)=>total+row[key],0);
  return <section className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto flex items-center font-semibold">Resultados das retomadas<AutomationHint label="Resultados">Cada envio conta uma resposta se o contato respondeu em até 48 horas. Uma venda é atribuída à recuperação do próprio pedido ou à última retomada do contato nos sete dias anteriores ao pagamento.</AutomationHint></h2>
      <select className={field} aria-label="Período dos resultados" value={days} onChange={e=>setDays(e.target.value)}>
        <option value="1">Últimas 24 horas</option>{[7,30,90].map(n=><option key={n} value={n}>Últimos {n} dias</option>)}
      </select>
      <select className={field} aria-label="Tipo de automação" value={kind} onChange={e=>setKind(e.target.value)}>
        <option value="">Todas as automações</option>{Object.entries(journeys).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select>
      <button type="button" className={button} aria-label="Atualizar resultados" onClick={refresh}><RefreshCw size={15}/></button>
    </div>
    {error && <p role="alert" className="text-sm text-amber-800">{error}</p>}
    {snapshot && <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 @2xl:grid-cols-4">
      {[["Envios",sum("sent")],["Com resposta",sum("replied")],["Vendas",sum("sales")],["Receita atribuída",brl.format(sum("revenue"))]].map(([label,value])=>
        <div key={label} className="min-w-0"><p className="text-xs text-slate-500">{label}</p><p className="break-words text-lg font-semibold tabular-nums text-slate-900">{value}</p></div>)}
    </div>}
    {rows.length ? <div className="max-h-[45dvh] overflow-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums [&_td]:px-3 [&_td]:py-2 [&_th]:p-3">
        <thead className="sticky top-0 bg-slate-50 text-xs text-slate-600"><tr><th className="text-left">Automação</th><th>Envios</th><th>Com resposta</th><th>Vendas</th><th>Receita</th></tr></thead>
        <tbody>{rows.map(row=><tr key={row.kind} className="border-t border-slate-100"><td className="text-left">{row.label}</td><td>{row.sent}</td><td>{row.replied}</td><td>{row.sales}</td><td>{brl.format(row.revenue)}</td></tr>)}</tbody>
      </table>
    </div>: <p className="rounded-xl border bg-white p-4 text-sm text-slate-600">{snapshot?"Nenhum envio encontrado para esse período e tipo.":error?"Dados indisponíveis.":"Carregando resultados…"}</p>}
    {snapshot && <p className="text-xs text-slate-500">Atualizado às {snapshot.at.toLocaleTimeString("pt-BR")} · Atualização a cada minuto</p>}
  </section>;
}
