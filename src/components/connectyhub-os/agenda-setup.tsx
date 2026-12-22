"use client";

import { useRef, useState } from "react";
import { CalendarSettings, type CalendarConnection, type GoogleAction } from "./agenda-google";
import { Power, CalendarDays, Settings2, Store, X } from "lucide-react";
import type { AgendaResource } from "@/lib/automations/agenda";
import type { AgendaTeam } from "@/lib/automations/agenda-team";
import { agendaTimezoneLabel, agendaTimezones } from "@/lib/automations/calendar-view";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { AgendaHoursEditor, hoursError, periodLabel, week } from "./agenda-hours-editor";
import { WhatsAppBrandIcon } from "@/components/marketing/brand-icons";
import { GoogleCalendarIcon } from "@/components/brand/google-workspace";
import { PanelTabs } from "./panel-tabs";

export type AgendaSettings = {
  enabled: boolean; timezone: string; default_resource_id?: string | null;
  store_booking_channel?: 'direct' | 'whatsapp' | 'both'; store_table_button?: boolean;
  booking_agent_id?: string | null; whatsapp_enabled?: boolean;
};
type Props = {
  google?: CalendarConnection[]; googleAction: GoogleAction; googleResult?: string;
  settings: AgendaSettings; resources: AgendaResource[]; team: AgendaTeam;
  saving: boolean; error: string; onClose: () => void;
  action: (payload: Record<string,unknown>) => Promise<unknown>;
};
type Draft = Omit<AgendaResource,"id"|"duration_minutes"|"capacity"|"return_days"> & {
  id?: string; duration_minutes: string; capacity: string; return_days: string;
};
type View = "list" | "general" | "google" | "store" | "edit";
const field="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-blue-500";
const button="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const heading="text-lg font-semibold tracking-tight text-slate-900";
function draftFor(team:AgendaTeam, resource?:AgendaResource):Draft {
  const table=team.profile.owner==="Mesa";
  if(resource) return {...resource,duration_minutes:String(resource.duration_minutes),capacity:String(resource.capacity),return_days:String(resource.return_days??"")};
  return {
    name:"", service_name:team.profile.service, kind:table?"table":"service",
    duration_minutes:String(team.profile.duration), capacity:table?"4":"1", return_days:"",
    enabled:true, blocked_dates:[], location_address:"",location_url:"",shared_space:"",
    weekly_hours:table?[{days:[2,3,4,5,6,7],start:"18:00",end:"23:00"}]:[{days:[1,2,3,4,5],start:"09:00",end:"18:00"}],
  };
}

