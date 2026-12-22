"use client";
import { SectionGroup, SubSection } from "./section-tabs";
import { useEffect, useState } from "react";
type State={pageId:string;adAccountId:string;scopes:string[];forms:{form_id:string;name:string;enabled:boolean}[];deliveries:{id:string;leadgen_id:string;status:string;error_message:string|null;created_at:string}[]};
const button="rounded-lg border border-blue-200 px-3 py-2 text-sm text-blue-700 disabled:opacity-40";
export function MetaAdsLeadsPanel({companyId,admin=false,onCreate}:{companyId?:string;admin?:boolean;onCreate?:()=>void}) {
  const endpoint=`/api/dashboard/meta-ads-leads${companyId?`?companyId=${encodeURIComponent(companyId)}`:""}`;
  const [state,setState]=useState<State|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [forms,setForms]=useState<{id:string;name:string;status:string}[]>([]),[loaded,setLoaded]=useState(false),[result,setResult]=useState<unknown>(null);
  async function refresh(){const r=await fetch(endpoint,{cache:"no-store"});const data=await r.json();if(r.ok)setState(data);else setError(data.error);}
  useEffect(()=>{
    const controller=new AbortController();
    fetch(endpoint,{cache:"no-store",signal:controller.signal}).then(async r=>{
      const data=await r.json();if(!controller.signal.aborted){if(r.ok)setState(data);else setError(data.error);}
      // The Page's forms load by themselves: no "search" button.
      if(r.ok&&!controller.signal.aborted){setBusy(true);
        const f=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"forms"}),signal:controller.signal}).then(x=>x.json()).catch(()=>null);
        if(!controller.signal.aborted){setForms(Array.isArray(f?.forms)?f.forms:[]);setLoaded(true);setBusy(false);}}
    }).catch(()=>{if(!controller.signal.aborted)setError("Não foi possível carregar a conexão Meta.");});
    return ()=>controller.abort();
  },[endpoint]);
  async function run(action:string,extra:Record<string,unknown>={}) {
    setBusy(true);setError("");setResult(null);
    try{const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...extra})});
      const data=await r.json();if(!r.ok)throw new Error(data.error);if(action==="forms")setForms(data.forms);else setResult(data);await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Não foi possível consultar a Meta.");}finally{setBusy(false);}
  }
  const missing=[...(admin?["ads_mcp_management"]:[]),"ads_management","pages_manage_ads","leads_retrieval"].filter(s=>!state?.scopes.includes(s));
  return <section className="mb-5 rounded-2xl border border-blue-100 bg-white p-5" aria-label="Formulários Lead Ads">
    {onCreate&&<div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-100 bg-violet-50/60 p-4">
      <div><h3 className="text-sm font-semibold text-slate-900">Receber cadastros com formulário</h3><p className="mt-1 text-xs text-slate-600">O painel cria o formulário e a campanha, pausados. Os cadastros chegam direto no CRM. A campanha assistida indica se o formulário é o melhor caminho para o seu tipo de negócio.</p></div>
      <button type="button" className="rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700" onClick={onCreate}>Criar formulário e campanha</button>
    </div>}
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Formulários que já existem na sua Página do Facebook</h2><p className="mt-1 max-w-3xl text-sm text-slate-500">Estes são os formulários publicados na Meta: criados pelas suas campanhas aqui ou direto no Gerenciador de Anúncios. Não são modelos. Ative a importação para os cadastros de cada um entrarem no seu CRM; os formulários criados pela ConnectyHub já vêm ativados.</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs text-emerald-700">Consultas sem gasto com anúncios</span></div>
    <p className="my-3 text-xs text-slate-500">Conta: {state?.adAccountId||"não selecionada"} · Página: {state?.pageId||"não selecionada"}</p>
    {state&&missing.length>0&&<p className="my-3 rounded-lg bg-amber-50 p-3 text-sm">Autorizações pendentes na conexão: {missing.join(", ")}. <a className="text-blue-600 underline" href="/api/dashboard/integrations/meta/connect">Reconectar Meta</a></p>}
    {error&&<p role="alert" className="my-3 text-sm text-red-700">{error}</p>}
    <SectionGroup label="Partes de Ads MCP e Lead Ads">
    {admin&&<SubSection title="Ads MCP · conexão e relatórios (administração)" tabLabel="Ads MCP"><div className="mt-3 flex flex-wrap gap-2">
      <button className={button} disabled={busy} onClick={()=>run("mcp_connect")}>Testar MCP oficial</button>
      <button className={button} disabled={busy||!state?.adAccountId} onClick={()=>run("mcp_campaigns")}>Consultar campanhas</button>
      <button className={button} disabled={busy||!state?.adAccountId} onClick={()=>run("mcp_opportunities")}>Ver oportunidades</button>
    </div></SubSection>}
    <SubSection title="Lead Ads · formulários e recebimento" tabLabel="Lead Ads">
      {busy&&!forms.length&&<p role="status" className="my-3 text-sm text-slate-500">Lendo os formulários da sua Página na Meta…</p>}
      {!busy&&loaded&&!forms.length&&<p className="my-3 text-sm text-slate-500">Nenhum formulário publicado na Página ainda. Eles aparecem aqui quando uma campanha de formulário é criada.</p>}
      {forms.map(f=>{const enabled=state?.forms.find(s=>s.form_id===f.id)?.enabled===true;return <div key={f.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border p-3"><div className="mr-auto"><strong className="text-sm">{f.name}</strong><p className="text-xs text-slate-500">{f.id} · {enabled?"Importação ativa":"Importação pausada"}</p></div><button className={button} disabled={busy} onClick={()=>run("form_enable",{formId:f.id,enabled:!enabled})}>{enabled?"Pausar":"Ativar importação"}</button><button className={button} disabled={busy||!enabled} onClick={()=>run("form_import",{formId:f.id})}>Importar últimos 25</button></div>;})}
      <h3 className="mb-2 mt-5 text-sm font-semibold">Últimos recebimentos</h3>
      {!state?.deliveries.length&&<p className="text-sm text-slate-500">Nenhum lead recebido ainda.</p>}
      {state?.deliveries.map(d=><div key={d.id} className="border-t py-2 text-sm">Lead {d.leadgen_id} · {d.status==="imported"?"Importado no CRM":d.status==="failed"?"Falha — nova tentativa automática":d.status==="pending"?"Aguardando importação":"Ignorado"}{d.error_message&&<p className="text-xs text-red-600">{d.error_message}</p>}</div>)}
    </SubSection>
    </SectionGroup>
    {busy&&<p role="status" className="mt-3 text-sm">Consultando a Meta…</p>}
    {result!==null&&<div className="mt-3 rounded-lg bg-slate-50 p-3"><div className="text-sm font-semibold">Resultado da operação</div><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words text-xs">{JSON.stringify(result,null,2)}</pre></div>}
  </section>;
}
