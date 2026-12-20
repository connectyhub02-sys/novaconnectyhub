"use client";
import {useState} from 'react';
import {CheckCheck,Download,Pause,Send,Activity} from 'lucide-react';
import {PanelTabs} from './panel-tabs';
import {type Campaign,officialPrimary,officialSecondary,officialStatus} from './meta-whatsapp-types';

export function CampaignResultSummary({campaign:c}:{campaign:Campaign}) {
  const summary=c.summary,counts=summary?.counts??c.counts,total=summary?.total??c.total;
  const delivered=(counts.delivered??0)+(counts.read??0),pending=(counts.pending??0)+(counts.processing??0);
  const failed=(counts.failed??0)+(counts.skipped??0)+(counts.cancelled??0);
  const percent=total?Math.round(delivered/total*100):0;
  return <section aria-label="Resumo dos resultados" className="my-3 space-y-3">
    <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
      <div className="flex items-center justify-between gap-2 text-blue-800"><span className="flex items-center gap-1.5 text-xs font-semibold"><CheckCheck size={16}/>Entrega confirmada</span><strong className="text-lg tabular-nums">{percent}%</strong></div>
      <p className="mt-1 text-xs text-blue-700"><strong>{delivered}</strong> de <strong>{total}</strong> contatos receberam</p>
      <div role="progressbar" aria-label="Contatos com entrega confirmada" aria-valuemin={0} aria-valuemax={total||1} aria-valuenow={delivered} className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100"><div className="h-full rounded-full bg-blue-600" style={{width:`${percent}%`}}/></div>
      {!!c.recoveries?.length&&<p className="mt-2 text-[11px] leading-relaxed text-blue-700">Inclui {summary?.recovered??0} entregues na recuperação. Cada contato conta uma vez.</p>}
    </div>
    <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
      {[["Lidas",counts.read??0],["Aguardando envio",pending],["Aceitas, sem entrega",counts.sent??0],["Não entregues",failed],["Sem confirmação",counts.uncertain??0],["Público",total]].map(([label,n])=><div key={label} className="min-w-0 rounded-lg bg-slate-50 p-2"><dt className="text-[11px] leading-relaxed text-slate-500">{label}</dt><dd className="mt-1 text-base font-bold tabular-nums text-slate-900">{n}</dd></div>)}
    </dl>
    <p className="text-[11px] leading-relaxed text-slate-500">Leituras fazem parte das entregas. Aceite da Meta ainda não confirma entrega.</p>
    {summary&&summary.recovery_reserved>0&&<p className="text-[11px] leading-relaxed text-slate-600">{summary.recovery_reserved} contatos já incluídos na recuperação única.{summary.recovery_exhausted>0?` ${summary.recovery_exhausted} falharam novamente e não serão recuperados outra vez.`:""}</p>}
    {summary&&summary.recovery_eligible===0&&failed>0&&<p className="text-[11px] leading-relaxed text-slate-500">Nenhuma falha elegível para nova recuperação neste momento.</p>}
  </section>;
}

export function CampaignRecoveryHistory({campaign,busy,onReview,onTrack,onAction,onExport}:{campaign:Campaign;busy:boolean;onReview:(id:string)=>void;onTrack:(id:string)=>void;onAction:(id:string,action:string)=>void;onExport:(id:string)=>void}) {
  const recoveries=campaign.recoveries??[];
  const running=recoveries.findIndex(c=>['draft','running','paused'].includes(c.status));
  const [chosen,setChosen]=useState<string|null>(null);
  if(!recoveries.length)return null;
  // One recovery at a time, chosen in a horizontal menu (no accordion). Opens on the one in progress, else the latest.
  const current=recoveries.find(c=>c.id===chosen)??recoveries[running>=0?running:recoveries.length-1];
  const i=recoveries.indexOf(current);
  const c=current;
  const delivered=(c.counts.delivered??0)+(c.counts.read??0),failed=(c.counts.failed??0)+(c.counts.skipped??0)+(c.counts.uncertain??0);
  const label=c.status==='draft'?'Aguardando confirmação':c.status==='running'&&c.queue_entered_at&&!c.queue_started_at?'Na fila':c.status==='paused'&&c.auto_resume?'Retomada automática':officialStatus[c.status]??c.status;
  return <section aria-label="Recuperações" className="mb-3 space-y-3 rounded-xl border border-blue-100 bg-blue-50/30 p-3">
    <p className="text-xs font-semibold text-blue-700">Recuperações ({recoveries.length}){running>=0?' · em andamento':''}</p>
    {recoveries.length>1&&<PanelTabs variant="sub" label="Recuperações da campanha" value={c.id} onChange={setChosen} items={recoveries.map((r,n)=>({id:r.id,label:`Recuperação ${n+1}`}))}/>}
    <p className="text-[11px] leading-relaxed text-slate-600">Uma recuperação por contato desta campanha. Abrir a revisão não inicia envios. Pausas continuam a mesma tentativa.</p>
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <p className="text-xs font-semibold text-slate-800">Recuperação {i+1}</p><p className="mt-1 text-[11px] text-blue-700">{label}</p>
      <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{c.total} contatos · {delivered} entregues · {c.counts.read??0} lidas · {failed} falhas / revisão</p>
      {c.pause_reason&&c.status==='paused'&&<p className="mt-2 text-xs text-amber-800">{c.pause_reason}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {['draft','paused'].includes(c.status)&&!c.auto_resume&&<button className={`${officialPrimary} !px-3 !text-xs`} disabled={busy} onClick={()=>onReview(c.id)}><Send size={14}/>{c.status==='paused'?'Revisar e retomar':'Revisar e enviar'}</button>}
        {c.status!=='draft'&&<button className={`${officialSecondary} !px-3 !text-xs`} onClick={()=>onTrack(c.id)}><Activity size={14}/>Acompanhar</button>}
        {(c.status==='running'||c.auto_resume)&&<button className={`${officialSecondary} !px-3 !text-xs`} disabled={busy} onClick={()=>onAction(c.id,'pause')}><Pause size={14}/>Pausar</button>}
        {['draft','paused','running'].includes(c.status)&&<button className={`${officialSecondary} !px-3 !text-xs`} disabled={busy} onClick={()=>onAction(c.id,'cancel')}>Cancelar pendentes</button>}
        <button className={`${officialSecondary} !px-3 !text-xs`} onClick={()=>onExport(c.id)}><Download size={14}/>CSV da recuperação</button>
      </div>
    </div>
  </section>;
}
