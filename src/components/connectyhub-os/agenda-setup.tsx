"use client";

import { useRef, useState } from "react";
import { CalendarSettings, type CalendarConnection, type GoogleAction } from "./agenda-google";
import { isMeetingLink } from "@/lib/automations/meeting-link";
import { holidayName, nextHolidays } from "@/lib/automations/holidays";
import { Hourglass, BellRing, CircleDollarSign, Power, CalendarDays, Settings2, Store, X } from "lucide-react";
import type { AgendaResource } from "@/lib/automations/agenda";
import type { AgendaTeam } from "@/lib/automations/agenda-team";
import { agendaTimezoneLabel, agendaTimezones } from "@/lib/automations/calendar-view";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { AgendaHoursEditor, hoursError, periodLabel, week } from "./agenda-hours-editor";
import { agendaGroups, poolChoices, sizesLabel, tableNames } from "@/lib/automations/agenda-pool";
import { AnyoneFree, BatchPeople, BatchTables, JoinTables, readTableRows, ServiceCard, type TableRow } from "./agenda-batch";
import { WhatsAppBrandIcon } from "@/components/marketing/brand-icons";
import { GoogleCalendarIcon } from "@/components/brand/google-workspace";
import { PanelTabs } from "./panel-tabs";
import { ChargeSettings, type AgendaCharging } from "./agenda-charges";

export type AgendaSettings = {
  enabled: boolean; timezone: string; default_resource_id?: string | null;
  store_booking_channel?: 'direct' | 'whatsapp' | 'both'; store_table_button?: boolean; join_tables?: boolean;
  booking_agent_id?: string | null; whatsapp_enabled?: boolean; presence_hours?: number; waitlist_minutes?: number; series_by_agent?: boolean; charge_hold_minutes?: number;
};
type Props = {
  /** Only our own operation receives the Google connections. */
  google?: CalendarConnection[]; today: string; googleAction: GoogleAction; googleResult?: string;
  charging?: AgendaCharging;
  settings: AgendaSettings; resources: AgendaResource[]; team: AgendaTeam;
  saving: boolean; error: string; onClose: () => void;
  /** Asks the panel to open a fresh setup after everything was erased. */
  onRestarted?: () => void;
  action: (payload: Record<string,unknown>) => Promise<unknown>;
};
type Draft = Omit<AgendaResource,"id"|"duration_minutes"|"capacity"|"return_days"|"buffer_minutes"> & {
  id?: string; duration_minutes: string; capacity: string; return_days: string; buffer_minutes: string;
};
type View = "list" | "charges" | "general" | "google" | "store" | "edit";
const notices:Array<[number,string]>=[[0,"Sem mínimo"],[30,"30 minutos"],[60,"1 hora"],[120,"2 horas"],[240,"4 horas"],[720,"12 horas"],[1440,"1 dia"],[2880,"2 dias"]];
const field="mt-1 block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 focus:border-blue-500";
const button="rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const primary="rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-50";
const heading="text-lg font-semibold tracking-tight text-slate-900";
function draftFor(team:AgendaTeam, resource?:AgendaResource):Draft {
  const table=team.profile.owner==="Mesa";
  if(resource) return {...resource,duration_minutes:String(resource.duration_minutes),capacity:String(resource.capacity),return_days:String(resource.return_days??""),buffer_minutes:String(resource.buffer_minutes??0),min_notice_minutes:resource.min_notice_minutes??0};
  return {
    name:"", service_name:team.profile.service, kind:table?"table":"service",
    duration_minutes:String(team.profile.duration), capacity:table?"4":"1", return_days:"",
    // Visits need time on the road; the suggestion stays visible and editable.
    buffer_minutes:!table && /desloc|trajeto/i.test(team.profile.instruction)?"30":"0", min_notice_minutes:60, pooled:true,
    enabled:true, blocked_dates:[], closed_on_holidays:!table, open_holidays:[], location_address:"",location_url:"",shared_space:"",
    weekly_hours:table?[{days:[2,3,4,5,6,7],start:"18:00",end:"23:00"}]:[{days:[1,2,3,4,5],start:"09:00",end:"18:00"}],
  };
}

/** Closed on every national holiday, with a tap to open the ones the company works. */
function Holidays({today,closed,open,onChange}:{today:string;closed:boolean;open:string[];onChange:(patch:Partial<Draft>)=>void}) {
  return <div className="space-y-2 rounded-xl border border-slate-200 p-3">
    <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-4 accent-blue-700" checked={closed} onChange={e=>onChange({closed_on_holidays:e.target.checked})}/>Fechar nos feriados nacionais</label>
    {closed && <>
      <p className="text-xs text-slate-600">Vai trabalhar em algum? Toque nele para abrir.</p>
      <div className="flex flex-wrap gap-1.5">{nextHolidays(today).map(({day,name})=>{
        const works=open.includes(day);
        return <button type="button" key={day} aria-pressed={works} onClick={()=>onChange({open_holidays:works?open.filter(d=>d!==day):[...open,day].sort()})}
          className={"rounded-lg border px-2.5 py-1.5 text-xs font-medium "+(works?"border-emerald-600 bg-emerald-50 text-emerald-800":"border-slate-200 bg-slate-50 text-slate-600")}>
          {day.slice(8)}/{day.slice(5,7)} · {name} · {works?"aberto":"fechado"}</button>;
      })}</div>
    </>}
  </div>;
}

