"use client";
import {useEffect,useState} from 'react';
import {CampaignDialog} from './meta-campaign-dialog';
import {officialPrimary,officialSecondary} from './meta-whatsapp-types';
type QueueInfo={blocked:boolean;busy:boolean;name?:string;remaining?:number;paused?:boolean;available:number|null;nextReleaseAt?:string|null;reason?:string|null};
function useQueue(url:string){
 const [result,setResult]=useState<{data?:QueueInfo;error?:string}>({});
 useEffect(()=>{const controller=new AbortController();void fetch(url,{cache:'no-store',signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível conferir a fila.');return d;}).then(data=>setResult({data})).catch(e=>{if(!controller.signal.aborted)setResult({error:e.message});});return()=>controller.abort();},[url]);
 return result;
}
function QueueDetails({data}:{data:QueueInfo}){
 return <div className="space-y-3 text-sm text-slate-600">
  {data.busy&&<p><strong className="text-slate-900">{data.name}</strong> tem prioridade · {data.remaining} contatos pendentes.{data.paused?' Ela está pausada e mantém seu lugar até ser retomada ou cancelada.':''}</p>}
  <p>Capacidade disponível estimada: <strong>{data.available===null?'A confirmar':data.available}</strong>.</p>
  {data.reason&&<p>{data.reason}</p>}
  {data.nextReleaseAt&&<p>Próxima redução estimada do uso: {new Date(data.nextReleaseAt).toLocaleString('pt-BR')}. A liberação depende da Meta.</p>}
  <p>Uma campanha por vez nesta conta, compartilhada entre os números. As demais aguardam sua vez e capacidade.</p>
 </div>;
}
export function CampaignCreationGate({url,onChoose,onClose}:{url:string;onChoose:(mode:'ready'|'draft'|'later')=>void;onClose:()=>void}){
 const {data,error}=useQueue(url);
 useEffect(()=>{if(data&&!data.blocked)onChoose('ready');},[data,onChoose]);
 return <CampaignDialog size="sm" title={data?.blocked?'Envio imediato indisponível':'Conferindo a fila da conta'} onClose={onClose} footer={<div className="flex flex-wrap gap-2">
  <button className={officialSecondary} onClick={()=>onChoose('draft')}>Salvar rascunho</button>
  {data&&<button className={officialPrimary} onClick={()=>onChoose('later')}>Programar na fila</button>}
 </div>}>
  {!data&&!error&&<p role="status">Conferindo campanhas em andamento e capacidade…</p>}
  {error&&<p role="alert">{error} Você pode preparar um rascunho sem iniciar envios.</p>}
  {data&&<QueueDetails data={data}/>}
 </CampaignDialog>;
}
export function CampaignQueueReview({url}:{url:string}){
 const {data,error}=useQueue(url);
 return <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm">
  <p className="mb-2 font-semibold text-blue-900">Fila da conta comercial</p>
  {data?<QueueDetails data={data}/>:<p>{error||'Conferindo a posição e a capacidade…'}</p>}
  <p className="mt-2 text-xs">Início sujeito à fila e à capacidade da conta. Uma campanha programada nunca começa antes do horário escolhido. A conferência é repetida pelo servidor antes dos envios.</p>
 </div>;
}
