"use client";
import { useEffect, useRef, useState,type ReactNode } from "react";
import type {CampaignEditSnapshot} from "@/lib/meta/whatsapp-campaigns";
import {campaignAttempts} from "@/lib/meta/campaign-groups";
import {CampaignResultSummary,CampaignRecoveryHistory} from "./meta-campaign-results";
import {CampaignCreationGate,CampaignQueueReview} from "./meta-campaign-queue";
import {campaignPollLabel} from "@/lib/meta/campaign-polling";
import {CampaignDialog, CampaignLiveProgress} from "./meta-campaign-dialog";
import {CampaignPersonalization} from "./meta-campaign-personalization";
import {defaultCampaignParameters,campaignPreviewParameters,resolveCampaignParameters,isRecipientName,type CampaignParameter} from "@/lib/meta/campaign-personalization";
import {campaignContacts,type CampaignContact} from "@/lib/meta/campaign-contacts";
import {ContactListPicker} from './meta-contact-lists';
import type {ContactList} from '@/lib/meta/contact-list-policy';
import {localCampaignDate, localScheduleToIso} from "@/lib/meta/campaign-schedule";
import {
  Pencil,
  Plus,
  Pause,
  Download,
  CalendarClock,
  Users,
  Send,
  CheckCheck,
  AlertCircle,
  LoaderCircle,
  Activity,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  templateParameters,
  variableCount,
  type OfficialTemplate,
} from "@/lib/meta/whatsapp-workspace-policy";
import {
  OfficialTemplatePreview,
} from "./meta-whatsapp-models";
import {
  type Campaign,
  type Sender,
  officialField as field,
  officialPrimary as primary,
  officialSecondary as secondary,
  officialStatus,
} from "./meta-whatsapp-types";
export type CampaignBrowse = {q:string;status:string;page:number};
type Props = {
  voiceOrg?:string;
  capacity?:import("@/lib/meta/account-capacity-policy").AccountCapacity[];
  capacityError?:string;
  onEditLoad?:(id:string)=>Promise<CampaignEditSnapshot>;
  onUpdate?:(body:Record<string,unknown>)=>Promise<{id:string}>;
  queueUrl?:(sender:string,campaign?:string)=>string;
  capacityNotice?:ReactNode;
  recoveryUrl?:(id:string)=>string;
  onRecover?:(id:string,key:string)=>Promise<{id:string}>;
  browse?:CampaignBrowse;
  pageInfo?:{total:number;page:number;pageSize:number};
  onBrowse?:(value:CampaignBrowse)=>void;
  onRefresh?:()=>Promise<void>;
  listsEndpoint?:string;
  updatedAt?:number;
  pollDelay?:number|null;
  refreshError?:string;
  billingUrl: (campaignId: string) => string;
  campaigns: Campaign[];
  senders: Sender[];
  sender: string;
  templates: OfficialTemplate[];
  busy: boolean;
  createOpen: boolean;
  setCreateOpen: (v: boolean) => void;
  onSender: (v: string) => void;
  onPrepare: (body: Record<string, unknown>) => Promise<{id: string} | void>;
  onAction: (id: string, action: string, accepted?: boolean, queueAccepted?:boolean,reviewedVersion?:string) => Promise<void>;
  onExport: (id: string) => Promise<void>;
};
export function OfficialCampaignPanel(p: Props) {
  const [sdrMessage,setSdrMessage]=useState("");
  const [editing,setEditing]=useState<CampaignEditSnapshot|null>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const [localBrowse,setLocalBrowse]=useState<CampaignBrowse>({q:"",status:"",page:1});
  const browse=p.browse??localBrowse;
  const changeBrowse=(value:Partial<CampaignBrowse>)=>(p.onBrowse??setLocalBrowse)({...browse,page:1,...value});
  const localMatches=p.campaigns.filter(c=>(!browse.q||`${c.name} ${c.template_name}`.toLocaleLowerCase().includes(browse.q.toLocaleLowerCase()))&&(!browse.status||(browse.status==="queued"?c.status==="running"&&!!c.queue_entered_at&&!c.queue_started_at&&Date.parse(c.scheduled_at)<=Date.now():c.status===browse.status)));
  const total=p.pageInfo?.total??localMatches.length,pageSize=p.pageInfo?.pageSize??12;
  const pages=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(p.pageInfo?.page??browse.page,pages);
  const visibleCampaigns=p.onBrowse?p.campaigns:localMatches.slice((page-1)*pageSize,page*pageSize);
  const [name, setName] = useState(""),
    [phones, setPhones] = useState(""),
    [model, setModel] = useState(""),
    [parameters, setParameters] = useState<CampaignParameter[]>([]),
    [consent, setConsent] = useState(false),
    [consentNote, setConsentNote] = useState(""),
    [sendWhen, setSendWhen] = useState<"now" | "later" | "draft">("now"),
    [scheduleDay, setScheduleDay] = useState(""),
    [scheduleTime, setScheduleTime] = useState("09:00"),
    [review, setReview] = useState<string | null>(null),
    [costAccepted, setCostAccepted] = useState(false);
  const [creationChoice,setCreationChoice]=useState<"check"|"ready"|"draft"|"later">("check");
  useEffect(()=>{if(!p.createOpen){const t=setTimeout(()=>setCreationChoice("check"),0);return()=>clearTimeout(t);}},[p.createOpen]);
  const [previewIndex,setPreviewIndex]=useState(0);
  const [personalizationError,setPersonalizationError]=useState("");
  const [audienceMode,setAudienceMode]=useState<'list'|'manual'|'saved'>('list');
  const [audience,setAudience]=useState<ContactList|null>(null);
  const [scheduleError,setScheduleError]=useState("");
  const [clock,setClock]=useState(0);
  const [timeZone,setTimeZone]=useState("");
  const [tracking,setTracking]=useState<string|null>(null);
  const [recovery,setRecovery]=useState<{id:string;name:string;key:string;eligible?:number;excluded?:number;error?:string}|null>(null);
  const [recoveryBusy,setRecoveryBusy]=useState(false);
  const recoveryRequest=useRef(0);
  const openRecovery=async(c:Campaign)=>{
    const request=++recoveryRequest.current;
    setRecovery({id:c.id,name:c.name,key:crypto.randomUUID()});
    try{
      const response=await fetch(p.recoveryUrl!(c.id));const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Não foi possível conferir as falhas.");
      if(request===recoveryRequest.current)setRecovery(value=>value?.id===c.id?{...value,eligible:data.eligible,excluded:data.excluded}:value);
    }catch(error){if(request===recoveryRequest.current)setRecovery(value=>value?{...value,error:error instanceof Error?error.message:"Falha ao conferir."}:value);}
  };
  const prepareRecovery=async()=>{
    if(!recovery?.eligible||!p.onRecover||recoveryBusy||operationLock.current)return;
    operationLock.current=true;setRecoveryBusy(true);
    try{const result=await p.onRecover(recovery.id,recovery.key);setReview(result.id);setCostAccepted(false);setRecovery(null);}
    catch(error){setRecovery(value=>value?{...value,error:error instanceof Error?error.message:"Falha ao preparar recuperação."}:value);}
    finally{operationLock.current=false;setRecoveryBusy(false);}
  };
  const [operation,setOperation]=useState<"prepare"|"start"|"edit"|null>(null);
  const operationLock=useRef(false);
  const [actionError,setActionError]=useState("");
  useEffect(()=>{
    // Resolve the device clock after hydration; the server's timezone is irrelevant.
    const initial=setTimeout(()=>{setClock(Date.now());setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);},0);
    const timer=setInterval(()=>setClock(Date.now()),1000);
    return ()=>{clearTimeout(initial);clearInterval(timer);};
  },[]);

  const dateLabel=(value:string)=>new Date(value).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"});
  const future=(c:Campaign)=>!!clock && new Date(c.scheduled_at).getTime()>clock;
  let schedulePreview="";
  if(sendWhen==="later" && scheduleDay && scheduleTime && clock){
    try {schedulePreview=dateLabel(localScheduleToIso(scheduleDay,scheduleTime,clock));}catch{}
  }
  const key = useRef<string | null>(null);
  const changed = () => {
    key.current = null;
  };
  const editTemplate=editing?.sender===p.sender?editing.template:null;
  const availableTemplates=editTemplate&&!p.templates.some(t=>t.id===editTemplate.id)?[...p.templates,editTemplate]:p.templates;
  const selected = availableTemplates.find((t) => t.id === model);
  let contacts:CampaignContact[]=[],contactsError="";
  if(audienceMode==='saved')contacts=editing?.contacts??[];
  else if(audienceMode==='list')contacts=audience?.contacts||[];
  else try {contacts=campaignContacts(phones);}catch(error){if(phones.trim())contactsError=(error as Error).message;}
  const count=contacts.length;
  const previewContact=contacts[Math.min(previewIndex,Math.max(0,count-1))];
  const missingNames=contacts.filter(c=>!c.name).length;
  const needsNames=parameters.some(p=>isRecipientName(p)&&!p.fallback.trim());
  const attempts = campaignAttempts(p.campaigns);
  const reviewing = attempts.find((c) => c.id === review);
  useEffect(()=>{const timer=setTimeout(()=>setCostAccepted(false),0);return()=>clearTimeout(timer);},[reviewing?.updated_at]);
  const reviewCooling = !!reviewing?.retry_after && Date.parse(reviewing.retry_after)>clock;
  const tracked = attempts.find((c) => c.id === tracking);
  useEffect(()=>{
    if(!reviewing?.auto_resume)return;
    const timer=setTimeout(()=>{setTracking(reviewing.id);setReview(null);},0);
    return ()=>clearTimeout(timer);
  },[reviewing?.auto_resume,reviewing?.id]);
  const working = p.busy || operation !== null;
  const startCampaign = async () => {
    if (!reviewing || !costAccepted || reviewCooling || working || operationLock.current) return;
    operationLock.current = true; setOperation("start"); setActionError("");
    try { await p.onAction(reviewing.id,"start",true,!!p.queueUrl,reviewing.updated_at); setTracking(reviewing.id); setReview(null); }
    catch(error) { setActionError(error instanceof Error ? error.message : "Não foi possível confirmar. Tente novamente."); }
    finally { operationLock.current = false; setOperation(null); }
  };
  const clearEditor=()=>{
    setEditing(null);setName("");setPhones("");setModel("");setParameters([]);setAudience(null);setAudienceMode('list');
    setConsent(false);setConsentNote("");setSendWhen('now');setScheduleDay("");setScheduleTime('09:00');
    setPersonalizationError("");setScheduleError("");key.current=null;setPreviewIndex(0);
  };
  const editable=(c:Campaign)=>!c.recovery_parent_id&&(c.status==='draft'||c.status==='running'&&future(c)&&!c.queue_started_at);
  const openEdit=async(c:Campaign)=>{
    if(!p.onEditLoad||working||operationLock.current)return;
    operationLock.current=true;setOperation('edit');setActionError("");
    try{
      const draft=await p.onEditLoad(c.id);
      clearEditor();setEditing(draft);setName(draft.name);p.onSender(draft.sender);setModel(draft.template.id);
      setParameters(draft.parameters);setConsentNote(draft.consentNote);setConsent(true);setAudienceMode('saved');
      const date=new Date(draft.scheduledAt),later=date.getTime()>Date.now();
      setSendWhen(later?'later':'now');setScheduleDay(localCampaignDate(date));setScheduleTime(`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`);
      setCreationChoice('ready');setCostAccepted(false);setReview(null);p.setCreateOpen(true);
      requestAnimationFrame(()=>{formRef.current?.scrollIntoView({block:'start',behavior:'smooth'});formRef.current?.querySelector('input')?.focus({preventScroll:true});});
    }catch(error){setActionError(error instanceof Error?error.message:'Não foi possível abrir a edição.');}
    finally{operationLock.current=false;setOperation(null);}
  };
  const supported = availableTemplates.filter((t) => {
    try {
      templateParameters(
        t,
        Array.from(
          {
            length: variableCount(
              t.components.find((c) => c.type === "BODY")?.text ?? "",
            ),
          },
          () => "exemplo",
        ),
      );
      return t.status === "APPROVED" && t.category !== "AUTHENTICATION";
    } catch {
      return false;
    }
  });
  return (
    <div className="space-y-5 p-5 lg:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 basis-full lg:basis-0 lg:flex-1">
          <h2 className="text-xl font-bold text-slate-900">
            Campanhas oficiais
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Escolha o número, o público e um modelo aprovado. Revise antes de
            enviar agora ou programar. Você pode agendar várias campanhas.
          </p>
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto">
          {p.capacityNotice}
          <button className={primary} disabled={working} onClick={() => {clearEditor();p.setCreateOpen(true);}}>
            <Plus size={17} /> Nova campanha
          </button>
        </div>
      </div>
      {actionError&&!reviewing&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
      {p.createOpen&&!editing&&p.queueUrl&&p.sender&&creationChoice==="check"&&<CampaignCreationGate key={p.sender} url={p.queueUrl(p.sender)} onClose={()=>p.setCreateOpen(false)} onChoose={mode=>{setCreationChoice(mode);setSendWhen(mode==='ready'?'now':mode);}}/>}
      {p.createOpen && (editing || !p.queueUrl||!p.sender||creationChoice!=="check") && (
        <form ref={formRef}
          className="grid min-w-0 grid-cols-1 gap-6 rounded-2xl border border-blue-100 bg-blue-50/30 p-3 sm:p-5 lg:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (working || operationLock.current) return;
            let scheduledAt: string | null = null;
            try {
              scheduledAt=sendWhen==="later"?localScheduleToIso(scheduleDay,scheduleTime):null;
              setScheduleError("");
            } catch(error) {setScheduleError((error as Error).message);return;}
            try {
              if(!selected)throw new Error("Escolha um modelo aprovado.");
              if(!contacts.length)throw new Error('Escolha uma lista ou digite os contatos.');
              for(const contact of contacts)templateParameters(selected,resolveCampaignParameters(parameters,contact.name));
              setPersonalizationError("");
            } catch(error) {setPersonalizationError((error as Error).message);return;}
            key.current ??= crypto.randomUUID();
            operationLock.current = true; setOperation("prepare"); setActionError("");
            void (editing?p.onUpdate!:p.onPrepare)({
                ...(editing?{id:editing.id,expectedUpdatedAt:editing.updatedAt,keepAudience:audienceMode==='saved'}:{}),
                name,
                ...(audienceMode==='list'?{listId:audience?.id,listRevision:audience?.revision}:audienceMode==='manual'?{phones}:{}),
                sender: p.sender,
                templateName: selected?.name,
                language: selected?.language,
                parameters,
                consent,
                consentNote,
                scheduledAt,
                requestKey: key.current,
              })
              .then((result) => {
                p.setCreateOpen(false);
                key.current = null;
                if(result?.id&&(editing||sendWhen!=="draft")){setReview(result.id);setCostAccepted(false);}
                setEditing(null);setAudienceMode('list');
                setName("");setPhones("");setModel("");setParameters([]);
                setAudience(null);setPreviewIndex(0);
                setConsent(false);setConsentNote("");setSendWhen("now");setScheduleDay("");setScheduleTime("09:00");
              })
              .catch(error => setPersonalizationError(error instanceof Error?error.message:"Não foi possível preparar a campanha. Revise os dados."))
              .finally(() => {operationLock.current=false;setOperation(null);});
          }}
        >
          <div className="min-w-0 space-y-3">
            <h3 className="font-semibold text-slate-900">{editing?"Editar campanha":"Preparar campanha"}</h3>
            {editing&&<p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">{editing.status==='running'?"A programação atual continua ativa até você salvar. Ao salvar, ela volta à revisão e precisa de nova confirmação.":"Ajuste os dados e salve para revisar novamente. Salvar não inicia nem agenda os envios."}</p>}
            <label className="block text-xs text-slate-600">
              Nome da campanha
              <input
                className={`${field} mt-1`}
                maxLength={120}
                value={name}
                onChange={(e) => {
                  changed();
                  setName(e.target.value);
                }}
                placeholder="Novidades de outubro"
                required
              />
            </label>
            <label className="block text-xs text-slate-600">
              Número remetente
              <select
                className={`${field} mt-1`}
                value={p.sender}
                onChange={(e) => {
                  changed();
                  p.onSender(e.target.value);
                  setCreationChoice(editing?"ready":"check");
                  setModel("");
                  setParameters([]);
                }}
                required
              >
                <option value="">Selecione um número</option>
                {p.senders
                  .filter((s) => s.status === "connected")
                  .map((s) => (
                    <option key={s.phone_number_id} value={s.phone_number_id}>
                      {s.label || s.verified_name} · {s.display_phone}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-xs text-slate-600">
              Modelo aprovado
              <select
                className={`${field} mt-1`}
                value={model}
                onChange={(e) => {
                  changed();
                  setModel(e.target.value);
                  setParameters(defaultCampaignParameters(p.templates.find(t=>t.id===e.target.value)?.components.find(c=>c.type==="BODY")?.text||""));
                }}
                required
              >
                <option value="">Selecione um modelo</option>
                {supported.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.language}
                  </option>
                ))}
              </select>
            </label>
            <CampaignPersonalization parameters={parameters} onChange={values=>{changed();setParameters(values);setPersonalizationError("");}}/>
            {needsNames&&missingNames>0&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{missingNames} contato(s) sem nome. Complete a lista ou preencha o texto alternativo acima antes de revisar.</p>}
            {personalizationError&&<p role="alert" className="text-sm text-red-700">{personalizationError}</p>}
            <fieldset className="min-w-0 space-y-3 rounded-xl border border-blue-100 bg-white p-4">
              <legend className="px-1 text-sm font-semibold text-slate-900">Quando enviar?</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {([{value:"now",label:"Após confirmar",Icon:Send},{value:"later",label:"Programar data e hora",Icon:CalendarClock},{value:"draft",label:"Somente rascunho",Icon:CalendarClock}] as const).map(({value,label,Icon})=>(
                  <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs ${sendWhen===value?"border-blue-500 bg-blue-50 text-blue-700":"border-slate-200 text-slate-600"}`}>
                    <input disabled={value==="now"&&!!p.queueUrl&&creationChoice!=="ready"} type="radio" name="campaign-send-when" value={value} checked={sendWhen===value} onChange={()=>{changed();setSendWhen(value);setScheduleError("");}} className="accent-blue-600"/>
                    <Icon size={16} className="shrink-0" aria-hidden="true"/>{label}
                  </label>
                ))}
              </div>
              {sendWhen==="later" && <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">Início previsto, sujeito à fila e à capacidade</span>
                  <button type="button" className="min-h-10 rounded-lg px-2 text-xs font-semibold text-blue-600 hover:bg-blue-50" onClick={()=>{const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);changed();setScheduleDay(localCampaignDate(tomorrow));setScheduleError("");}}>Amanhã</button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="min-w-0 text-xs text-slate-600">Data<input type="date" required min={clock?localCampaignDate(new Date(clock)):undefined} max={clock?localCampaignDate(new Date(clock+365*86400000)):undefined} className={`${field} mt-1 min-w-0`} value={scheduleDay} onChange={e=>{changed();setScheduleDay(e.target.value);setScheduleError("");}}/></label>
                  <label className="min-w-0 text-xs text-slate-600">Horário<input type="time" required className={`${field} mt-1 min-w-0`} value={scheduleTime} onChange={e=>{changed();setScheduleTime(e.target.value);setScheduleError("");}}/></label>
                </div>
                <p className="break-words text-xs text-slate-500">Fuso deste dispositivo: <strong>{timeZone||"Carregando…"}</strong>. A data é salva com o fuso correto.</p>
                {schedulePreview&&<p className="rounded-lg bg-blue-50 p-3 text-xs leading-relaxed text-blue-800">Início a partir de <strong>{schedulePreview}</strong>, após confirmar o agendamento. Você poderá fechar o painel.</p>}
              </>}
              {scheduleError&&<p role="alert" className="text-xs text-red-600">{scheduleError}</p>}
              <p className="text-xs leading-relaxed text-slate-500">{sendWhen==="later"?"A fila verifica campanhas a cada minuto. Os envios acontecem aos poucos, conforme a fila e os limites do número.":"A campanha só começa depois da sua revisão e confirmação."}</p>
            </fieldset>
          </div>
          <div className="min-w-0 space-y-3">
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-semibold text-slate-900">Quem vai receber?</legend>
              {p.voiceOrg&&!editing&&<div className="space-y-2 rounded-xl bg-blue-50 p-3 text-xs"><button className={secondary} type="button" disabled={!!phones||!!audience} onClick={async()=>{
                    try{
                     const res=await fetch("/api/dashboard/voice-pilot",{method:"POST",headers:{"Content-Type":"application/json","x-company":p.voiceOrg!},body:JSON.stringify({action:"prospects"})});
                     const d=await res.json();if(!res.ok)throw Error();
                     if(!d.phones.length){setSdrMessage("Nenhum lead quente elegível nos últimos sete dias para o teste.");return;}
                     changed();setAudienceMode("manual");setPhones(d.phones.join("\n"));setConsent(false);setConsentNote("");setSdrMessage("Revise o público e comprove a autorização de contato antes de enviar.")
                    }catch{setSdrMessage("SDR indisponível para esta empresa.")}}}>Leads quentes · piloto SDR</button>
                    <p>Somente o contato de teste. Para convidar, use um modelo aprovado com “Marcar reunião” e “Quero saber mais”. O clique não autoriza uma ligação.</p><p role="status">{sdrMessage}</p></div>}
              {editing&&<button type="button" className={`${secondary} w-full !whitespace-normal justify-start ${audienceMode==='saved'?'border-blue-500 bg-blue-50 text-blue-700':''}`} aria-pressed={audienceMode==='saved'} onClick={()=>{changed();setAudienceMode('saved');}}>Manter os {editing.contacts.length} contatos da campanha</button>}
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Origem do público">
                {([['list','Usar uma lista'],['manual','Digitar contatos']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={audienceMode===value} className={`${secondary} min-h-11 ${audienceMode===value?'border-blue-500 bg-blue-50 text-blue-700':''}`} onClick={()=>{changed();setAudienceMode(value);setPreviewIndex(0);setPersonalizationError('');}}>{label}</button>)}
              </div>
              {audienceMode==='saved'?<p className="rounded-xl bg-blue-50 p-3 text-xs text-blue-800">Público preservado{editing?.listName?` · ${editing.listName}`:''}. Escolha uma lista ou digite contatos somente se quiser substituir este público.</p>:audienceMode==='list'?<ContactListPicker endpoint={p.listsEndpoint} value={audience} onChange={list=>{changed();setAudience(list);setPreviewIndex(0);setPersonalizationError('');}}/>:<>
                <label className="block text-xs text-slate-600">Destinatários · nome e telefone<textarea className={`${field} mt-1 font-mono`} rows={5} maxLength={300000} value={phones} onChange={e=>{changed();setPhones(e.target.value);setPreviewIndex(0);}} placeholder={"nome;telefone\nMaria;5511999990001\nJoão;5521999990002"} required/></label>
                <p className="text-xs text-slate-500">Cole nome e telefone com o cabeçalho acima, ou um telefone por linha. Para guardar e reutilizar, escolha Usar uma lista → Importar nova lista.</p>
                {contactsError&&<p role="alert" className="text-xs text-red-600">{contactsError}</p>}
              </>}
              <p className="text-xs text-slate-500">{count.toLocaleString('pt-BR')} números únicos · máximo 10.000</p>
            </fieldset>
            <label className="flex gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => {
                  changed();
                  setConsent(e.target.checked);
                }}
              />{" "}
              Tenho autorização dos destinatários para receber estas mensagens.
            </label>
            <label className="block text-xs text-slate-600">
              Como essa autorização foi obtida?
              <input
                className={`${field} mt-1`}
                required
                minLength={5}
                maxLength={500}
                value={consentNote}
                onChange={(e) => {
                  changed();
                  setConsentNote(e.target.value);
                }}
                placeholder="Ex.: formulário de inscrição na campanha"
              />
            </label>
            <p className="text-xs text-slate-500">
              Pedidos de saída serão respeitados novamente no momento de cada
              envio. Contatos bloqueados não recebem.
            </p>
            {selected?.media?.ready && <p className="rounded-xl bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">{selected.media.assets.length > 1 ? "As imagens do carrossel serão reutilizadas" : "A imagem do modelo será reutilizada"} automaticamente. Você não precisa anexar novamente nem informar links.</p>}
            {p.templates.some(t => t.status === "APPROVED" && t.category !== "AUTHENTICATION" && t.media && !t.media.ready) && <p className="text-xs text-amber-800">Há modelos aprovados cujas imagens não estão vinculadas à ConnectyHub. Crie-os com imagem no estúdio para habilitar o envio automático.</p>}
            {selected&&count>0&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 p-3 text-xs text-blue-900"><span>Prévia para <strong>{previewContact?.name||"Contato sem nome"}</strong> · final {previewContact?.phone.slice(-4)}<small className="mt-1 block">{Math.min(previewIndex,count-1)+1} de {count} destinatários</small></span><div className="flex gap-2"><button type="button" className={secondary} disabled={!previewIndex} onClick={()=>setPreviewIndex(i=>Math.max(0,Math.min(i,count-1)-1))}>Anterior</button><button type="button" className={secondary} disabled={previewIndex>=count-1} onClick={()=>setPreviewIndex(i=>Math.min(count-1,i+1))}>Próximo</button></div></div>}
            {selected && (
              <OfficialTemplatePreview
                template={selected}
                values={campaignPreviewParameters(parameters,previewContact?.name)}
              />
            )}
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                disabled={working || !selected || !p.sender || !count}
              >
                {editing?"Salvar e revisar":sendWhen==="draft"?"Salvar rascunho":"Revisar campanha"}
              </button>
              <button
                type="button"
                className={secondary}
                disabled={working} onClick={() => {p.setCreateOpen(false);clearEditor();}}
              >
                {editing?"Descartar alterações":"Cancelar"}
              </button>
            </div>
          </div>
        </form>
      )}
      {recovery&&<CampaignDialog title="Recuperar falhas da campanha" size="sm" busy={recoveryBusy} onClose={()=>setRecovery(null)} footer={<button className={primary} disabled={recoveryBusy||!recovery.eligible} onClick={()=>void prepareRecovery()}>{recoveryBusy?"Preparando…":"Preparar recuperação para revisão"}</button>}>
        <p className="font-semibold">{recovery.name}</p>
        {recovery.eligible===undefined&&!recovery.error?<p className="mt-3" role="status">Conferindo os resultados registrados…</p>:<p className="mt-3 text-sm"><strong>{recovery.eligible??0} falhas elegíveis</strong> · {recovery.excluded??0} excluídas desta recuperação.</p>}
        <p className="mt-3 text-sm text-slate-600">Prepara uma recuperação dentro desta campanha, apenas com falhas temporárias confirmadas. Cada contato tem direito a uma única recuperação. Você revisa e confirma antes de qualquer envio.</p>
        <p className="mt-3 text-sm text-slate-600">Entregues, envios sem confirmação, erros permanentes e contatos já recuperados ficam de fora. O código 131049 só é elegível após pelo menos 24 horas. Se a conta continuar sem capacidade, a recuperação aguardará a liberação sem consumir outra tentativa.</p>
        {recovery.error&&<p role="alert" className="mt-3 text-sm text-red-700">{recovery.error}</p>}
      </CampaignDialog>}
      {operation === "edit" && <CampaignDialog title="Abrindo edição" busy onClose={()=>{}}><p role="status">Carregando os dados e os contatos da campanha…</p></CampaignDialog>}
      {operation === "prepare" && <CampaignDialog title={editing?"Salvando alterações":"Preparando sua campanha"} busy onClose={()=>{}}>
        <div className="py-8 text-center" role="status"><LoaderCircle className="mx-auto mb-4 text-blue-600 motion-safe:animate-spin" size={36}/><p className="font-semibold">Conferindo o modelo e os destinatários…</p><p className="mt-2 text-sm text-slate-500">Nenhum envio foi iniciado. Em seguida, você poderá revisar e confirmar.</p></div>
      </CampaignDialog>}
      {review && !reviewing && operation !== "prepare" && operation !== "edit" && <CampaignDialog title="Carregando revisão" onClose={()=>setReview(null)}>
        <p role="status">A campanha foi salva. Aguardando os dados para abrir sua revisão; nenhum envio foi iniciado.</p>
        {p.refreshError && <p role="alert" className="mt-3 text-sm text-amber-800">Não foi possível atualizar agora. Tentando novamente automaticamente.</p>}
      </CampaignDialog>}
      {reviewing && operation !== "prepare" && operation !== "edit" && (
        <CampaignDialog title="Revisão da campanha" busy={operation === "start"} onClose={()=>setReview(null)} footer={<>
          {actionError && <p role="alert" className="mb-3 text-sm text-red-700">{actionError}</p>}
          <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-blue-600" checked={costAccepted} disabled={working} onChange={e=>setCostAccepted(e.target.checked)}/>
            <span>Revisei o número, os destinatários, o modelo e o horário. Autorizo {p.queueUrl?"a entrada na fila da conta, respeitando o horário programado, a campanha anterior e a capacidade disponível":future(reviewing)?"os envios a partir da data programada":reviewing.status === "paused"?"retomar os envios agora":"iniciar os envios agora"} e a cobrança das mensagens entregues. Se o limite da conta for atingido, autorizo aguardar e continuar automaticamente pelos pendentes após a conferência da Meta.</span>
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className={`${primary} min-h-12 flex-1 sm:flex-none sm:min-w-64`} disabled={working || !costAccepted || reviewCooling} onClick={()=>void startCampaign()}>
              {operation === "start" ? <LoaderCircle size={18} className="motion-safe:animate-spin"/> : future(reviewing)?<CalendarClock size={18}/>:<Send size={18}/>}
              {operation === "start" ? "Confirmando…" : future(reviewing)?"Confirmar agendamento":p.queueUrl?"Confirmar entrada na fila":reviewing.status === "paused"?"Confirmar e retomar":"Confirmar e iniciar agora"}
            </button>
            {p.onEditLoad&&p.onUpdate&&editable(reviewing)&&<button className={secondary} disabled={working} onClick={()=>void openEdit(reviewing)}><Pencil size={16}/>Editar campanha</button>}
            <button className={secondary} disabled={working} onClick={()=>setReview(null)}>Voltar</button>
          </div>
          <p className="mt-2 text-xs text-slate-500" role="status">{operation === "start" ? "Registrando sua confirmação. Aguarde, sem fechar esta janela." : reviewCooling ? "Aguarde o intervalo de consultas informado pela Meta antes de retomar." : !costAccepted ? "Marque a confirmação acima para liberar o botão." : "Tudo revisado? Confirme no botão azul."}</p>
        </>}>
          <div className="grid items-start gap-5 md:grid-cols-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-blue-600">{future(reviewing)?"Revise seu agendamento":"Última etapa antes do envio"}</p>
              <h3 className="mt-2 break-words text-lg font-bold">{reviewing.name}</h3>
              <dl className="mt-4 space-y-3 text-sm text-slate-600">
                <div><dt className="font-semibold">Remetente</dt><dd>{p.senders.find(s=>s.phone_number_id === reviewing.phone_number_id)?.display_phone ?? "Desconectado"}</dd></div>
                <div><dt className="font-semibold">Público</dt><dd>{reviewing.total} números únicos{reviewing.contact_list_name?` · Lista: ${reviewing.contact_list_name} (versão ${reviewing.contact_list_revision})`:""}</dd></div>
                <div><dt className="font-semibold">Início</dt><dd>{future(reviewing)?`${dateLabel(reviewing.scheduled_at)} · ${timeZone}`:"Após sua confirmação"}</dd></div>
              </dl>
              <p className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-800">{future(reviewing)?"A campanha só será programada após sua confirmação. Nenhuma mensagem será enviada antes do horário escolhido.":reviewing.status === "paused"?"Campanha pausada. Confira os dados e confirme para retomar os próximos envios.":"Nenhum envio iniciado. Confira a mensagem e confirme abaixo para começar."}</p>
              {reviewing.status === "paused" && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><strong>Motivo da pausa: </strong>{reviewing.pause_reason || "Não registrado nesta campanha antiga."}<br/>{reviewCooling && reviewing.retry_after ? `Nova tentativa a partir de ${dateLabel(reviewing.retry_after)}. ` : ""}{reviewing.counts.pending ?? 0} contatos aguardando retomada. Envios já registrados não serão repetidos.</p>}
              <CampaignBillingNotice url={p.billingUrl(reviewing.id)}/>
              {p.queueUrl&&<CampaignQueueReview key={reviewing.id} url={p.queueUrl(reviewing.phone_number_id,reviewing.id)}/>}
            </div>
            <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="mb-3 text-xs font-semibold text-slate-600">Mensagem que será enviada</p>
              {reviewing.parameters.some(isRecipientName)&&<p className="mb-3 rounded-xl bg-blue-50 p-3 text-xs text-blue-800">Cada pessoa receberá o nome associado ao seu telefone. Na prévia: [nome do contato].</p>}
              <OfficialTemplatePreview template={reviewing.template_snapshot} values={campaignPreviewParameters(reviewing.parameters,"[nome do contato]")}/>
            </div>
          </div>
        </CampaignDialog>
      )}
      {tracking && <CampaignDialog title="Acompanhar campanha" onClose={()=>setTracking(null)} footer={<div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">{tracked?.status === "running"||tracked?.auto_resume?"Você pode fechar esta janela. A campanha continua no servidor.":"Você pode fechar esta janela e consultar os resultados novamente."}</p>{tracked?.status === "paused" && tracked.auto_resume && <button className={secondary} disabled={working} onClick={()=>void p.onAction(tracked.id,"pause").catch(error=>setActionError(error instanceof Error?error.message:"Não foi possível pausar."))}><Pause size={14}/>Pausar retomada</button>}<button className={primary} onClick={()=>setTracking(null)}>Voltar às campanhas</button></div>}>
        {actionError && <p role="alert" className="mb-3 text-sm text-red-700">{actionError}</p>}
        {tracked ? <><h3 className="mb-4 break-words font-bold">{tracked.name}</h3><CampaignLiveProgress accounts={p.capacity} capacityError={p.capacityError} now={clock} campaign={tracked} updatedAt={p.updatedAt} pollDelay={p.pollDelay} error={p.refreshError}/></> : <p role="status">Carregando os dados da campanha…</p>}
      </CampaignDialog>}
      {p.refreshError && !p.campaigns.length && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Não foi possível carregar as campanhas. Tentando novamente automaticamente.</p>}
      <div className="flex flex-wrap items-end gap-3" aria-label="Busca e filtros de campanhas">
        <label className="min-w-0 basis-full text-xs font-medium text-slate-600 sm:flex-1 sm:basis-0">Pesquisar campanhas
          <div className="relative mt-1"><Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400"/><input type="search" maxLength={120} aria-label="Pesquisar campanhas" className={`${field} pl-9`} placeholder="Nome da campanha ou modelo" value={browse.q} onChange={e=>changeBrowse({q:e.target.value})}/></div>
        </label>
        <label className="w-full text-xs font-medium text-slate-600 sm:w-auto">Situação<select aria-label="Situação da campanha" className={`${field} mt-1`} value={browse.status} onChange={e=>changeBrowse({status:e.target.value})}>
          <option value="">Todas as situações</option><option value="draft">Aguardando confirmação</option><option value="scheduled">Programadas</option><option value="running">Em envio</option><option value="queued">Na fila</option><option value="paused">Pausadas</option><option value="completed">Concluídas</option><option value="cancelled">Canceladas</option>
        </select></label>
        {p.onRefresh&&<button className={secondary} onClick={()=>void p.onRefresh?.().catch(()=>{})}><RefreshCw size={15}/>Atualizar</button>}
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
        <p role="status">{total} campanha{total===1?"":"s"}{total?` · exibindo ${(page-1)*pageSize+1}–${Math.min(page*pageSize,total)}`:""}</p>
        <p>{p.refreshError?"Atualização indisponível. Exibindo os últimos dados recebidos.":campaignPollLabel(p.pollDelay??null)}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label="Campanhas">
        {visibleCampaigns.map((c) => (
          <article
            key={c.id}
            className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="min-w-0">
              <div>
                <div className="flex flex-col items-start gap-2">
                  <h3 className="break-words text-sm font-bold text-slate-900">{c.name}</h3>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                    {c.recoveries?.length?"Envio inicial · ":""}{c.status==="draft"?"Aguardando confirmação":c.status==="paused"&&c.auto_resume?"Retomada automática":c.status==="running"&&future(c)?"Programada":c.status==="running"&&c.queue_entered_at&&!c.queue_started_at?"Na fila":officialStatus[c.status] || c.status}
                  </span>
                </div>
                <p className="mt-2 break-words text-[11px] leading-relaxed text-slate-500">
                  {p.senders.find(
                    (s) => s.phone_number_id === c.phone_number_id,
                  )?.display_phone ?? c.phone_number_id}{" "}
                  · {c.template_name} ·{" "}
                  {dateLabel(c.scheduled_at)}
                </p>
                {c.status==="running"&&future(c)&&<p className="mt-2 flex items-center gap-1.5 text-xs text-blue-700"><CalendarClock size={14}/>Aguardando horário, fila e capacidade. Você pode fechar o painel.</p>}
                {c.status==="draft"&&<p className="mt-2 text-xs text-blue-700">Nenhum envio iniciado. Revise e confirme {future(c)?"o agendamento":"para começar"} no botão azul.</p>}
              </div>

            </div>
            {c.status !== "draft" && !c.recoveries?.length && ["running","paused"].includes(c.status) && <div className="mt-3"><CampaignLiveProgress accounts={p.capacity} capacityError={p.capacityError} now={clock} campaign={c} updatedAt={p.updatedAt} pollDelay={p.pollDelay} error={p.refreshError} compact/></div>}
            <CampaignResultSummary campaign={c}/>
            <CampaignRecoveryHistory campaign={c} busy={working}
              onReview={id=>{setActionError("");setReview(id);setCostAccepted(false);void p.onRefresh?.().catch(()=>{});}}
              onTrack={id=>{setActionError("");setTracking(id);void p.onRefresh?.().catch(()=>{});}}
              onAction={(id,action)=>void p.onAction(id,action).catch(error=>setActionError(error instanceof Error?error.message:"Não foi possível alterar a recuperação."))}
              onExport={id=>void p.onExport(id).catch(()=>{})}/>
            {(c.counts.uncertain ?? 0) > 0 && (
              <p className="mt-3 text-xs text-amber-700">
                Há envios sem confirmação conclusiva. Eles não serão repetidos
                automaticamente.
              </p>
            )}
              <div className="mt-auto flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {["draft", "paused"].includes(c.status) && !c.auto_resume && (
                  <button
                    className={`${primary} !px-3 !py-2 !text-xs`}
                    disabled={working}
                    onClick={() => {
                      setActionError("");
                      void p.onRefresh?.().catch(()=>{});
                      setReview(c.id);
                      setCostAccepted(false);
                    }}
                  >
                    <Send size={17} /> {c.status === "paused" ? "Revisar e retomar" : future(c)?"Revisar agendamento":"Revisar e enviar"}
                  </button>
                )}
                {p.onEditLoad&&p.onUpdate&&editable(c)&&<button className={`${secondary} !px-3 !py-2 !text-xs`} disabled={working} onClick={()=>void openEdit(c)}><Pencil size={15}/>Editar campanha</button>}
                {p.onRecover&&p.recoveryUrl&&["completed","paused"].includes(c.status)&&!c.recovery_parent_id&&(c.summary?(c.summary.recovery_eligible>0):(c.counts.failed??0)>0)&&<button className={`${secondary} !px-3 !py-2 !text-xs`} disabled={working} onClick={()=>void openRecovery(c)}><RefreshCw size={14}/>Recuperar falhas</button>}
                {c.status !== "draft" && <button className={`${primary} !px-3 !py-2 !text-xs`} onClick={()=>{setActionError("");void p.onRefresh?.().catch(()=>{});setTracking(c.id);}}><Activity size={16}/>{c.recoveries?.length?"Ver envio inicial":"Acompanhar envios"}</button>}
                {(c.status === "running" || (c.status === "paused" && c.auto_resume)) && (
                  <button
                    className={`${secondary} !px-3 !py-2 !text-xs`}
                    disabled={p.busy}
                    onClick={() =>
                      void p.onAction(c.id, "pause").catch(() => {})
                    }
                  >
                    <Pause size={14} /> {c.auto_resume?"Pausar retomada":"Pausar"}
                  </button>
                )}
                {["draft", "paused", "running"].includes(c.status) && (
                  <button
                    className={`${secondary} !px-3 !py-2 !text-xs`}
                    disabled={p.busy}
                    onClick={() =>
                      void p.onAction(c.id, "cancel").catch(() => {})
                    }
                  >
                    Cancelar pendentes
                  </button>
                )}
                <button
                  className={`${secondary} !px-3 !py-2 !text-xs`}
                  onClick={() => void p.onExport(c.id).catch(() => {})}
                >
                  <Download size={14} /> {c.recoveries?.length?"CSV do envio inicial":"Baixar resultados"}
                </button>
              </div>
          </article>
        ))}
      </div>
      {!!total && <nav aria-label="Paginação de campanhas" className="flex items-center justify-between gap-3">
        <button className={secondary} disabled={page<=1} onClick={()=>changeBrowse({page:page-1})}><ChevronLeft size={16}/>Anterior</button>
        <span className="text-xs text-slate-600">Página {page} de {pages}</span>
        <button className={secondary} disabled={page>=pages} onClick={()=>changeBrowse({page:page+1})}>Próxima<ChevronRight size={16}/></button>
      </nav>}
      {!total && (browse.q||browse.status) && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-slate-500">Nenhuma campanha encontrada. Altere a pesquisa ou a situação.</p>}
      {!p.campaigns.length && !p.createOpen && !browse.q && !browse.status && (
        <div className="rounded-2xl border border-dashed p-12 text-center">
          <CalendarClock className="mx-auto mb-4 text-blue-500" size={36} />
          <h3 className="font-semibold text-slate-900">
            Sua primeira campanha começa aqui
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Prepare o público, escolha um número conectado e use um modelo
            aprovado pela Meta.
          </p>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Pausar ou cancelar interrompe os próximos envios. Uma mensagem já em
        processamento pode ser concluída. Nenhuma campanha usa o canal conectado
        por QR.
      </p>
    </div>
  );
}
export function OfficialReports({ campaigns, sender="", senders=[] }: { campaigns: Campaign[]; sender?:string; senders?:Sender[] }) {
  const [campaignId,setCampaignId]=useState("");
  const available=campaigns.filter(c=>!sender || sender==="all" || c.phone_number_id===sender);
  const selected=available.some(c=>c.id===campaignId)?campaignId:"";
  const visible=selected?available.filter(c=>c.id===selected):available;
  const sum=(key:string)=>visible.reduce((n,c)=>n+(c.counts[key]||0),0);
  const total=visible.reduce((n,c)=>n+c.total,0),read=sum("read"),delivered=sum("delivered")+read;
  const attention=sum("failed")+sum("uncertain")+sum("skipped");
  const metrics=[{label:"Destinatários",value:total,icon:Users},{label:"Entregues",value:delivered,icon:CheckCheck},{label:"Lidas",value:read,icon:Send},{label:"Precisam de atenção",value:attention,icon:AlertCircle}];
  const parts=[{label:"Lidas",value:read,color:"#315bf5"},{label:"Entregues sem leitura confirmada",value:sum("delivered"),color:"#84a6ff"},{label:"Precisam de atenção",value:attention,color:"#f5b34c"},{label:"Outros estados",value:Math.max(0,total-delivered-attention),color:"#e2e8f0"}];
  let degrees=0; const gradient=parts.map(p=>{const start=degrees;degrees+=total?p.value/total*360:0;return `${p.color} ${start}deg ${degrees}deg`;}).join(",");
  return <div className="space-y-5 p-5 lg:p-7">
    <div><h2 className="text-xl font-bold">Resultados das campanhas</h2><p className="mt-1 text-sm text-slate-500">{visible.length} campanhas no recorte. Recibos reais da Meta; até as últimas 50 campanhas da empresa.</p></div>
    <label className="block max-w-md text-sm">Campanha<select className={`${field} mt-2`} value={selected} onChange={e=>setCampaignId(e.target.value)}><option value="">Todas do número selecionado</option>{available.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(m=><div key={m.label} className="rounded-xl border border-blue-100 p-4"><m.icon size={18} className="mb-2 text-blue-600"/><p className="text-xs text-slate-500">{m.label}</p><strong className="text-2xl">{m.value.toLocaleString("pt-BR")}</strong></div>)}</div>
    {!total?<p className="rounded-xl bg-blue-50 p-5 text-sm text-slate-600">Os gráficos aparecem quando houver destinatários em campanhas. Nenhum resultado é simulado.</p>:<div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-xl border border-slate-200 p-4" aria-label="Gráfico de barras de entrega"><h3 className="mb-4 text-sm font-semibold">Entrega e leitura</h3>{metrics.slice(1).map(m=><div key={m.label} className="mb-4"><div className="mb-1 flex justify-between text-xs"><span>{m.label}</span><span>{m.value} · {(m.value/total*100).toFixed(1)}%</span></div><div className="h-3 rounded-full bg-blue-50"><div className="h-full rounded-full bg-blue-600" style={{width:`${Math.min(100,m.value/total*100)}%`}}/></div></div>)}<p className="text-xs text-slate-500">Percentuais sobre destinatários. Lidas também estão incluídas em Entregues.</p></section>
      <section className="rounded-xl border border-slate-200 p-4" aria-label="Distribuição dos estados"><h3 className="mb-4 text-sm font-semibold">Situação dos destinatários</h3><div className="flex flex-wrap items-center gap-5"><div aria-hidden className="grid size-32 shrink-0 place-items-center rounded-full" style={{background:`conic-gradient(${gradient})`}}><div className="grid size-20 place-items-center rounded-full bg-white text-sm font-semibold">{total}</div></div><ul className="min-w-0 space-y-2 text-xs">{parts.map(p=><li key={p.label} className="flex items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{background:p.color}}/>{p.label}: {p.value}</li>)}</ul></div></section>
    </div>}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="mb-3 text-left font-semibold">Comparação por campanha e número</caption><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">Campanha / número</th><th className="p-2">Público</th><th className="p-2">Entregues</th><th className="p-2">Lidas</th></tr></thead><tbody>{visible.map(c=><tr key={c.id} className="border-b border-slate-100"><td className="p-2"><strong className="block">{c.name}</strong><small>{senders.find(s=>s.phone_number_id===c.phone_number_id)?.display_phone||c.phone_number_id}</small></td><td className="p-2">{c.total}</td><td className="p-2">{(c.counts.delivered||0)+(c.counts.read||0)}</td><td className="p-2">{c.counts.read||0}</td></tr>)}</tbody></table></div>
    <p className="text-xs text-slate-500">Sem recibo de leitura não significa que a mensagem não foi vista. Não medimos visualizações individuais das imagens. Baixe o resultado de cada destinatário em Campanhas.</p>
    <div className="rounded-xl bg-slate-50 p-4 text-sm"><div className="font-medium">O que este relatório mede?</div><p className="mt-3 text-slate-600">Entregas e leituras de campanhas, além das respostas de pesquisas e listas abaixo. A contagem por botão, os acessos aos links e os atendimentos do agente ainda não estão consolidados aqui. IP, localização e navegação em sites externos não são coletados por este relatório.</p></div>
  </div>;
}

type CampaignBilling =
  | { billedBy: "customer_meta" }
  | { billedBy: "connectyhub"; category: string; recipients: number; unitPriceBrl: number | null; estimateBrl: number | null; availableBrl: number; debtBrl: number };
const brl = (value: number, precise = false) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: precise ? 4 : 2 });
const categoryLabel: Record<string, string> = { marketing: "Marketing", utility: "Utilidade", authentication: "Autenticação" };

// Shows who pays Meta for this sender and, when billed by ConnectyHub, the maximum cost.
function CampaignBillingNotice({ url }: { url: string }) {
  const [billing, setBilling] = useState<CampaignBilling | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(url, { cache: "no-store" })
      .then(async (r) => { const v = await r.json(); if (!r.ok) throw new Error(v.error); if (active) setBilling(v); })
      .catch((e) => active && setError(e instanceof Error ? e.message : "Não foi possível calcular o custo."));
    return () => { active = false; };
  }, [url]);
  const queue = " Fila inicial: até 20 destinatários por minuto, sujeita aos limites e à qualidade da conta.";
  if (error) return <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-900">{error}</p>;
  if (!billing) return <p className="mt-4 text-xs text-slate-500">Calculando o custo da campanha…</p>;
  if (billing.billedBy === "customer_meta")
    return <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Este número é cobrado diretamente pela Meta, no método de pagamento da sua conta Meta, conforme categoria e país.{queue}</p>;
  const enough = billing.estimateBrl !== null && billing.debtBrl <= 0 && billing.availableBrl >= billing.estimateBrl;
  return <div className={`mt-4 rounded-xl p-3 text-xs ${enough ? "bg-emerald-50 text-emerald-950" : "bg-rose-50 text-rose-950"}`}>
    <p className="font-semibold">Cobrado no seu saldo do WhatsApp oficial (em reais)</p>
    {billing.unitPriceBrl === null || billing.estimateBrl === null ? <p className="mt-1">Ainda não há tarifa para este tipo de mensagem. Fale com o suporte.</p> : <>
      <p className="mt-1">{billing.recipients} destinatários × {brl(billing.unitPriceBrl, true)} ({categoryLabel[billing.category] ?? billing.category}) = <strong>até {brl(billing.estimateBrl)}</strong></p>
      <p>Saldo disponível: <strong>{brl(billing.availableBrl)}</strong>{billing.debtBrl > 0 ? ` · diferença pendente ${brl(billing.debtBrl)}` : ""}</p>
      <p className="mt-1">Só são cobradas as mensagens entregues e cobradas pela Meta. Mensagens não entregues voltam para o saldo.</p>
      {!enough ? <p className="mt-1 font-semibold">Recarregue em <a className="underline" href="/dashboard/creditos#saldo-whatsapp">Saldo e créditos</a> antes de iniciar.</p> : null}
    </>}
    <p className="mt-1">{queue.trim()}</p>
  </div>;
}