const presenceOptions:Array<[number,string]>=[[24,"1 dia antes"],[48,"2 dias antes"],[3,"3 horas antes"],[0,"Não perguntar"]];
const waitlistOptions:Array<[number,string]>=[[30,"30 minutos"],[60,"1 hora"],[120,"2 horas"],[0,"Não usar lista de espera"]];
function NoticeSettings({settings,saving,action,ready,reminder,onSaved}:Pick<Props,"settings"|"saving"|"action">&{ready:boolean;reminder:boolean;onSaved:()=>void}) {
  return <section className="mt-4 space-y-4 border-t border-slate-200 pt-4 first:mt-0 first:border-0 first:pt-0">
    <div className="flex gap-3"><WhatsAppBrandIcon size={25} className="shrink-0"/><div className="min-w-0 flex-1">
      <label className="block font-semibold">Perguntar ao cliente se ele vem
        <select className={field} value={settings.presence_hours??24} disabled={saving} onChange={async e=>{if(await action({action:"set_presence",hours:Number(e.target.value)}))onSaved();}}>
          {presenceOptions.map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></label>
      <p className="mt-1 text-slate-600">O cliente toca em Confirmar, Remarcar ou Cancelar, ou responde escrevendo. Se ele cancelar, o horário volta a ficar livre. A pergunta só sai entre 8h e 20h.</p></div></div>
    <div className="flex gap-3"><Hourglass className="size-6 shrink-0 text-amber-700" aria-hidden="true"/><div className="min-w-0 flex-1">
      <label className="block font-semibold">Lista de espera: guardar a vaga por
        <select className={field} value={settings.waitlist_minutes??60} disabled={saving} onChange={async e=>{if(await action({action:"set_waitlist",minutes:Number(e.target.value)}))onSaved();}}>
          {waitlistOptions.map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></label>
      <p className="mt-1 text-slate-600">Quando alguém cancela, o primeiro da fila recebe a pergunta no WhatsApp e a vaga fica guardada para ele. Sem resposta, passa para o próximo.</p></div></div>
    {reminder && <div className="flex gap-3"><BellRing className="size-6 shrink-0 text-amber-600" aria-hidden="true"/><div><h3 className="font-semibold">Lembrete 30 minutos antes</h3>
      <p className="mt-1 text-slate-600">Vai para o cliente e para os responsáveis com avisos ativos. O responsável vê se a presença foi confirmada.</p></div></div>}
    {reminder && !ready && <p className="rounded-lg bg-amber-50 p-2 text-amber-900">Confira a conexão do WhatsApp e quem recebe avisos em Ajustes gerais.</p>}
  </section>;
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

const danger="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white hover:bg-rose-800 disabled:opacity-50";
type Question = { title: string; text: string[]; label: string; run: () => Promise<unknown> };
/** A last look before something is erased. Stays open with the reason when the server refuses. */
function ConfirmErase({ question, saving, error, onClose }: { question: Question; saving: boolean; error: string; onClose: () => void }) {
  const [attempted, setAttempted] = useState(false);
  const close = () => { if (!saving) onClose(); };
  return <DialogFrame aria-label={question.title} onClose={close} className="fixed inset-0 z-[120] flex items-center justify-center p-4">
    <div className="w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-5 text-left text-sm leading-6 text-slate-700 shadow-xl sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">{question.title}</h2>
      {question.text.map(line => <p key={line}>{line}</p>)}
      {attempted && error && <p role="alert" className="font-medium text-rose-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" className={button} disabled={saving} onClick={close}>Cancelar</button>
        <button type="button" className={danger} disabled={saving} onClick={async () => { setAttempted(true); if (await question.run()) onClose(); }}>{saving ? "Apagando…" : question.label}</button>
      </div>
    </div>
  </DialogFrame>;
}

export function DeactivateAgenda({ action, saving, error }: Pick<Props,"action"|"saving"|"error">) {
  const [open, setOpen] = useState(false);
  const [erase, setErase] = useState(false);
  const [attempted, setAttempted] = useState(false);
  function close() {
    if (!saving) setOpen(false);
  }
  return <>
    <button type="button" disabled={saving} aria-haspopup="dialog"
      className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
      onClick={() => { setAttempted(false); setErase(false); setOpen(true); }}>
      <Power aria-hidden="true" className="size-4" />Desativar agenda
    </button>
    {open && <DialogFrame aria-label="Desativar agenda" onClose={close}
      className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-2xl bg-white p-5 text-left text-sm leading-6 text-slate-700 shadow-xl sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Desativar a agenda desta empresa?</h2>
        <p>O painel, a loja e o WhatsApp deixam de aceitar reservas, e os lembretes param.</p>
        <fieldset disabled={saving} className="space-y-2">
          <legend className="mb-1 font-semibold text-slate-900">E o que você já configurou?</legend>
          {([[false,"Guardar tudo","Para uma pausa. Atendimentos, horários e compromissos marcados continuam salvos."],
            [true,"Apagar e começar do zero","Apaga atendimentos, mesas, horários, bloqueios e lista de espera. Na próxima ativação, você configura tudo de novo."]] as const).map(([value,label,text])=>
            <label key={label} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${erase===value?value?"border-rose-600 bg-rose-50":"border-blue-600 bg-blue-50":"border-slate-200"}`}>
              <input type="radio" name="agenda-keep" className={"mt-1 "+(value?"accent-rose-700":"accent-blue-700")} checked={erase===value} onChange={()=>{setErase(value);setAttempted(false);}}/>
              <span><strong className="block text-slate-900">{label}</strong>{text}</span></label>)}
        </fieldset>
        {attempted && error && <p role="alert" className="font-medium text-rose-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={button} disabled={saving} onClick={close}>Cancelar</button>
          <button type="button" disabled={saving} className={danger}
            onClick={async () => {
              setAttempted(true);
              if (await action(erase ? {action:"restart"} : {action:"set_enabled", enabled:false})) setOpen(false);
            }}>{saving ? "Desativando…" : erase ? "Desativar e apagar" : "Desativar e guardar"}</button>
        </div>
      </div>
    </DialogFrame>}
  </>;
}

export function AgendaSetup({settings,resources,team,error,saving,onClose,action,google,googleAction,googleResult,today,charging,onRestarted}:Props) {
  // Opened from "Ativar agenda": the setup comes first and nothing is offered to customers until it is confirmed.
  const activating=!settings.enabled;
  const [question,setQuestion]=useState<Question|null>(null);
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
  const [savedIds,setSavedIds]=useState<string[]>([]);
  // Tables and people are created many at a time; the rules of a service are edited once for all of them.
  const [members,setMembers]=useState<AgendaResource[]>([]);
  const [rows,setRows]=useState<TableRow[]>([{count:"10",seats:"4"}]);
  const [names,setNames]=useState<string[]>([""]);
  const [join,setJoin]=useState(settings.join_tables || !resources.some(r=>r.kind==="table"));
  const [reuse,setReuse]=useState(true);
  const batch=!draft.id && !members.length, groups=agendaGroups(resources);
  const guided=view==="edit";
  const duration=Number(draft.duration_minutes);
  const titles=["Atendimento","Duração","Dias e horários","Confirmação","Loja",google?"Google e avisos":"Avisos"];
  const steps=first||step>3?titles.length:4;
  const originalChoice=settings.whatsapp_enabled===false?"manual":settings.booking_agent_id??"auto";
  const [choice,setChoice]=useState(first && originalChoice==="auto" && team.suggestedId ? team.suggestedId : originalChoice);
  const agent=team.options.find(a=>a.id===choice);
  const body=useRef<HTMLDivElement>(null);
  const profile=team.profile, table=draft.kind==="table";
  const example=(minutes:number)=>{const t=((table?1200:780)+(Number.isFinite(minutes)?minutes:0))%1440;return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");};
  const owner=table?"Mesa":profile.owner==="Mesa"?"Profissional":profile.owner;
  const same=(a:string,b:string)=>a.trim().toLowerCase()===b.trim().toLowerCase();
  const people=(batch?names:[draft.name]).map(n=>n.trim()).filter(Boolean);
  const matches=members.length || (batch && table)?[]:resources.filter(r=>r.id!==draft.id && r.kind===draft.kind && people.some(n=>same(r.name,n)));
  const sameService=resources.filter(r=>r.kind===draft.kind && same(r.service_name,draft.service_name));
  const update=(patch:Partial<Draft>)=>{setDraft(d=>({...d,...patch}));setWarning("");};
  function go(v:View,n=0) {
    setView(v);setStep(n);setWarning("");setNotice("");
    if(body.current) body.current.scrollTop=0;
  }
  function edit(r?:AgendaResource, mode:"one"|"rules"|"more"="one") {
    const group=r?resources.filter(x=>x.kind===r.kind && same(x.service_name,r.service_name)):[];
    setDraft({...draftFor(team,r),...(mode==="more"?{id:undefined,name:"",shared_space:""}:{}),
      ...(mode==="rules"?{enabled:group.some(x=>x.enabled),pooled:group.some(x=>x.pooled)}:{})});
    setMembers(mode==="rules"?group:[]);
    setRows([{count:r?"":"10",seats:"4"}]);setNames([""]);setJoin(settings.join_tables || !resources.some(x=>x.kind==="table"));
    setDate("");setExtras(false);setShowHolidays(false);go("edit");
  }
  // The same furniture under another service must keep its name, or both would sell the same seat.
  const furniture=sameService.length?[]:resources.filter((r,i)=>r.kind==="table" && resources.findIndex(x=>x.kind==="table" && same(x.name,r.name))===i);
  const reusing=batch && table && furniture.length>0 && reuse;
  const tables=reusing?{rows:[],total:furniture.length,seats:furniture.reduce((n,r)=>n+r.capacity,0)}:readTableRows(rows);
  async function next() {
    if(step===0) {
      if(!draft.service_name.trim())return setWarning("Preencha o nome do serviço.");
      if(batch && table) {
        if(!tables)return setWarning("Informe a quantidade e os lugares de cada tamanho. São até 200 mesas por vez.");
        if(draft.name && !draft.name.trim())return setWarning("Escreva como chamar as mesas.");
      } else if(!members.length && (!people.length || (batch && people.length!==names.length)))return setWarning("Preencha o nome de quem ou do que será reservado.");
      if(batch && new Set(people.map(n=>n.toLowerCase())).size!==people.length)return setWarning("Há nomes repetidos.");
      if(draft.return_days && (!Number.isInteger(Number(draft.return_days))||Number(draft.return_days)<1||Number(draft.return_days)>730))
        return setWarning("Use de 1 a 730 dias para o retorno ou deixe em branco.");
      if(draft.location_url && !/^https?:\/\//i.test(draft.location_url))return setWarning("Informe o link com https:// ou deixe em branco.");
      const repeated=matches.find(r=>same(r.service_name,draft.service_name));
      if(repeated)return setWarning(repeated.name+" já faz esse serviço. Edite o cadastro existente.");
      return go("edit",1);
    }
    if(step===1) {
      const capacity=Number(draft.capacity), buffer=Number(draft.buffer_minutes||0);
      if(!Number.isInteger(duration)||duration<5||duration>720)return setWarning("Informe de 5 a 720 minutos inteiros.");
      if(!Number.isInteger(capacity)||capacity<1||capacity>100)return setWarning("A capacidade deve ser de 1 a 100.");
      if(!Number.isInteger(buffer)||buffer<0||buffer>480)return setWarning("O intervalo vai de 0 a 480 minutos.");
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
    const base={...draft,buffer_minutes:draft.buffer_minutes||"0",shared_space:table?null:draft.shared_space};
    const plan=reusing ? furniture.map(r=>r.name) : batch && table && tables ? tableNames(draft.name||"Mesa",tables.total,resources.filter(r=>r.kind==="table").map(r=>r.name)) : people;
    const seats=reusing ? furniture.map(r=>r.capacity) : tables?.rows.flatMap(r=>Array<number>(r.count).fill(r.seats))??[];
    const saved=await action(members.length?{action:"update_resources",resourceIds:members.map(r=>r.id),resource:base,...(table?{joinTables:join}:{})}
      :draft.id?{action:"update_resource",resourceId:draft.id,resource:base}
      :{action:"create_resources",resources:plan.map((name,i)=>({...base,name,pooled:!table && draft.pooled && (plan.length>1||sameService.length>0),...(table?{capacity:seats[i]}:{})})),
        ...(table?{joinTables:join}:{}),...(first && choice!==originalChoice ? {initialChoice:choice} : {}),...(first && activating ? {activate:true} : {})});
    if(saved){
      const now=(saved as {resources?:AgendaResource[]}).resources??[];
      setSavedIds(members.length?members.map(r=>r.id):draft.id?[draft.id]:now.filter(r=>r.kind===draft.kind && same(r.service_name,draft.service_name) && plan.some(n=>same(n,r.name))).map(r=>r.id));
      if(!first){go("list");setNotice(draft.enabled?"Salvo. Os horários já valem para as próximas reservas.":"Salvo como pausado.");return;}
      go("edit",4);
      setNotice(draft.enabled?"Horários salvos. Agora escolha como receber reservas pela loja.":"Cadastro salvo como pausado.");
    }
  }
  function remove(rows:AgendaResource[]) {
    const [r]=rows, one=rows.length===1, mesa=r.kind==="table", group=resources.filter(x=>x.kind===r.kind && same(x.service_name,r.service_name)), whole=group.length===rows.length;
    setNotice("");
    setQuestion({title:whole?`Excluir “${r.service_name}”?`:`Excluir ${r.name}?`,
      text:[whole?`${one?`${r.name} sai`:`${mesa?"As":"Os"} ${rows.length} ${mesa?"mesas saem":"cadastros saem"}`} da agenda, com horários e regras. O cliente não consegue mais reservar.`:`${mesa?"As outras mesas":"Os outros cadastros"} de ${r.service_name} continuam como estão.`,
        "O que já aconteceu continua no calendário. Para parar só por um tempo, abra Horários e regras e desmarque “Aceitar novas reservas”."],
      label:"Excluir",run:async()=>{
        const done=await action({action:"remove_resources",resourceIds:rows.map(x=>x.id)});
        if(done)setNotice(whole?"Atendimento excluído.":`${r.name} ${mesa?"foi excluída":"saiu da agenda"}.`);
        return done;
      }});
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
  return <><DialogFrame aria-label="Configurar agenda" onClose={()=>{if(!saving)onClose();}} className="fixed inset-0 z-[100] flex items-center justify-center sm:p-5">
    <div className="flex h-full sm:h-auto w-full max-w-2xl flex-col overflow-hidden sm:max-h-[94dvh] sm:rounded-2xl bg-white text-sm text-slate-900 shadow-xl">
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-4 sm:px-7">
        <div><p className="text-xs font-semibold tracking-wide text-blue-700">{team.label??"Atendimento geral"}</p>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">{guided?"Passo "+(step+1)+" de "+steps+" · "+titles[step]:"Configurar agenda"}</h2></div>
        <button type="button" aria-label="Fechar configurações" className={button} disabled={saving} onClick={onClose}><X className="size-4"/></button>
      </div>
      {guided ? <div className="flex shrink-0 gap-1 px-4 sm:px-7" aria-hidden="true">
        {titles.slice(0,steps).map((label,i)=><span key={label} className={"h-1 flex-1 rounded-full "+(i<=step?"bg-blue-600":"bg-slate-100")}/>)}
      </div> : activating ? null : <PanelTabs<View> label="Configurações da agenda" className="shrink-0 px-4 sm:px-7" value={view} onChange={v=>go(v)}
        items={[{id:"list",label:"Atendimentos",icon:CalendarDays},{id:"charges",label:"Reserva paga",shortLabel:"Cobrança",icon:CircleDollarSign,iconColor:"#047857",hidden:!charging?.allowed && !charging?.canRelease},{id:"store",label:"Loja",icon:Store},google?{id:"google",label:"Google e avisos",shortLabel:"Google",mark:<GoogleCalendarIcon size={17}/>}:{id:"google",label:"Avisos",icon:BellRing},{id:"general",label:"Ajustes gerais",shortLabel:"Ajustes",icon:Settings2}]}/>}
      <div key={view+step} ref={body} className="min-h-0 flex-1 overflow-y-auto sm:flex-auto overscroll-contain px-4 py-5 sm:px-7">
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-emerald-800">{notice}</p>}
        {view==="list" && <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className={heading}>Serviços e horários</h3><button type="button" className={primary} onClick={()=>edit()}>Adicionar atendimento</button></div>
          {activating && !!resources.length && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-blue-950">
            <p className="min-w-0 flex-1 basis-56">Isto ficou guardado da última vez. Confira, ajuste se precisar e toque em <b>Ativar agenda</b>.</p>
            <button type="button" className={button} disabled={saving} onClick={()=>setQuestion({title:"Começar a agenda do zero?",text:["Apaga atendimentos, mesas, horários, bloqueios e lista de espera guardados. Depois, você configura tudo de novo."],label:"Apagar e recomeçar",run:async()=>{const done=await action({action:"restart"});if(done)onRestarted?.();return done;}})}>Começar do zero</button></div>}
          {!resources.length && <p>{activating?"Cadastre o primeiro atendimento para poder ativar a agenda.":"A agenda está ativa. Cadastre o primeiro atendimento para liberar horários."}</p>}
          {groups.map(group=><ServiceCard key={group[0].kind+group[0].service_name} group={group} defaultId={settings.default_resource_id}
            onRules={()=>group.length>1?edit(group[0],"rules"):edit(group[0])} onAdd={()=>edit(group[0],"more")} onMember={r=>edit(r)} onRemove={remove}/>)}
          <p className="text-xs text-slate-600">Para oferecer um serviço na loja, vincule o item do catálogo à agenda correspondente. Confira o calendário padrão em Ajustes gerais.</p>
        </div>}
        {view==="charges" && charging && <ChargeSettings charging={charging} resources={resources} hold={settings.charge_hold_minutes??30} saving={saving} action={action} onSaved={setNotice}/>}
        {(view==="google" || (guided && step===5)) && <>
          {!guided && googleResult && !notice && <p role="status" className="mb-3 font-medium">{googleResult}</p>}
          {guided && <p className="mb-3 text-sm font-semibold text-emerald-800">Atendimento salvo. {google?"A conexão com o Google é opcional.":"Confira os avisos que o cliente recebe."}</p>}
          {!!google && <CalendarSettings resources={guided && savedIds.length ? resources.filter(r=>savedIds.includes(r.id)) : resources} connections={google} saving={saving} run={async p=>{
            setNotice("");
            const ok=await googleAction(p);
            if(ok && p.action!=="connect")setNotice(p.action==="disconnect"?"Conta desconectada.":"Preferências salvas para as próximas reservas.");
            return ok;
          }} whatsapp={settings.whatsapp_enabled!==false} recipient={team.options.some(a=>a.connected&&a.enabled&&a.notices&&(!settings.booking_agent_id||settings.booking_agent_id===a.id))}/>}
          <NoticeSettings settings={settings} saving={saving} action={action} ready={settings.whatsapp_enabled!==false && team.options.some(a=>a.connected&&a.enabled&&a.notices&&(!settings.booking_agent_id||settings.booking_agent_id===a.id))} reminder={!google} onSaved={()=>setNotice("Aviso atualizado.")}/>
        </>}
        {(view==="store" || (guided && step===4)) && <StoreBookingSettings guided={guided} settings={settings} resources={resources} team={team} saving={saving} action={action} onSaved={()=>guided?go("edit",5):setNotice("Preferências da loja salvas.")}/>}
        {view==="general" && <div className="space-y-5">
          {agentSelect}
          <button type="button" className={button} disabled={saving||choice===originalChoice} onClick={async()=>{if(await action({action:"set_agent",choice}))setNotice("Responsável atualizado.");}}>Salvar responsável</button>
          <label className="block font-medium">Calendário para itens sem vínculo específico
            <select className={field} value={settings.default_resource_id??""} disabled={saving} onChange={async e=>{if(await action({action:"set_default_resource",resourceId:e.target.value||null}))setNotice("Calendário padrão atualizado.");}}>
              <option value="">Automático se houver um único atendimento ativo</option>
              {poolChoices(resources.filter(r=>r.enabled||r.id===settings.default_resource_id),false,settings.default_resource_id).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-600">A escolha do calendário é salva ao selecionar. Se houver vários atendimentos e nenhum padrão, vincule cada item do catálogo diretamente.</p>
          <label className="block font-medium">Horário fixo (toda semana, no mesmo dia e hora)
            <select className={field} value={settings.series_by_agent===false?"team":"agent"} disabled={saving} onChange={async e=>{if(await action({action:"set_series",allowed:e.target.value==="agent"}))setNotice("Horário fixo atualizado.");}}>
              <option value="agent">O agente marca quando o cliente pedir</option><option value="team">Só a equipe marca, pelo painel</option></select>
          </label>
          <label className="block font-medium">Fuso horário da empresa<select className={field} value={zone} onChange={e=>setZone(e.target.value)}>
            {Array.from(new Set([...Object.keys(agendaTimezones),settings.timezone])).map(z=><option value={z} key={z}>{agendaTimezoneLabel(z)}</option>)}</select></label>
          <button type="button" className={button} disabled={saving||zone===settings.timezone} onClick={async()=>{if(await action({action:"set_timezone",timezone:zone}))setNotice("Fuso horário atualizado.");}}>Salvar fuso</button>
          <div className="border-t border-slate-200 pt-4">
            <DeactivateAgenda saving={saving} action={action} error={error}/>
          </div>
        </div>}

        {guided && step<4 && <div className="min-w-0 space-y-4">
          {step===0 && <>
              <div><h3 className={heading}>{members.length?"Regras de "+members[0].service_name:table?batch?"Quais mesas o cliente pode reservar?":"Dados da mesa":"O que o cliente pode agendar?"}</h3>
                <p className="mt-1 text-slate-600">{members.length?`O que você mudar aqui vale para ${members.length} ${table?"mesas":"cadastros"} de uma vez.`:table?"Informe a quantidade por tamanho. O cliente diz quantas pessoas são e o sistema escolhe a mesa livre.":"Indique o serviço e quem ficará ocupado durante o atendimento."}</p></div>
              <label className="block font-medium">Nome do serviço<input className={field} maxLength={120} value={draft.service_name} onChange={e=>update({service_name:e.target.value})}/></label>
              {batch && table && furniture.length>0 && <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"><input type="checkbox" className="mt-1 size-4 accent-blue-700" checked={reuse} onChange={e=>setReuse(e.target.checked)}/>
                <span><b>Usar as mesas que já existem</b><span className="block text-slate-600">{furniture.length} mesas · {sizesLabel(furniture)}. Uma reserva ocupa a mesma mesa nos dois serviços.</span></span></label>}
              {batch ? table
                ? !reusing && <BatchTables rows={rows} onRows={v=>{setRows(v);setWarning("");}} prefix={draft.name||(draft.name===""?"Mesa":draft.name)} onPrefix={name=>update({name:name||" "})} taken={resources.filter(r=>r.kind==="table").map(r=>r.name)} join={join} onJoin={setJoin}/>
                : <BatchPeople names={names} onNames={v=>{setNames(v);setWarning("");}} label={owner} known={Array.from(new Set(resources.filter(r=>r.kind==="service" && !sameService.includes(r)).map(r=>r.name)))} pooled={!!draft.pooled} onPooled={pooled=>update({pooled})} joining={sameService.length>0}/>
              : members.length ? <>
                <p className="rounded-xl bg-slate-50 p-3 text-slate-700">{table?`${members.length} mesas · ${sizesLabel(members)}`:members.map(r=>r.name).join(", ")}</p>
                {table?<JoinTables checked={!!join} onChange={setJoin}/>:<AnyoneFree checked={!!draft.pooled} onChange={pooled=>update({pooled})}/>}
              </> : <label className="block font-medium">{table?"Nome da mesa":owner}<input className={field} value={draft.name} maxLength={120} onChange={e=>update({name:e.target.value})}/></label>}

            <p className="text-xs text-slate-600">{profile.instruction}</p>
            <button type="button" className="text-sm font-medium text-blue-700" onClick={()=>update({service_name:draft.service_name===profile.alternative?profile.service:profile.alternative})}>Usar sugestão · {draft.service_name===profile.alternative?profile.service:profile.alternative}</button>
            {matches.length>0 && <p className="rounded-lg bg-blue-50 p-3">Ocupação compartilhada com {matches.map(r=>r.service_name).join(", ")}.</p>}
            <div><button className={button} type="button" aria-expanded={extras} onClick={()=>setExtras(!extras)}>{extras?"Ocultar opções":"Tipo, local e retorno (opcional)"}</button></div>
            {extras && <div className="space-y-3">
              {batch && <label className="block font-medium">Tipo de reserva<select className={field} value={draft.kind} onChange={e=>update({kind:e.target.value==="table"?"table":"service",capacity:e.target.value==="table"?"4":"1"})}>
                <option value="service">Atendimento por profissional ou equipe</option><option value="table">Mesa exclusiva</option></select></label>}
              {!table && !members.length && <label className="block font-medium">Sala, veículo ou imóvel compartilhado (opcional)<input className={field} value={draft.shared_space??""} maxLength={120} placeholder="Use o mesmo nome em todos os serviços" onChange={e=>update({shared_space:e.target.value})}/></label>}

              <label className="block font-medium">Endereço ou ponto de encontro (opcional)<input className={field} maxLength={500} value={draft.location_address??""} onChange={e=>update({location_address:e.target.value})}/></label>
              <label className="block font-medium">Link do mapa ou da sala de vídeo (opcional)<input className={field} type="url" maxLength={1000} value={draft.location_url??""} placeholder="https://" onChange={e=>update({location_url:e.target.value})}/>
                {!table && <span className="mt-1 block text-xs font-normal text-slate-600">{isMeetingLink(draft.location_url)?"Reunião online: o cliente recebe o botão Entrar na reunião ao marcar e no lembrete.":"Atende online? Cole aqui o link fixo da sua sala do Meet, Zoom ou Teams."}</span>}</label>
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
              {!members.length && !(batch && table) && <label className="block font-medium">{table?"Lugares da mesa":"Vagas simultâneas"}<input className={field} type="number" inputMode="numeric" min={1} max={100} value={draft.capacity} onChange={e=>update({capacity:e.target.value})}/></label>}
              <label className="block font-medium">{table?"Tempo para arrumar a mesa depois (min)":"Deslocamento ou preparo depois (min)"}<input className={field} type="number" inputMode="numeric" min={0} max={480} value={draft.buffer_minutes} onChange={e=>update({buffer_minutes:e.target.value})}/></label>
              <label className="block font-medium">Antecedência mínima do cliente<select className={field} value={draft.min_notice_minutes} onChange={e=>update({min_notice_minutes:Number(e.target.value)})}>
                {(notices.some(([n])=>n===draft.min_notice_minutes)?notices:[...notices,[draft.min_notice_minutes??0,`${draft.min_notice_minutes} minutos`] as [number,string]]).map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></label>
            </div>
            {duration>=5 && duration<=720 && <div className="rounded-xl bg-blue-50 p-4 text-blue-950">
              <p className="text-xs font-semibold">Como fica</p>
              <p className="my-1 text-base font-semibold">Reserva às {example(0)}: {table?"mesa ocupada":"horário ocupado"} até {example(duration)}{Number(draft.buffer_minutes)>0?`, livre de novo às ${example(duration+Number(draft.buffer_minutes))}`:""}</p>
              <p>O tempo conta a partir do horário reservado, não da hora do pedido. {table?"As outras mesas continuam livres.":members.length || Number(draft.capacity)===1?"O horário fica ocupado no site, no WhatsApp e no painel.":"Outras pessoas podem reservar ao mesmo tempo, até preencher as vagas."}</p>
            </div>}
            {!table && !members.length && <p className="text-sm text-slate-600">Para reuniões individuais, deixe uma vaga. Use o mesmo nome do profissional nos serviços que compartilham os horários.</p>}
          </>}
          {step===2 && <>
            <h3 className={heading}>Quando você atende?</h3>
            <p className="text-slate-600">{agendaTimezoneLabel(settings.timezone)} · Escolha um período para limitar as datas ou repita toda semana. Os turnos se somam.</p>
              <AgendaHoursEditor value={draft.weekly_hours} duration={Number(draft.duration_minutes)} onChange={weekly_hours=>update({weekly_hours})}/>
              <Holidays today={today} closed={!!draft.closed_on_holidays} open={draft.open_holidays??[]} onChange={update}/>
              {!showHolidays && !draft.blocked_dates.length ? <div><button className="text-sm font-medium text-blue-700" type="button" onClick={()=>setShowHolidays(true)}>Adicionar outra folga ou feriado da cidade</button></div> :
              <div className="flex items-end gap-2"><label className="min-w-0 flex-1 font-medium">Data sem atendimento<input type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
                <button type="button" className={button} disabled={!date||draft.blocked_dates.length>=366} onClick={()=>{update({blocked_dates:Array.from(new Set([...draft.blocked_dates,date])).sort()});setDate("");}}>Adicionar</button></div>}
              <div className="flex flex-wrap gap-2">{draft.blocked_dates.map(day=><button type="button" key={day} className={button} onClick={()=>update({blocked_dates:draft.blocked_dates.filter(d=>d!==day)})}>{day.split("-").reverse().join("/")} ×</button>)}</div>

          </>}
          {step===3 && <>
              <h3 className={heading}>Confira antes de salvar</h3>
              <div className="space-y-1 break-words rounded-xl border border-slate-200 p-3">
                <b>{draft.service_name}</b>
                <p>{members.length?`${members.length} ${table?"mesas":"cadastros"}`:batch && table?`${tables?.total} ${tables?.total===1?"mesa":"mesas"}, ${tables?.seats} lugares`:people.join(", ")+(table?` · ${draft.capacity} lugares`:"")}</p>
                <p>{draft.duration_minutes} min{Number(draft.buffer_minutes)>0?` · ${draft.buffer_minutes} min de intervalo`:""}{!table && !members.length?` · ${draft.capacity} ${draft.capacity==="1"?"vaga":"vagas"}`:""}{!table && draft.shared_space?" · "+draft.shared_space:""}{draft.min_notice_minutes?` · antecedência de ${notices.find(([n])=>n===draft.min_notice_minutes)?.[1]??draft.min_notice_minutes+" minutos"}`:""}</p>
                {draft.weekly_hours.map((h,i)=><p key={i}>{periodLabel(h)} · {h.days.length===7?"Todos os dias":h.days.map(n=>week[n-1]).join(", ")} · {h.start} às {h.end}{h.end<h.start?" do dia seguinte":""}</p>)}
                <p>Feriados nacionais: {draft.closed_on_holidays?"fechado"+(draft.open_holidays?.some(d=>d>=today)?", menos "+draft.open_holidays.filter(d=>d>=today).map(d=>holidayName(d)).join(", "):""):"aberto"}</p>
                {!!draft.blocked_dates.length && <p>Folgas: {draft.blocked_dates.map(d=>d.split("-").reverse().join("/")).join(", ")}</p>}
              </div>
              {first && originalChoice==="auto" && agentSelect}
            {!first && <p className="text-sm text-slate-600">{settings.whatsapp_enabled===false?"Equipe pelo painel, sem avisos pelo WhatsApp.":"WhatsApp · "+(team.options.find(a=>a.id===settings.booking_agent_id)?.name??"Atendentes dos canais atuais")}</p>}

              {!(first && activating) && <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="size-4" checked={draft.enabled} onChange={e=>update({enabled:e.target.checked})}/>Aceitar novas reservas ao salvar</label>}
              <p className="text-xs text-slate-600">Compromissos existentes não serão remarcados automaticamente.</p>

            {first && <p className="text-xs text-slate-600">{activating?"Ao salvar, a agenda é ativada. Em seguida, escolha as opções da loja e dos avisos.":"Depois de salvar, escolha as opções da loja e dos avisos."}</p>}
          </>}
        </div>}
      </div>
      <div className="shrink-0 border-t border-slate-200 px-4 py-3 sm:px-7">
        {!question && (warning||error) && <p role="alert" className="mb-2 text-sm text-rose-700">{warning||error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          {guided && step<4 ? <>
            <button type="button" className={button} disabled={saving} onClick={()=>step?go("edit",step-1):first?onClose():go("list")}>{step?"Voltar":"Cancelar"}</button>
            <button type="button" className={primary} disabled={saving} onClick={next}>{saving?"Salvando…":step<3?"Continuar":first && activating?"Salvar e ativar":draft.enabled?"Salvar horários":"Salvar pausado"}</button>
          </> : guided && step===4 ? <>
            <button type="button" className={button} disabled={saving} onClick={()=>{
              go("list");
            }}>Voltar</button>
            <button key="save-store" className={primary} type="submit" form="agenda-store-options" disabled={saving}>{saving?"Salvando…":"Salvar e continuar"}</button>
          </> : <>
              {guided?<button type="button" className={button} disabled={saving} onClick={()=>go("edit",4)}>Voltar à loja</button>:<span className="text-xs text-slate-600">{agendaTimezoneLabel(settings.timezone)}</span>}
              {activating ? <div className="flex gap-2"><button type="button" className={button} disabled={saving} onClick={onClose}>Agora não</button>
                <button type="button" className={primary} disabled={saving || !resources.some(r=>r.enabled && r.weekly_hours.length)} onClick={async()=>{if(await action({action:"set_enabled",enabled:true}))onClose();}}>{saving?"Ativando…":"Ativar agenda"}</button></div>
              : <button type="button" className={primary} disabled={saving} onClick={onClose}>Concluir</button>}
            </>}
        </div>
      </div>
    </div>
  </DialogFrame>
  {question && <ConfirmErase question={question} saving={saving} error={error} onClose={()=>setQuestion(null)}/>}
  </>;
}
