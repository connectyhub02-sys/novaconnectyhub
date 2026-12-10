"use client";
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Clock3, X} from 'lucide-react';
import {Popover} from 'radix-ui';
import type {AccountCapacity} from '@/lib/meta/account-capacity-policy';
const count = (n:number|null) => n === null ? 'Não informado' : n.toLocaleString('pt-BR');
const quality:Record<string,string> = {GREEN:'Elevada',YELLOW:'Média',RED:'Baixa'};

function LimitPopover({label,summary,warning,children}:{label:string;summary:string;warning?:boolean;children:ReactNode}) {
 const [open,setOpen]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const cancelClose=()=>{if(timer.current)clearTimeout(timer.current);};
 const leave=()=>{cancelClose();timer.current=setTimeout(()=>setOpen(false),180);};
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
 return <Popover.Root open={open} onOpenChange={setOpen}>
  <Popover.Trigger asChild><button type="button" aria-label={label}
   onPointerEnter={e=>{if(e.pointerType==='mouse'){cancelClose();setOpen(true);}}}
   onPointerLeave={e=>{if(e.pointerType==='mouse')leave();}}
   onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))setOpen(true);}}
   className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${warning?'border-amber-200 bg-amber-50/50 text-amber-800':'border-slate-200 bg-white text-slate-600'}`}>
   <Clock3 size={15} aria-hidden="true"/><span>{summary}</span>
  </button></Popover.Trigger>
  <Popover.Portal><Popover.Content aria-label={label} side="bottom" align="end" sideOffset={8} collisionPadding={12}
   onOpenAutoFocus={e=>e.preventDefault()} onCloseAutoFocus={e=>e.preventDefault()}
   onPointerEnter={cancelClose} onPointerLeave={e=>{if(e.pointerType==='mouse')leave();}}
   style={{maxHeight:"min(480px, var(--radix-popover-content-available-height))"}}
   className="z-50 w-[360px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl">
   <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Limite da conta comercial</h3><Popover.Close aria-label="Fechar detalhes do limite" className="rounded-md p-1 text-slate-500 hover:bg-slate-100"><X size={15}/></Popover.Close></div>
   {children}
  </Popover.Content></Popover.Portal>
 </Popover.Root>;
}
function ReleaseCountdown({at}:{at:string}) {
 const [now,setNow]=useState(()=>Date.now());
 // Only mounted while open; the clock never requests the server.
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
 const target=Date.parse(at);if(!Number.isFinite(target))return null;
 const seconds=now===null?null:Math.max(0,Math.ceil((target-now)/1000));
 const remaining=seconds===null?'Calculando…':seconds===0?'Horário alcançado · aguarde atualização':`${Math.floor(seconds/3600)}h ${String(Math.floor(seconds/60)%60).padStart(2,'0')}min ${String(seconds%60).padStart(2,'0')}s`;
 return <div className="rounded-xl bg-blue-50 p-3 text-xs"><p className="font-medium text-blue-900">Próxima redução estimada do uso</p><p className="mt-1 font-semibold tabular-nums text-blue-950">{remaining}</p><p className="mt-1 text-blue-800">{new Date(at).toLocaleString('pt-BR')} · horário local</p><p className="mt-2 text-blue-800">Baseada nas entregas registradas. Não é um reset total nem garantia de liberação pela Meta.</p></div>;
}
export function MetaAccountCapacity({accounts,error,onDetails}:{accounts:AccountCapacity[];error?:string;onDetails?:(phone:string)=>void}) {
 if(!accounts.length&&!error)return null;
 return <div aria-label="Limite e disponibilidade da conta comercial" className="flex flex-wrap items-center gap-2">
  {!accounts.length&&error&&<LimitPopover label="Limite da conta indisponível" summary="Limite indisponível" warning><p className="text-xs text-slate-600">{error}</p></LimitPopover>}
  {accounts.map(a=>{
   const available=error?'?':a.availableEstimate===null?'—':count(a.availableEstimate);
   const summary=!a.blocked&&a.unlimited&&a.limit===null?'Sem teto':`${!a.blocked&&a.availableEstimate!==null&&!error?'≈ ':''}${available} / ${a.unlimited&&a.limit===null?'∞':a.limit===null?'—':count(a.limit)}`;
   return <LimitPopover key={a.id} label={`Disponibilidade da conta final ${a.id.split(':')[1]?.slice(-6)}: ${summary}. Ver detalhes do limite`} summary={summary} warning={a.blocked||!!error}>
    <div className="space-y-3 text-xs">
     <p className="text-slate-500">Conta final {a.id.split(':')[1]?.slice(-6)} · compartilhado entre os números</p>
     <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3">
      {[["Limite oficial",a.unlimited&&a.limit===null?'Ilimitado':count(a.limit)],
       [a.blocked?'Disponível agora':'Disponível estimado',error?'Confirmar':!a.blocked&&a.unlimited&&a.limit===null?'Sem teto':count(a.availableEstimate)],
       [a.limitReached?'Utilizado · limite atingido':'Utilizado estimado',a.limitReached&&a.limit!==null?`≥ ${count(a.limit)}`:count(a.observedRecipients)],
       ['Aguardando confirmação',count(a.pendingRecipients)]].map(([label,value])=><div key={label}><p className="text-slate-500">{label}</p><strong className="text-base">{value}</strong></div>)}
     </div>
     {a.blocked&&<p className="font-medium text-amber-800">{a.limitReached?'Limite atingido. A qualidade elevada do número não aumenta a capacidade da conta.':'A Meta informou uma restrição nesta conta.'}</p>}
     <p className="leading-relaxed text-slate-600"><strong>São 24 horas móveis, não um limite por dia.</strong> Não zera à meia-noite. As entregas saem da contagem gradualmente ao completar 24 horas. Conta destinatários únicos fora da janela de atendimento.</p>
     {a.identified&&!error&&a.nextObservedReleaseAt?<ReleaseCountdown at={a.nextObservedReleaseAt}/>:<p className="text-slate-500">Horário de liberação indisponível. A Meta não fornece um horário garantido.</p>}
     {error&&<p className="text-amber-800">{error}</p>}
     <details className="border-t pt-2"><summary className="cursor-pointer font-medium text-blue-700">Motivos e informações da conta</summary><div className="mt-3 space-y-2">
      {a.issues.map(i=><p key={`${i.entity}:${i.code}`}>{i.message} <span className="text-slate-500">Meta {i.code}</span></p>)}
      <p className="text-slate-500">Saldo estimado a partir das entregas e pendências observadas. Envios externos e recibos atrasados podem alterar o saldo real.{!a.identified?' Conta comercial ainda não identificada; saldo restante indisponível.':''}</p>
      {a.numbers.map(n=><button type="button" key={n.id} onClick={()=>onDetails?.(n.id)} className="block text-left text-blue-700 underline underline-offset-2">{n.label} · Qualidade: {quality[n.quality]||'Não informada'}</button>)}
      {a.errors.map((e,i)=><p key={i} className="text-amber-800">{e}</p>)}
      <p className="text-[11px] text-slate-500">{a.observedAt?`Meta: ${new Date(a.observedAt).toLocaleString('pt-BR')}. `:''}{a.usageAt?`Consumo: ${new Date(a.usageAt).toLocaleString('pt-BR')}.`:''}</p>
     </div></details>
    </div>
   </LimitPopover>;
  })}
 </div>;
}
