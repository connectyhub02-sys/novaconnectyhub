"use client";
import {useState} from "react";
import {CheckCircle2,ExternalLink} from "lucide-react";
import {GoogleCalendarIcon,GoogleMeetIcon} from "@/components/brand/google-workspace";
import {GoogleBrandIcon,WhatsAppBrandIcon} from "@/components/marketing/brand-icons";
import type {AgendaResource,AgendaBooking} from "@/lib/automations/agenda";

export type CalendarResource=Pick<AgendaResource,"id"|"name"|"service_name"|"kind"|"capacity"|"enabled"|"google_connected">;
export type CalendarConnection={resource_id:string;account:string;meet:boolean;invite_email:boolean};
export type GoogleAction=(body:Record<string,unknown>)=>Promise<boolean>;
const secondary="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

export function CalendarSettings({resources,connections,run,saving,whatsapp,recipient,active=true,connectionsOnly=false}:{
  active?:boolean;resources:CalendarResource[];connections?:CalendarConnection[];run:GoogleAction;saving:boolean;
} & ({connectionsOnly:true;whatsapp?:never;recipient?:never}|{connectionsOnly?:false;whatsapp:boolean;recipient:boolean})) {
  const services=resources.filter(r=>r.kind==="service" && r.capacity===1 && ((active && r.enabled) || r.google_connected));
  return <div className="space-y-5">
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <a href="https://calendar.google.com/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-1 font-semibold hover:text-blue-700 hover:underline"><GoogleCalendarIcon size={24}/>Google Agenda<ExternalLink className="size-3.5 text-slate-500" aria-hidden="true"/></a>
        <a href="https://meet.google.com/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 py-1 font-semibold hover:text-blue-700 hover:underline"><GoogleMeetIcon size={26}/>Google Meet<ExternalLink className="size-3.5 text-slate-500" aria-hidden="true"/></a>
      </div>
      {services.length>0 && <p className="leading-relaxed text-slate-600">Consultamos os horários ocupados no calendário principal e criamos, atualizamos ou excluímos o evento conforme a reserva. Com o Meet ativo, cada reserva recebe um link próprio, mantido ao remarcar. Os avisos pelo WhatsApp podem enviar o link ao cliente e aos responsáveis. <a className="font-medium text-blue-700 underline" href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a></p>}
    </section>
    {!services.length ? <p className="rounded-xl border border-slate-200 p-4 text-slate-600">Disponível para serviços individuais, com uma vaga por horário. As mesas e os atendimentos coletivos continuam na agenda da empresa.</p> :
    !connections ? <p>Apenas proprietários e administradores podem gerenciar contas Google.</p> :
    services.map(r=><CalendarService active={active} key={r.id+":"+String(r.google_connected)} resource={r} link={connections.find(c=>c.resource_id===r.id)} run={run} saving={saving}/>)}
    {!connectionsOnly && <section className="flex gap-3 border-t border-slate-200 pt-4">
      <WhatsAppBrandIcon size={25} className="shrink-0"/>
      <div><h3 className="font-semibold">WhatsApp · Lembrete 30 min antes</h3>
        <p className="mt-1 leading-relaxed text-slate-600">O cliente e os responsáveis com avisos ativos recebem o lembrete para reservas feitas com pelo menos 30 minutos de antecedência. Em reuniões pelo Meet, o link chega quando a sala fica pronta e se repete no lembrete.</p>
        {(!whatsapp || !recipient) && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">Confira a conexão do WhatsApp e quem recebe avisos em Ajustes gerais.</p>}
      </div>
    </section>}
  </div>;
}

function CalendarService({resource,link,run,saving,active}:{active:boolean;resource:CalendarResource;link?:CalendarConnection;run:GoogleAction;saving:boolean}){
  const [confirm,setConfirm]=useState(false);
  const [meet,setMeet]=useState(!!link?.meet);
  const [inviteEmail,setInviteEmail]=useState(!!link?.invite_email);
  const resourceId=resource.id;
  return <section className="space-y-4 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><GoogleCalendarIcon size={22} className="shrink-0"/>
        <div className="min-w-0 break-words"><strong>{resource.service_name}</strong><p className="text-slate-600">{resource.name}</p></div></div>
      {link?<span className="flex min-w-0 items-center gap-1 break-all text-xs text-emerald-800"><CheckCircle2 className="size-4 shrink-0"/>{link.account}</span>:
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white py-1.5 pl-2 pr-4 font-semibold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-50" type="button" disabled={saving||!active} onClick={()=>run({action:"connect",resourceId})}><GoogleBrandIcon size={30} className="shrink-0"/>Conectar Google Agenda</button>}
    </div>
    {link && <>
      <div className="space-y-3 border-y border-slate-100 py-4">
        <label className="flex items-start gap-3"><input type="checkbox" checked={meet} disabled={saving||!active} className="mt-1 accent-blue-700" onChange={e=>setMeet(e.target.checked)}/>
          <span><strong className="inline-flex items-center gap-2"><GoogleMeetIcon className="shrink-0"/>Reunião online pelo Google Meet</strong><span className="mt-1 block text-slate-600">Com o WhatsApp conectado e os avisos ativos, o link vai para o cliente e os responsáveis quando a sala estiver pronta e no lembrete. Desmarque para atendimentos presenciais.</span></span></label>
        <label className="flex items-start gap-3"><input type="checkbox" checked={inviteEmail} disabled={saving||!active} className="mt-1 accent-blue-700" onChange={e=>setInviteEmail(e.target.checked)}/>
          <span>Enviar convite do Google também por e-mail quando o contato tiver endereço cadastrado e autorizado.</span></label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={primary} type="button" disabled={saving||!active||(meet===link.meet&&inviteEmail===link.invite_email)}
          onClick={()=>run({action:"configure",resourceId,meet,inviteEmail})}>Salvar preferências</button>
        <button className={secondary} type="button" disabled={saving||!active} onClick={()=>run({action:"connect",resourceId})}><GoogleBrandIcon className="mr-1 inline-block" size={22}/>Reconectar</button>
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
    <span className="inline-flex items-center gap-1.5"><GoogleCalendarIcon size={17}/>Google Agenda · {label[b.google_sync_status]}</span>
    {b.status==="booked" && b.google_meet_url && /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(b.google_meet_url) &&
      <a className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold text-blue-800" target="_blank" rel="noopener noreferrer" href={b.google_meet_url}><GoogleMeetIcon/>Entrar no Meet</a>}
    {b.google_sync_status==="failed" && <div className="rounded-lg bg-amber-50 p-3 text-amber-950">
      <p>{b.google_problem==="authorization"?"Reconecte a conta Google.":b.google_problem==="api_disabled"?"A plataforma precisa ativar a API do Google Agenda.":b.google_problem==="permission"?"Confira a permissão do calendário e a API no projeto Google.":b.google_problem==="external_change"?"O evento foi alterado no Google. Confira o calendário.":"Confira o calendário e a disponibilidade do Meet."}</p>
      {canManage && <button type="button" disabled={saving} className={secondary+" mt-2"} onClick={()=>run({action:"retry",bookingId:b.id})}>Tentar sincronizar novamente</button>}
    </div>}
  </div>;
}
