"use client"
import {useState} from "react";
import {policyFor,policySchema,type VoicePolicy} from "@/lib/voice-pilot/policy";
import type {PanelVoiceState} from "@/lib/voice-pilot/line-control";
export type VoiceDetails={
 voices?:{id:string;name:string}[]|null;
 events?:{id:string;kind:string;created_at:string;result:string;seconds:number|null;reserved:number}[]|null;
 queue?:{id:string;name:string;starts_at:string}[]|null;
}
const time=(iso:string)=>new Date(iso).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo",dateStyle:"short",timeStyle:"short"});
const field="max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm";
const row="flex items-center justify-between gap-2 py-2";
export function VoiceOptions({state,details,busy,onSave}:{state:PanelVoiceState;details:VoiceDetails;busy:boolean;onSave:(p:VoicePolicy)=>Promise<boolean>}){
 const [draft,edit]=useState<{policy:VoicePolicy;revision:string}|null>(null);
 const [saved,notify]=useState(false);
 const [tab,choose]=useState(0);
 const p=draft?.policy??policyFor(state.policy);
 const change=(patch:Partial<VoicePolicy>)=>{notify(false);edit({policy:{...p,...patch},revision:draft?.revision??state.changed_at})};
 const stale=!!draft&&draft.revision!==state.changed_at;
 const valid=policySchema.safeParse(p).success;
 return <div className="min-w-0 space-y-2 text-sm">
 <div className="flex flex-wrap gap-1">{["Ligações","Tempo e consumo","SDR e histórico"].map((text,i)=><button key={text} type="button" className="rounded-lg border px-2.5 py-2 text-xs aria-pressed:border-blue-400 aria-pressed:bg-blue-50 aria-pressed:text-blue-800" aria-pressed={i===tab} onClick={()=>choose(i)}>{text}</button>)}</div>
 {tab===0&&<>
 {([["scheduled","Realizar ligações agendadas"],["sdr","Prospecção comercial (SDR)"],["always","Receber 24 horas"]] as const).map(([key,title])=><label key={key} className={row}>{title}<input className="size-5 accent-blue-700" type="checkbox" role="switch" checked={p[key]} onChange={e=>change({[key]:e.target.checked})}/></label>)}
 {!p.always&&<div className="flex flex-wrap gap-2">{(["start","end"] as const).map(k=><label key={k}>{k==="start"?"Das ":"Às "}<input className={field} type="time" value={p[k]} onChange={e=>change({[k]:e.target.value})}/></label>)} Brasília</div>}
 <label className={row}>Voz personalizada<select className={field+" min-w-0 flex-1"} value={p.voice??""} onChange={e=>change({voice:e.target.value||null})}><option value="">Eliane · v4 Turbo</option>{details.voices?.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
 <div className={row}>Chamada de vídeo <span className="text-xs text-amber-800">Em desenvolvimento</span></div>
 <p className="text-xs text-slate-600">Para uma ligação comercial, ative saída, agendadas e SDR. Para um retorno, ative saída, agendadas e retornos. O horário de recepção só vale para chamadas de entrada.</p></>}
 {tab===1&&<>
 {([["incoming","Recebida (min)",120],["commercial","Comercial (min)",120],["callback","Retorno (min)",120],["warn","Avisar antes do fim (s)",300],["daily","Minutos por dia · 0 pausa a voz",1440]] as const).map(([key,title,max])=><label key={key} className={row}>{title}<input type="number" className={field+" w-24"} min={key==="daily"?0:key==="warn"?5:1} max={max} value={Number.isFinite(p[key])?p[key]:""} onChange={e=>change({[key]:e.target.valueAsNumber})}/></label>)}
 <p>Vale o menor limite entre a duração configurada, o tempo restante da reserva, o saldo diário e o teto do teste ({state.max_seconds} s). Sem débito na carteira dos clientes.</p></>}
 {tab===2&&<>
 <p>Para testar, peça uma ligação comercial pelo WhatsApp do contato autorizado e escolha um horário. O convite em campanha usa modelo aprovado e contatos autorizados.</p>
 <div className="flex flex-wrap gap-3 font-semibold text-blue-700"><a href="/admin/meta?tab=campaigns">Campanhas e listas</a><a href="/admin/operacao/agenda">Agenda</a></div>
 <strong className="block">Próximas ligações · Brasília</strong>
 {details.queue?.length?details.queue.map(b=><div key={b.id}>{time(b.starts_at)} · {b.name}</div>):<p>{details.queue?"Nenhuma reserva de voz para o teste.":"Agenda indisponível."}</p>}
 <strong className="block">Atividade da linha</strong>
 <div className="max-h-48 divide-y overflow-y-auto">{details.events?.length?details.events.map(e=><div className="py-1" key={e.id}>{time(e.created_at)} · {e.kind==="incoming"?"Entrada":e.kind==="callback"?"Retorno":"SDR"} · {e.result} {e.seconds!=null?e.seconds+" s":""}</div>):"Sem atividade registrada."}</div></>}
 {draft&&<div className="flex flex-wrap items-center gap-2">
 <button type="button" disabled={busy||!!state.session_id||stale||!valid} className="rounded-lg bg-blue-700 px-3 py-2 text-white disabled:opacity-50" onClick={async()=>{if(await onSave(p)){edit(null);notify(true)}}}>Salvar opções de voz</button>
 <button type="button" onClick={()=>edit(null)}>Descartar</button>
 {stale?"A linha mudou. Descarte e confira.":!valid?"Confira os horários e os limites.":state.session_id?"Aguarde o término da ligação.":""}</div>}
 {saved&&<p role="status">Opções salvas para a próxima ligação.</p>}
 </div>
}