function StoreBookingSettings({settings, resources, team, saving, action, onSaved, guided=false}:
  Pick<Props, "settings" | "resources" | "team" | "saving" | "action"> & {onSaved:()=>void; guided?:boolean}) {
  const original = settings.store_booking_channel ?? "direct";

  const [tableButton,setTableButton] = useState(!!settings.store_table_button);
  const hasTable = resources.some(r => r.kind === "table" && r.enabled && r.weekly_hours.length > 0);
  const ready = settings.whatsapp_enabled !== false && team.options.some(a =>
    a.connected && a.enabled && (!settings.booking_agent_id || a.id === settings.booking_agent_id));
  const [channel,setChannel] = useState(original);
  const needsWhatsapp = channel !== "direct" || tableButton;
  const changed = channel !== original || tableButton !== !!settings.store_table_button;
  const showTables = tableButton || team.profile.owner === "Mesa" || resources.some(r=>r.kind === "table");
  const invalid=changed && ((needsWhatsapp && !ready) || (tableButton && !hasTable));
  return <form id="agenda-store-options" className="space-y-5" onSubmit={async e=>{
    e.preventDefault();
    if(saving || invalid)return;
    if(!changed || await action({action:"set_store_booking",channel,tableButton}))onSaved();
  }}>
    <fieldset disabled={saving} className="space-y-3">
      <legend className="text-base font-semibold">Como agendar pela loja?</legend>
      <p className="text-slate-600">Vale apenas para itens do catálogo configurados para agendamento. Compras e pedidos de entrega continuam como estão.</p>
      <div className="grid gap-3">
        {(["direct","whatsapp","both"] as const).map(value=><label key={value} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${channel===value?"border-blue-600 bg-blue-50":"border-slate-200"}`}>
          <input className="mt-1 accent-blue-700" name="booking-channel" type="radio" value={value} checked={channel===value} onChange={()=>setChannel(value)}/>
          <span><strong className="flex items-center gap-1.5">{value!=="whatsapp" && <Store className="size-4 text-orange-600" aria-hidden="true"/>}{value!=="direct" && <WhatsAppBrandIcon size={20}/>}{value==="whatsapp"?"Somente WhatsApp":value==="direct"?"Somente no site":"Ambos"}</strong>
            <span className="mt-1 block text-sm text-slate-600">{value==="both"?"O cliente escolhe entre o formulário do site e a conversa no WhatsApp.":value==="whatsapp"
              ?"O cliente envia uma mensagem com o nome e o link do item e combina o horário na conversa."
              :"O cliente escolhe o dia e o horário no formulário da loja."}</span></span>
        </label>)}
      </div>
    </fieldset>
    {showTables && <div className="rounded-xl border border-slate-200 p-4">
      <label className="flex items-start gap-3 font-semibold">
        <input type="checkbox" className="mt-1 accent-blue-700" checked={tableButton} disabled={saving || (!hasTable && !tableButton)} onChange={e=>setTableButton(e.target.checked)}/>
        <span><WhatsAppBrandIcon className="mr-1 inline-block" size={18}/>Mostrar “Reservar mesa pelo WhatsApp” na loja</span>
      </label>
      <p className="ml-6 mt-1 text-slate-600">{hasTable?"O botão fica acima do cardápio. A reserva é separada do carrinho e do delivery.":"Cadastre uma mesa ativa com horários em Atendimentos para liberar esta opção."}</p>
    </div>}
    {needsWhatsapp && !ready && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">Confira o responsável em Ajustes gerais e conecte o WhatsApp. Sem um canal disponível, o botão de agendamento pelo WhatsApp fica indisponível.</p>}
    {!guided && <button type="submit" className={primary} disabled={saving || !changed || invalid}>Salvar opções da loja</button>}
    {guided && invalid && <p role="alert" className="text-rose-700">Escolha uma opção disponível ou desfaça a alteração para continuar.</p>}
    {guided && changed && <button type="button" className={button+" ml-1"} disabled={saving} onClick={()=>{setChannel(original);setTableButton(!!settings.store_table_button);}}>Desfazer</button>}
  </form>;
}

export function DeactivateAgenda({ action, saving, error }: Pick<Props,"action"|"saving"|"error">) {
  const [open, setOpen] = useState(false);
  const [attempted, setAttempted] = useState(false);
  function close() {
    if (!saving) setOpen(false);
  }
  return <>
    <button type="button" disabled={saving} aria-haspopup="dialog"
      className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
      onClick={() => { setAttempted(false); setOpen(true); }}>
      <Power aria-hidden="true" className="size-4" />Desativar agenda
    </button>
    {open && <DialogFrame aria-label="Desativar agenda" onClose={close}
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/40 p-4">
      <div className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl bg-white p-5 text-left text-sm leading-6 text-slate-700 shadow-xl sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Desativar a agenda desta empresa?</h2>
        <p>O painel, a loja e o WhatsApp deixarão de aceitar novas reservas. Os lembretes da agenda pelo WhatsApp também vão parar.</p>
        <p>Os compromissos já marcados continuam valendo. Seus horários e configurações ficam salvos para quando você reativar a agenda.</p>
        {attempted && error && <p role="alert" className="text-rose-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={button} disabled={saving} onClick={close}>Cancelar</button>
          <button type="button" disabled={saving}
            className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            onClick={async () => {
              setAttempted(true);
              if (await action({action:"set_enabled", enabled:false})) setOpen(false);
            }}>{saving ? "Desativando…" : "Confirmar desativação"}</button>
        </div>
      </div>
    </DialogFrame>}
  </>;
}

export function AgendaSetup({settings,resources,team,error,saving,onClose,action,google,googleAction,googleResult}:Props) {
  const first=!resources.length;
  const [view,setView]=useState<View>(first?"edit":googleResult?"google":"list");
  const [step,setStep]=useState(0);
  const [draft,setDraft]=useState(()=>draftFor(team));
  const [zone,setZone]=useState(settings.timezone);
  const [warning,setWarning]=useState("");
  const [notice,setNotice]=useState("");
  const [date,setDate]=useState("");
  const [extras,setExtras]=useState(false);
  const [showHolidays,setShowHolidays]=useState(false);
  const [savedId,setSavedId]=useState("");
  const guided=view==="edit";
  const duration=Number(draft.duration_minutes);
  const finish=new Date(Date.UTC(2026,0,1,13,Math.max(0,Math.min(duration||0,720)))).toISOString().slice(11,16);
  const titles=["Atendimento","Duração","Dias e horários","Confirmação","Loja","Google e avisos"];
  const originalChoice=settings.whatsapp_enabled===false?"manual":settings.booking_agent_id??"auto";
  const [choice,setChoice]=useState(first && originalChoice==="auto" && team.suggestedId ? team.suggestedId : originalChoice);
  const agent=team.options.find(a=>a.id===choice);
  const body=useRef<HTMLDivElement>(null);
  const profile=team.profile, table=draft.kind==="table";
  const owner=table?"Mesa":profile.owner==="Mesa"?"Profissional":profile.owner;
  const matches=resources.filter(r=>r.id!==draft.id && r.kind===draft.kind && r.name.trim().toLowerCase()===draft.name.trim().toLowerCase());
  const update=(patch:Partial<Draft>)=>{setDraft(d=>({...d,...patch}));setWarning("");};
  function go(v:View,n=0) {
    setView(v);setStep(n);setWarning("");setNotice("");
    if(body.current) body.current.scrollTop=0;
  }
  function edit(r?:AgendaResource) {
    setDraft(draftFor(team,r));setDate("");setExtras(false);setShowHolidays(false);go("edit");
  }
  async function next() {
    if(step===0) {
      if(!draft.service_name.trim()||!draft.name.trim())return setWarning("Preencha o nome do serviço e identifique quem ou o que será reservado.");
      if(draft.return_days && (!Number.isInteger(Number(draft.return_days))||Number(draft.return_days)<1||Number(draft.return_days)>730))
        return setWarning("Use de 1 a 730 dias para o retorno ou deixe em branco.");
      if(draft.location_url && !/^https?:\/\//i.test(draft.location_url))return setWarning("Informe o link com https:// ou deixe em branco.");
      if(matches.some(r=>r.service_name.toLowerCase()===draft.service_name.trim().toLowerCase()))return setWarning("Esse serviço já existe para o mesmo nome. Edite o cadastro existente para incluir turnos.");
      return go("edit",1);
    }
    if(step===1) {
      const capacity=Number(draft.capacity);
      if(!Number.isInteger(duration)||duration<5||duration>720)return setWarning("Informe de 5 a 720 minutos inteiros.");
      if(!Number.isInteger(capacity)||capacity<1||capacity>100)return setWarning("A capacidade deve ser de 1 a 100.");
      return go("edit",2);
    }
    if(step===2) {
      if(!draft.weekly_hours.length)return setWarning("Inclua pelo menos um turno.");
      for(const [index,h] of draft.weekly_hours.entries()){
        const issue=hoursError(h,duration);
        if(issue)return setWarning("Horários "+(index+1)+" · "+issue);
      }
      if(date)return setWarning("Adicione a data selecionada ou limpe o campo antes de continuar.");
      return go("edit",3);
    }
    const saved=await action({action:draft.id?"update_resource":"create_resource",resourceId:draft.id,resource:{...draft,shared_space:table?null:draft.shared_space},
      ...(first && choice!==originalChoice ? {initialChoice:choice} : {})});
    if(saved){
      const row=(saved as {resources?:AgendaResource[]}).resources?.find(r=>r.id===draft.id || (r.kind===draft.kind && r.name===draft.name.trim() && r.service_name===draft.service_name.trim()));
      setSavedId(row?.id ?? draft.id ?? "");
      go("edit",4);
      setNotice(draft.enabled?"Horários salvos. Agora escolha como receber reservas pela loja.":"Cadastro salvo como pausado.");
    }
  }
  const agentSelect=<div className="space-y-2">
    <label className="block font-medium"><WhatsAppBrandIcon className="mr-1.5 inline-block" size={19}/>Quem cuida da agenda da empresa?
      <select className={field} value={choice} onChange={e=>setChoice(e.target.value)}>
        <option value="auto">Atendentes dos canais atuais</option>
        {team.options.map(a=><option key={a.id} value={a.id} disabled={!a.enabled||!a.connected}>{a.name}{a.matches?" · mesmo ramo":""}{!a.enabled?" · pausado":!a.connected?" · sem conexão":""}</option>)}
        {!agent && !["auto","manual"].includes(choice) && <option value={choice} disabled>Atendente indisponível</option>}
        <option value="manual">Equipe pelo painel, sem agente de WhatsApp</option>
      </select>
    </label>
    <p className="text-xs text-slate-600">{choice==="manual"?"Sem reservas, links ou avisos automáticos pelo WhatsApp. A loja continua disponível.":choice==="auto"?"Cada atendente usa a agenda no seu canal. Escolha um nome para restringir as reservas do WhatsApp a um agente.":"Somente este agente poderá reservar pelo WhatsApp. O canal de atendimento não é alterado."}</p>
    {agent && !agent.matches && <p className="text-xs text-amber-800">O ramo do agente difere do cadastro ou não foi informado.</p>}
    {agent && !agent.notices && <p className="text-xs text-amber-800">Cadastre um responsável para avisos operacionais neste agente.</p>}
  </div>;
  return <DialogFrame aria-label="Configurar agenda" onClose={()=>{if(!saving)onClose();}} className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 sm:p-5">
    <div className="flex h-full sm:h-auto w-full max-w-2xl flex-col overflow-hidden sm:max-h-[94dvh] sm:rounded-2xl bg-white text-sm text-slate-900 shadow-xl">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-4 sm:px-7">
        <div><p className="text-xs font-semibold tracking-wide text-blue-700">{team.label??"Atendimento geral"}</p>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">{guided?"Passo "+(step+1)+" de "+titles.length+" · "+titles[step]:"Configurar agenda"}</h2></div>
        <button type="button" aria-label="Fechar configurações" className={button} disabled={saving} onClick={onClose}><X className="size-4"/></button>
      </div>
      {guided ? <div className="flex shrink-0 gap-1 px-4 sm:px-7" aria-hidden="true">
        {titles.map((label,i)=><span key={label} className={"h-1 flex-1 rounded-full "+(i<=step?"bg-blue-600":"bg-slate-100")}/>)}
      </div> : <PanelTabs<View> label="Configurações da agenda" className="shrink-0 px-4 sm:px-7" value={view} onChange={v=>go(v)}
        items={[{id:"list",label:"Atendimentos",icon:CalendarDays},{id:"store",label:"Loja",icon:Store},{id:"google",label:"Google e avisos",shortLabel:"Google",mark:<GoogleCalendarIcon size={17}/>},{id:"general",label:"Ajustes gerais",shortLabel:"Ajustes",icon:Settings2}]}/>}
      <div key={view+step} ref={body} className="min-h-0 flex-1 overflow-y-auto sm:flex-auto overscroll-contain px-4 py-5 sm:px-7">
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">{notice}</p>}
        {view==="list" && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className={heading}>Serviços e horários</h3><button type="button" className={primary} onClick={()=>edit()}>Adicionar atendimento</button></div>
          {!resources.length && <p>A agenda está ativa. Cadastre o primeiro atendimento para liberar horários.</p>}
          {resources.map(r=><div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
            <div className="min-w-0 break-words"><b>{r.name} · {r.service_name}</b><p className="text-slate-600">{r.duration_minutes} min · {r.capacity} {r.kind==="table"?"lugares":"vaga(s)"} · {r.enabled?"Ativo":"Pausado"}{r.id===settings.default_resource_id?" · Padrão":""}</p>
            {r.weekly_hours.map((h,i)=><p key={i} className="text-xs text-slate-600">{periodLabel(h)} · {h.days.map(d=>week[d-1]).join(", ")} · {h.start} às {h.end}{h.end<h.start?" do dia seguinte":""}</p>)}</div>
            <button type="button" className={button} onClick={()=>edit(r)}>Editar passo a passo</button></div>)}
          <p className="text-xs text-slate-600">Para oferecer um serviço na loja, vincule o item do catálogo à agenda correspondente. Confira o calendário padrão em Ajustes gerais.</p>
        </div>}
        {(view==="google" || (guided && step===5)) && <>
          {!guided && googleResult && !notice && <p role="status" className="mb-3 font-medium">{googleResult}</p>}
          {guided && <p className="mb-3 text-sm font-semibold text-emerald-800">Atendimento salvo. A conexão com o Google é opcional.</p>}
          <CalendarSettings resources={guided && savedId ? resources.filter(r=>r.id===savedId) : resources} connections={google} saving={saving} run={async p=>{
            setNotice("");
            const ok=await googleAction(p);
            if(ok && p.action!=="connect")setNotice(p.action==="disconnect"?"Conta desconectada.":"Preferências salvas para as próximas reservas.");
            return ok;
          }} whatsapp={settings.whatsapp_enabled!==false} recipient={team.options.some(a=>a.connected&&a.enabled&&a.notices&&(!settings.booking_agent_id||settings.booking_agent_id===a.id))}/>
        </>}
        {(view==="store" || (guided && step===4)) && <StoreBookingSettings guided={guided} settings={settings} resources={resources} team={team} saving={saving} action={action} onSaved={()=>guided?go("edit",5):setNotice("Preferências da loja salvas.")}/>}
        {view==="general" && <div className="space-y-5">
          {agentSelect}
          <button type="button" className={button} disabled={saving||choice===originalChoice} onClick={async()=>{if(await action({action:"set_agent",choice}))setNotice("Responsável atualizado.");}}>Salvar responsável</button>
          <label className="block font-medium">Calendário para itens sem vínculo específico
            <select className={field} value={settings.default_resource_id??""} disabled={saving} onChange={async e=>{if(await action({action:"set_default_resource",resourceId:e.target.value||null}))setNotice("Calendário padrão atualizado.");}}>
              <option value="">Automático se houver um único atendimento ativo</option>
              {resources.filter(r=>r.enabled||r.id===settings.default_resource_id).map(r=><option key={r.id} disabled={!r.enabled} value={r.id}>{r.name} · {r.service_name}{!r.enabled?" · pausado":""}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-600">A escolha do calendário é salva ao selecionar. Se houver vários atendimentos e nenhum padrão, vincule cada item do catálogo diretamente.</p>
          <label className="block font-medium">Fuso horário da empresa<select className={field} value={zone} onChange={e=>setZone(e.target.value)}>
            {Array.from(new Set([...Object.keys(agendaTimezones),settings.timezone])).map(z=><option value={z} key={z}>{agendaTimezoneLabel(z)}</option>)}</select></label>
          <button type="button" className={button} disabled={saving||zone===settings.timezone} onClick={async()=>{if(await action({action:"set_timezone",timezone:zone}))setNotice("Fuso horário atualizado.");}}>Salvar fuso</button>
          <div className="border-t border-slate-200 pt-4">
            <DeactivateAgenda saving={saving} action={action} error={error}/>
          </div>
        </div>}

        {guided && step<4 && <div className="min-w-0 space-y-4">
          {step===0 && <>
              <div><h3 className={heading}>{table?"Qual mesa o cliente pode reservar?":"O que o cliente pode agendar?"}</h3>
                <p className="mt-1 text-slate-600">{table?"Cadastre uma mesa por vez. Cada reserva ocupa a mesa inteira.":"Indique o serviço e quem ficará ocupado durante o atendimento."}</p></div>
              <label className="block font-medium">Nome do serviço<input className={field} maxLength={120} value={draft.service_name} onChange={e=>update({service_name:e.target.value})}/></label>
              <label className="block font-medium">{table?"Identificação da mesa":owner}
                <input className={field} list="agenda-owners" value={draft.name} maxLength={120} placeholder={table?"Ex. Mesa 01":"Nome ou identificação"} onChange={e=>update({name:e.target.value})}/>
                <datalist id="agenda-owners">{Array.from(new Set(resources.filter(r=>r.kind===draft.kind).map(r=>r.name))).map(n=><option key={n} value={n}/>)}</datalist>
              </label>

            <p className="text-xs text-slate-600">{profile.instruction}</p>
            <button type="button" className="text-sm font-medium text-blue-700" onClick={()=>update({service_name:draft.service_name===profile.alternative?profile.service:profile.alternative})}>Usar sugestão · {draft.service_name===profile.alternative?profile.service:profile.alternative}</button>
            {matches.length>0 && <p className="rounded-lg bg-blue-50 p-3">Ocupação compartilhada com {matches.map(r=>r.service_name).join(", ")}.</p>}
            <div><button className={button} type="button" aria-expanded={extras} onClick={()=>setExtras(!extras)}>{extras?"Ocultar opções":"Tipo, local e retorno (opcional)"}</button></div>
            {extras && <div className="space-y-3">
              <label className="block font-medium">Tipo de reserva<select className={field} value={draft.kind} onChange={e=>update({kind:e.target.value==="table"?"table":"service",capacity:e.target.value==="table"?"4":"1"})}>
                <option value="service">Atendimento por profissional ou equipe</option><option value="table">Mesa exclusiva</option></select></label>
              {!table && <label className="block font-medium">Sala, veículo ou imóvel compartilhado (opcional)<input className={field} value={draft.shared_space??""} maxLength={120} placeholder="Use o mesmo nome em todos os serviços" onChange={e=>update({shared_space:e.target.value})}/></label>}

              <label className="block font-medium">Endereço ou ponto de encontro (opcional)<input className={field} maxLength={500} value={draft.location_address??""} onChange={e=>update({location_address:e.target.value})}/></label>
              <label className="block font-medium">Link da localização (opcional)<input className={field} type="url" maxLength={1000} value={draft.location_url??""} placeholder="https://" onChange={e=>update({location_url:e.target.value})}/></label>
              <label className="block font-medium">Convidar para retornar em quantos dias? (opcional)<input type="number" className={field} min={1} max={730} value={draft.return_days} onChange={e=>update({return_days:e.target.value})}/></label>

            </div>}
          </>}
          {step===1 && <>
            <h3 className={heading}>Quanto tempo dura {table?"a reserva":"o atendimento"}?</h3>
            <div className="grid grid-cols-4 gap-2">
              {[15,30,60,90].map(n=><button type="button" key={n} aria-pressed={duration===n} onClick={()=>update({duration_minutes:String(n)})} className={duration===n?"rounded-lg bg-blue-700 py-2 font-semibold text-white":"rounded-lg border border-slate-200 bg-white py-2 font-medium text-slate-700"}>{n} min</button>)}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block font-medium">Duração em minutos<input className={field} type="number" inputMode="numeric" min={5} max={720} value={draft.duration_minutes} onChange={e=>update({duration_minutes:e.target.value})}/></label>
              <label className="block font-medium">{table?"Pessoas por mesa":"Vagas simultâneas"}<input className={field} type="number" inputMode="numeric" min={1} max={100} value={draft.capacity} onChange={e=>update({capacity:e.target.value})}/></label>
            </div>
            {duration>=5 && duration<=720 && <div className="rounded-xl bg-blue-50 p-4 text-blue-950">
              <p className="text-xs font-semibold">Exemplo de reserva</p>
              <p className="my-1 text-lg font-semibold">13:00 até {finish}{duration>=660?" do dia seguinte":""}</p>
              <p>{table?"Cada grupo ocupa a mesa inteira.":Number(draft.capacity)===1?"O horário fica ocupado no site, no WhatsApp e no painel.":"Outras pessoas podem reservar ao mesmo tempo, até preencher as vagas."} {duration%15!==0?"Novos horários começam a cada 15 minutos.":""}</p>
            </div>}
            {!table && <p className="text-sm text-slate-600">Para reuniões individuais, deixe uma vaga. Use o mesmo nome do profissional nos serviços que compartilham os horários.</p>}
          </>}
          {step===2 && <>
            <h3 className={heading}>Quando você atende?</h3>
            <p className="text-slate-600">{agendaTimezoneLabel(settings.timezone)} · Escolha um período para limitar as datas ou repita toda semana. Os turnos se somam.</p>
              <AgendaHoursEditor value={draft.weekly_hours} duration={Number(draft.duration_minutes)} onChange={weekly_hours=>update({weekly_hours})}/>
              {!showHolidays && !draft.blocked_dates.length ? <div><button className="text-sm font-medium text-blue-700" type="button" onClick={()=>setShowHolidays(true)}>Adicionar folga ou feriado</button></div> :
              <div className="flex items-end gap-2"><label className="min-w-0 flex-1 font-medium">Data sem atendimento<input type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
                <button type="button" className={button} disabled={!date||draft.blocked_dates.length>=366} onClick={()=>{update({blocked_dates:Array.from(new Set([...draft.blocked_dates,date])).sort()});setDate("");}}>Adicionar</button></div>}
              <div className="flex flex-wrap gap-2">{draft.blocked_dates.map(day=><button type="button" key={day} className={button} onClick={()=>update({blocked_dates:draft.blocked_dates.filter(d=>d!==day)})}>{day.split("-").reverse().join("/")} ×</button>)}</div>

          </>}
          {step===3 && <>
              <h3 className={heading}>Confira antes de salvar</h3>
              <div className="space-y-1 break-words rounded-xl border border-slate-200 p-3">
                <b>{draft.service_name} · {draft.name}</b><p>{draft.duration_minutes} min · {draft.capacity} {table?"lugares":draft.capacity==="1"?"vaga":"vagas"}{!table && draft.shared_space?" · "+draft.shared_space:""}</p>
                {draft.weekly_hours.map((h,i)=><p key={i}>{periodLabel(h)} · {h.days.length===7?"Todos os dias":h.days.map(n=>week[n-1]).join(", ")} · {h.start} às {h.end}{h.end<h.start?" do dia seguinte":""}</p>)}
                {!!draft.blocked_dates.length && <p>Folgas: {draft.blocked_dates.map(d=>d.split("-").reverse().join("/")).join(", ")}</p>}
              </div>
              {first && originalChoice==="auto" && agentSelect}
            {!first && <p className="text-sm text-slate-600">{settings.whatsapp_enabled===false?"Equipe pelo painel, sem avisos pelo WhatsApp.":"WhatsApp · "+(team.options.find(a=>a.id===settings.booking_agent_id)?.name??"Atendentes dos canais atuais")}</p>}

              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-4" checked={draft.enabled} onChange={e=>update({enabled:e.target.checked})}/>Aceitar novas reservas ao salvar</label>
              <p className="text-xs text-slate-600">Compromissos existentes não serão remarcados automaticamente.</p>

            <p className="text-xs text-slate-600">Depois de salvar, escolha as opções da loja e do Google.</p>
          </>}
        </div>}
      </div>
      <div className="shrink-0 border-t border-slate-200 px-4 py-3 sm:px-7">
        {(warning||error) && <p role="alert" className="mb-2 text-sm text-rose-700">{warning||error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {guided && step<4 ? <>
            <button type="button" className={button} disabled={saving} onClick={()=>step?go("edit",step-1):first?onClose():go("list")}>{step?"Voltar":"Cancelar"}</button>
            <button type="button" className={primary} disabled={saving} onClick={next}>{saving?"Salvando…":step<3?"Continuar":draft.enabled?"Salvar horários":"Salvar pausado"}</button>
          </> : guided && step===4 ? <>
            <button type="button" className={button} disabled={saving} onClick={()=>{
              const saved=resources.find(r=>r.id===savedId);
              if(saved){setDraft(draftFor(team,saved));go("edit",3);}else go("list");
            }}>Voltar</button>
            <button key="save-store" className={primary} type="submit" form="agenda-store-options" disabled={saving}>{saving?"Salvando…":"Salvar e continuar"}</button>
          </> : <>
              {guided?<button type="button" className={button} disabled={saving} onClick={()=>go("edit",4)}>Voltar à loja</button>:<span className="text-xs text-slate-600">{agendaTimezoneLabel(settings.timezone)}</span>}
              <button type="button" className={primary} disabled={saving} onClick={onClose}>Concluir</button>
            </>}
        </div>
      </div>
    </div>
  </DialogFrame>;
}
