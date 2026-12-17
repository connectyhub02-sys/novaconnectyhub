"use client";
import {Activity,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,Clock3,KeyRound,RefreshCw,Settings2} from "lucide-react";
import ui from "./development.module.css";
import {useEffect,useState} from "react";
import Link from "next/link";
import {formatPreciseCredits} from "./credit-explainer";
type Row={id:string;status:string;model_id:string;reserved_credits:number;charged_credits:number;error_code:string;created_at:string;has_result:boolean;organizations:{name:string};ai_projects:{name:string};usage_events:{provider_cost:number;input_tokens:number;output_tokens:number}|null};
type Stats={calls:number;completed:number;failed:number;active:number;pending:number;keys:number;projects:number;at:string};
const number=(n:number)=>n.toLocaleString("pt-BR");
const time=(s:string)=>new Date(s).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
const status:Record<string,string>={completed:"Concluída",failed:"Falha",uncertain:"Pendente",processing:"Processando",reserved:"Reservada",preparing:"Preparando"};
export function AiOperations({embedded=false}:{embedded?:boolean}){
 const [page,setPage]=useState(1),[pending,setPending]=useState(false),[revision,reload]=useState(0);
 const [data,setData]=useState<{requests:Row[];total:number;size:number;summary:Stats|null}>();
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{
   const controller=new AbortController();
   fetch("/api/admin/ai-operations?page="+page+(pending?"&pending=1":""),{cache:"no-store",signal:controller.signal})
     .then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(controller.signal.aborted)return;
       if(!d.requests.length&&page>1){setPage(Math.max(1,Math.ceil(d.total/d.size)));return;}
       setData(d);
     }).catch(()=>{if(!controller.signal.aborted)setError("Não foi possível atualizar as solicitações.");});
   return ()=>controller.abort();
 },[page,pending,revision]);
 function refresh(target=page,filter=pending){
   setError("");setData(undefined);setPending(filter);setPage(target);reload(v=>v+1);
 }
 async function release(id:string,reason:string){
   setBusy(true);setNotice("");
   try{
     const r=await fetch("/api/admin/ai-operations",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({requestId:id,reason})});
     const d=await r.json();if(!r.ok)throw Error(d.error);
     setNotice("Reserva liberada sem cobrança. Conferência registrada.");refresh();
   }catch(e){setNotice(e instanceof Error?e.message:"Falha ao conciliar.");}finally{setBusy(false);}
 }
 const s=data?.summary;
 const share=s&&s.calls?100*s.completed/s.calls:0;
 const pages=data?Math.max(1,Math.ceil(data.total/data.size)):1;
 return <div className={ui.page}>
   {!embedded&&<h1 className="text-2xl font-semibold">Operação da API de IA</h1>}
   {s&&<>
    <div className={ui.metrics}>
     <div className={ui.tile}><label><Activity size={16}/>Solicitações · 24h</label><strong>{number(s.calls)}</strong><small>{number(s.failed)} com falha</small></div>
     <div className={ui.tile}><label><Clock3 size={16}/>Em andamento</label><strong>{number(s.active)}</strong><small>Preparação, reserva ou execução</small></div>
     <div className={ui.tile}><label><CheckCircle2 size={16}/>Concluídas · 24h</label><strong>{number(s.completed)}</strong>
      <div className="mt-2 flex items-center gap-2"><div className={ui.rail+" flex-1"}><i style={{background:"#0a9e85",width:Math.min(share,100)+"%"}}/></div><small>{s.calls?share.toLocaleString("pt-BR",{maximumFractionDigits:2})+"%":"Sem tráfego"}</small></div></div>
     <div className={ui.tile}><label><KeyRound size={16}/>Chaves ativas</label><strong>{number(s.keys)}</strong><small>{number(s.projects)} projetos ativos</small></div>
    </div>
   </>}
   <section className={ui.tray}>
     <div className={ui.toolbar}>
      <div><h2>Histórico de solicitações</h2><p className={ui.subtext}>{s?"Atualizado em "+time(s.at)+" · Brasília":data?"Indicadores indisponíveis":"Horário de Brasília"}</p></div>
      <div className={ui.links}>
       <Link href="/admin/financeiro" className={ui.action}><Settings2 size={15}/>Fornecedores e tarifas</Link>
       <button type="button" className={ui.action} disabled={busy} onClick={()=>refresh()}><RefreshCw size={15}/>Atualizar</button>
      </div>
     </div>
     <div className={ui.switch}>
       <button type="button" disabled={busy} aria-pressed={!pending} onClick={()=>refresh(1,false)}>Últimas chamadas</button>
       <button type="button" disabled={busy} aria-pressed={pending} onClick={()=>refresh(1,true)}>Pendências {s&&<span className={s.pending?ui.alert:ui.neutral}>{number(s.pending)}</span>}</button>
     </div>
     {notice&&<p role="status">{notice}</p>}
     {error?<p role="alert">{error}</p>:!data?<p role="status">Carregando solicitações…</p>:!data.requests.length?<p>{pending?"Nenhuma pendência.":"Nenhuma chamada registrada."}</p>:<>
     <div>{data.requests.map(r=><details className={ui.record} key={r.id}>
       <summary>
        <span title={r.ai_projects?.name}><b>{r.organizations?.name||r.ai_projects?.name||"Projeto"}</b></span>
        <span title={r.model_id}>{r.model_id??"Preparação"}</span>
        <span>{formatPreciseCredits(Number(r.charged_credits))} créditos</span>
        <small>{time(r.created_at)}</small>
        <span className={r.status==="completed"?ui.good:r.status==="failed"?ui.bad:r.status==="uncertain"?ui.alert:ui.neutral}>{status[r.status]??r.status}</span>
        <ChevronDown size={15}/>
       </summary>
       <div className="space-y-2">
        <strong>{r.ai_projects?.name}</strong>
        <p>{r.model_id} · {new Date(r.created_at).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})} · {r.status}</p>
        <p>Débito de {formatPreciseCredits(Number(r.charged_credits))} créditos · Reserva de {formatPreciseCredits(Number(r.reserved_credits))} créditos</p>
        <p>Custo estimado do fornecedor · {r.usage_events?.provider_cost!=null?"R$ "+Number(r.usage_events.provider_cost).toFixed(8):"aguardando apuração"} {r.error_code}</p>
        <code className="break-all text-xs">{r.id}</code>
        {r.status==="uncertain"&&!r.has_result&&<div><div className="min-h-11 py-2 text-sm font-semibold text-blue-800">Conferir e liberar reserva</div><p className="text-sm leading-6">Use após verificar a ocorrência. Esta ação encerra a chamada sem débito ao cliente. Eventual custo sem confirmação fica com a ConnectyHub. A execução não será repetida.</p><form className="mt-3 flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();void release(r.id,String(new FormData(e.currentTarget).get("reason")));}}><input required name="reason" minLength={15} maxLength={2000} aria-label="Motivo da conciliação" placeholder="Descreva o que foi verificado" className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3"/><button disabled={busy} className="min-h-11 rounded-xl bg-blue-700 px-4 text-white hover:bg-blue-800 disabled:opacity-50">Liberar sem cobrança</button></form></div>}
       </div>
     </details>)}</div>
     <div className={ui.pager}><span>{number((page-1)*data.size+1)}–{number((page-1)*data.size+data.requests.length)} de {number(data.total)} solicitações</span>
       <div className={ui.links}>
        <button className={ui.action} type="button" disabled={busy||page===1} onClick={()=>refresh(page-1)}><ChevronLeft size={14}/>Anterior</button>
        {number(page)} / {number(pages)}
        <button className={ui.action} type="button" disabled={busy||page>=pages} onClick={()=>refresh(page+1)}>Próxima<ChevronRight size={14}/></button>
       </div>
     </div>
     </>}
   </section>
 </div>;
}
