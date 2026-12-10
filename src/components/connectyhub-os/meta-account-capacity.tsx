"use client";
import {AlertCircle,Gauge} from 'lucide-react';
import type {AccountCapacity} from '@/lib/meta/account-capacity-policy';
const count=(n:number|null)=>n===null?'Não informado':n.toLocaleString('pt-BR');
const quality:Record<string,string>={GREEN:'Elevada',YELLOW:'Média',RED:'Baixa',NA:'Não informada'};
export function MetaAccountCapacity({accounts,error,onDetails}:{accounts:AccountCapacity[];error?:string;onDetails?:(phone:string)=>void}){
 return <section aria-label="Limite e disponibilidade da conta comercial" className="space-y-3">
  {error&&<p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
  {accounts.map(a=><div key={a.id} className={`space-y-3 rounded-2xl border p-4 ${a.blocked?'border-amber-200 bg-amber-50/60':'border-blue-100 bg-blue-50/30'}`}>
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><Gauge size={18}/>{a.identified?'Limite da conta comercial':'Conta comercial não identificada · WABA'} · final {a.id.split(':')[1]?.slice(-6)}</h3><span className={`rounded-full px-3 py-1 text-xs font-medium ${a.blocked?'bg-amber-100 text-amber-900':'bg-white text-slate-600'}`}>{a.limitReached?'Limite atingido':a.blocked?'Conta com restrição':'Janela móvel de 24 horas'}</span></div>
   <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
    {[["Limite oficial da conta",a.unlimited&&a.limit===null?'Ilimitado':count(a.limit)],
      [a.limitReached?'Utilizado — limite atingido':'Utilizado estimado',a.limitReached&&a.limit!==null?`≥ ${count(a.limit)}`:count(a.observedRecipients)],
      ['Aguardando confirmação',count(a.pendingRecipients)],
      [a.blocked?'Disponível agora':'Disponível estimado',error?'Confirmar':!a.blocked&&a.unlimited&&a.limit===null?'Sem teto informado':count(a.availableEstimate)]].map(([label,value])=><div key={label} className="min-w-0 rounded-xl bg-white/80 px-3 py-2"><p className="text-xs text-slate-600">{label}</p><strong className="mt-1 block text-xl text-slate-900">{value}</strong></div>)}
   </div>
   {a.blocked&&<p className="flex items-start gap-2 text-sm font-medium text-amber-950"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{a.limitReached?'A Meta bloqueou novos contatos porque o limite da conta foi atingido. Qualidade elevada não libera capacidade adicional.':'A Meta informou uma restrição na conta comercial. Confira o motivo abaixo antes de tentar novos envios.'}</p>}
   {a.issues.map(i=><p key={`${i.entity}:${i.code}`} className="text-xs text-slate-700">{i.message} <span className="font-mono">Meta {i.code}</span></p>)}
   <p className="text-xs leading-relaxed text-slate-600">Compartilhado entre os números da mesma conta comercial. Conta destinatários únicos fora da janela de atendimento, nas últimas 24 horas; não zera à meia-noite. Repetir mensagens para o mesmo destinatário não equivale a um novo contato.</p>
   <p className="text-xs leading-relaxed text-slate-500">{a.limitReached?`A Meta confirmou o limite atingido. A ConnectyHub observou ${count(a.observedRecipients)} destinatários neste período. `:''}A estimativa desconta entregas observadas e destinatários aguardando confirmação. Envios feitos fora da ConnectyHub e recibos atrasados podem alterar o saldo real. Não é garantia de entrega.{!a.identified?' A conta comercial ainda não foi identificada pela Meta; saldo restante indisponível.':''}</p>
   <div className="flex flex-wrap gap-2">{a.numbers.map(n=><button type="button" key={n.id} onClick={()=>onDetails?.(n.id)} className="rounded-lg border bg-white px-2 py-1 text-left text-xs text-slate-700">{n.label} · Qualidade: {quality[n.quality]||'Não informada'}{n.state==='BLOCKED'?' · Envio restringido':''}</button>)}</div>
   {a.errors.map((e,i)=><p key={i} className="text-xs text-amber-900">{e}</p>)}
   <p className="text-[11px] text-slate-500">{a.observedAt?`Meta consultada em ${new Date(a.observedAt).toLocaleString('pt-BR')} · `:''}{a.usageAt?`Consumo atualizado em ${new Date(a.usageAt).toLocaleString('pt-BR')}. `:''}O diagnóstico da Meta é reutilizado por até 10 minutos. O consumo acompanha a atualização das campanhas.</p>
  </div>)}
 </section>;
}
