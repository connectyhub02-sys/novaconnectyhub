"use client";
import {useState} from "react";
import {CalendarDays,Video,CheckCircle2,BellRing} from "lucide-react";
import type {AgendaResource,AgendaBooking} from "@/lib/automations/agenda";

export type CalendarConnection={resource_id:string;account:string;meet:boolean;invite_email:boolean};
export type GoogleAction=(body:Record<string,unknown>)=>Promise<boolean>;
const secondary="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

export function CalendarSettings({resources,connections,run,saving,whatsapp,recipient}:{
  resources:AgendaResource[];connections?:CalendarConnection[];run:GoogleAction;saving:boolean;whatsapp:boolean;recipient:boolean;
}){
  const services=resources.filter(r=>r.kind==="service" && r.capacity===1 && (r.enabled || r.google_connected));
  return <div className="space-y-5">
    <section className="flex gap-3 rounded-xl bg-blue-50 p-4 text-blue-950">
      <BellRing className="mt-0.5 size-5 shrink-0" />
      <div><h3 className="font-semibold">Lembretes pelo WhatsApp · 30 min antes</h3>
      <p className="mt-1 leading-relaxed">O cliente e os responsáveis com avisos operacionais ativos recebem o lembrete, mesmo após confirmar presença. Para reservas feitas com menos de 30 minutos de antecedência, o lembrete extra é dispensado.</p>
      {!whatsapp || !recipient ? <p className="mt-2 font-medium text-amber-900">Confira o WhatsApp e o responsável em Ajustes gerais. O envio precisa de um canal conectado, destinatários habilitados e contato válido.</p> : null}
      </div>
    </section>
    <div><h3 className="font-semibold text-base">Google Agenda e Meet</h3>
      <p className="mt-1 text-slate-600">Conecte o calendário de quem atende. Para reuniões online, ative o Meet e salve. Cada nova reserva terá um link próprio. Uma remarcação mantém o mesmo link.</p></div>
    {!services.length ? <p className="rounded-xl border border-slate-200 p-4 text-slate-600">Disponível para serviços individuais, com uma vaga por horário. As mesas e os atendimentos coletivos continuam na agenda da empresa.</p> :
    !connections ? <p>Apenas proprietários e administradores podem gerenciar contas Google.</p> :
    services.map(r=><CalendarService key={r.id+":"+String(r.google_connected)} resource={r} link={connections.find(c=>c.resource_id===r.id)} run={run} saving={saving}/>)}
  </div>;
}

function CalendarService({resource,link,run,saving}:{resource:AgendaResource;link?:CalendarConnection;run:GoogleAction;saving:boolean}){
  const [confirm,setConfirm]=useState(false);
  const [meet,setMeet]=useState(!!link?.meet);
  const [inviteEmail,setInviteEmail]=useState(!!link?.invite_email);
  const resourceId=resource.id;
  return <section className="space-y-4 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><CalendarDays className="size-5 shrink-0 text-blue-700"/>
        <div className="min-w-0 break-words"><strong>{resource.service_name}</strong><p className="text-slate-600">{resource.name}</p></div></div>
      {link?<span className="flex min-w-0 items-center gap-1 break-all text-xs text-emerald-800"><CheckCircle2 className="size-4 shrink-0"/>{link.account}</span>:
        <button className={primary} type="button" disabled={saving} onClick={()=>run({action:"connect",resourceId})}>Conectar Google Agenda</button>}
    </div>
    {link && <>
      <div className="space-y-3 border-y border-slate-100 py-4">
        <label className="flex items-start gap-3"><input type="checkbox" checked={meet} disabled={saving} className="mt-1 accent-blue-700" onChange={e=>setMeet(e.target.checked)}/>
          <span><strong>Reunião online pelo Google Meet</strong><span className="mt-1 block text-slate-600">Com o WhatsApp conectado e os avisos ativos, o link vai para o cliente e os responsáveis quando a sala estiver pronta e no lembrete. Desmarque para atendimentos presenciais.</span></span></label>
        <label className="flex items-start gap-3"><input type="checkbox" checked={inviteEmail} disabled={saving} className="mt-1 accent-blue-700" onChange={e=>setInviteEmail(e.target.checked)}/>
          <span>Enviar convite do Google também por e-mail quando o contato tiver endereço cadastrado e autorizado.</span></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={primary} type="button" disabled={saving||(meet===link.meet&&inviteEmail===link.invite_email)}
          onClick={()=>run({action:"configure",resourceId,meet,inviteEmail})}>Salvar preferências</button>
        <button className={secondary} type="button" disabled={saving} onClick={()=>run({action:"connect",resourceId})}>Reconectar</button>
        <button className={secondary} type="button" disabled={saving} onClick={()=>setConfirm(!confirm)}>Desconectar</button>
      </div>
      {confirm && <div className="rounded-lg bg-amber-50 p-3 text-amber-950"><p>Os eventos já criados ficarão no Google. A sincronização e o envio dos links anteriores param. Para revogar a permissão do Google, acesse sua conta Google.</p>
        <button className={secondary+" mt-2"} type="button" disabled={saving} onClick={()=>run({action:"disconnect",resourceId})}>Confirmar desconexão</button></div>}
    </>}
  </section>;
}

export function BookingSync({booking:b,run,saving,canManage}:{booking:AgendaBooking;run:GoogleAction;saving:boolean;canManage:boolean}){
  if(!b.google_sync_status) return null;
  const label:Record<string,string>={pending:"Sincronização pendente",synced:"Sincronizado",cancelled:"Evento cancelado",disconnected:"Conta desconectada",failed:"Falha ao sincronizar"};
  return <div className="my-2 flex flex-wrap items-center gap-2 text-xs">
    <span>Google Agenda · {label[b.google_sync_status]}</span>
    {b.status==="booked" && b.google_meet_url && /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(b.google_meet_url) &&
      <a className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 font-semibold text-white" target="_blank" rel="noopener noreferrer" href={b.google_meet_url}><Video className="size-4"/>Entrar no Meet</a>}
    {b.google_sync_status==="failed" && <div className="rounded-lg bg-amber-50 p-3 text-amber-950">
      <p>{b.google_problem==="authorization"?"Reconecte a conta Google.":b.google_problem==="api_disabled"?"A plataforma precisa ativar a API do Google Agenda.":b.google_problem==="permission"?"Confira a permissão do calendário e a API no projeto Google.":b.google_problem==="external_change"?"O evento foi alterado no Google. Confira o calendário.":"Confira o calendário e a disponibilidade do Meet."}</p>
      {canManage && <button type="button" disabled={saving} className={secondary+" mt-2"} onClick={()=>run({action:"retry",bookingId:b.id})}>Tentar sincronizar novamente</button>}
    </div>}
  </div>;
}
