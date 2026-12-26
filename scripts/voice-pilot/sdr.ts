import type {SupabaseClient} from "@supabase/supabase-js";
import {requestPermission} from "./permission";
import {isVoiceService} from "@/lib/voice-pilot/brief";
import {dayStart,policyFor,permits,callLimit,type Kind} from "@/lib/voice-pilot/policy";
import {allowOutbound,hasCalls,isLive,phoneAllowed,type VoiceControl} from "@/lib/voice-pilot/line-control";
import {isConversationPausedForHuman} from "@/lib/whatsapp/human-intervention";
import {getContractAccess} from "@/lib/billing/contract-access";
import {randomUUID} from "node:crypto";
import {guidedPrompt} from "@/lib/voice-pilot/guided-call-prompt";
import {offerReturn} from "@/lib/voice-pilot/call-request";
import {callContext} from "@/lib/voice-pilot/brief";
import {callReason,outgoingGreeting,type Speaker} from "@/lib/voice-pilot/spoken-agent";
type Binding={organization_id:string;line_id:string};
type Ticket={phone:string;lead:string;chat:string;end:number;kind:"callback"|"commercial"|"requested";event:string;permission:Awaited<ReturnType<typeof requestPermission>>};
const titles:Record<string,string>={incoming:"Ligação recebida",callback:"Retorno por voz",commercial:"Ligação comercial",requested:"Ligação pedida pelo contato",guided:"Ligação pedida pela equipe"};
/** O "pode ligar" vale por um minuto: depois disso a pessoa já guardou o telefone. */
export const confirmedFor=60_000;
export const routeKind=(name:string)=>/^retorno/i.test(name.trim())?"callback":"commercial";
export function scheduler(db:SupabaseClient,key:Binding,only:string|null,who:Speaker,agent:string,read:()=>Promise<VoiceControl|null>,valid:()=>boolean,missed?:()=>Promise<void>){
 const events=()=>db.from("voice_sdr_events");
 let pending=false,asking=false,prepared:Ticket|undefined,lastCheck=0,lastRequest=0,lastReturn=0;
 const finish=async(id:string,result:string,seconds?:number)=>{
  const r=await events().update({result,...(seconds===undefined?{}:{seconds:Math.max(0,Math.min(601,Math.round(seconds)))})}).match({...key,id});
  if(r.error){console.log("Falha ao atualizar atividade de voz");return}
    const {data:activity}=await events().select("lead_id,kind,booking_id").match({...key,id}).maybeSingle();
    if(!activity?.lead_id)return;
    const log=await db.from("intelligence_events").insert({id,organization_id:key.organization_id,scope:"organization",visibility:"organization",source_type:"voice_sdr",source_id:activity.lead_id,event_type:"voice.session",title:titles[activity.kind]??"Ligação",summary:result+(seconds?" · "+seconds+" s":""),tags:["whatsapp","voz"],payload:{lead_id:activity.lead_id,booking_id:activity.booking_id,seconds},occurred_at:new Date().toISOString()});
    if(log.error)console.log("Falha ao registrar atividade de voz no CRM");
 };
 async function limit(c:VoiceControl,k:Kind,end=Infinity){
  // Em produção vale só o tempo de cada ligação, sem teto diário.
  if(isLive(c))return callLimit({...policyFor(c.policy),daily:Infinity},k,c.max_seconds,0,(end-Date.now())/1000);
  const {data,error}=await events().select("seconds,reserved").match(key).gt("reserved",0).gte("created_at",dayStart()).limit(200);
  if(error||!data||data.length>=200)return 0;
  return callLimit(policyFor(c.policy),k,c.max_seconds,data.reduce((n,r)=>n+(r.seconds??r.reserved),0),(Math.min(end,Date.parse(c.expires_at))-Date.now())/1000);
 }
 const allowed=(c:VoiceControl,k:Kind)=>valid()&&hasCalls(c)&&permits(policyFor(c.policy),k)&&allowOutbound(c,only??"qualquer contato",k==="callback");
 /** Contato, agente e contrato permitem falar com esta pessoa agora. */
 const reachable=async(r:{lead_id:string;conversation_id:string;phone:string},ordered=false)=>{
  const [lead,instance]=await Promise.all([
   db.from("leads").select("metadata,status").match({organization_id:key.organization_id,id:r.lead_id,phone_number:r.phone,channel:"whatsapp"}).single(),
   db.from("whatsapp_instances").select("metadata").match({organization_id:key.organization_id,id:key.line_id,status:"connected"}).single()
  ]);
  const m=lead.data?.metadata;
  return !!lead.data&&lead.data.status!=="archived"&&!m?.whatsapp_opt_out&&!m?.opt_out?.requested_at&&instance.data?.metadata?.agent_id===agent&&
   instance.data?.metadata?.behavior_config?.agentEnabled===true&&(ordered||!(await isConversationPausedForHuman(db,r.conversation_id)))&&(await getContractAccess(key.organization_id,db)).allowed;
 };
 // "Me liga" confirmado agora. A reserva é atômica: uma confirmação, uma tentativa.
 async function requested(){
  const requests=()=>db.from("voice_call_requests");
  const recent=()=>new Date(Date.now()-confirmedFor).toISOString();
  const c=await read();
  if(!c||!allowed(c,"requested")||await limit(c,"requested")<10)return;
  const {data:r}=await requests().select("id,lead_id,conversation_id,phone,is_return,guidance").match({...key,...(only?{phone:only}:{}),status:"confirmed"}).gte("confirmed_at",recent()).order("confirmed_at").limit(1).maybeSingle();
  if(!r||!phoneAllowed(c,r.phone))return;
  const phone:string=r.phone;
  const guidance:string|null=r.guidance;
  // Quem mandou ligar foi a equipe: a conversa assumida por uma pessoa não impede a ligação.
  const context=()=>reachable({lead_id:r.lead_id,conversation_id:r.conversation_id,phone},!!guidance);
  const claimed=async()=>(await requests().select("id").match({...key,id:r.id,status:"claimed"}).maybeSingle()).data;
  if(!await context()||!valid())return;
  const about=await callContext(db,key.organization_id,r.lead_id,r.conversation_id).catch(()=>({name:"",text:""}));
  const event=randomUUID();
  const entry=await events().insert({...key,id:event,lead_id:r.lead_id,kind:guidance?"guided":"requested",result:guidance?"Pedida pela equipe":"Confirmada pelo contato"});
  if(entry.error)return;
  if(guidance)await requests().update({event_id:event}).match({...key,id:r.id});
  if(prepared){await finish(event,"Linha ocupada");return}
  prepared={phone,event,lead:r.lead_id,chat:r.conversation_id,kind:"requested",end:Infinity,permission:{
   brief:{first:outgoingGreeting(who,about.name),prompt:guidance?guidedPrompt(guidance,about.text):callReason(r.is_return?"Tô retornando a sua ligação. Pode falar agora?":"Você pediu pra eu te ligar. Pode falar agora?")+(r.is_return?"A pessoa te ligou há pouco, você estava em outra ligação, e ela confirmou agora pelo WhatsApp que pode falar. ":"A pessoa acabou de pedir esta ligação pelo WhatsApp. ")+"Ouça o motivo antes de sugerir qualquer coisa. "+about.text},
   async claim(){
    const done=await requests().update({status:"claimed"}).match({...key,id:r.id,status:"confirmed"}).gte("confirmed_at",recent()).select("id").maybeSingle();
    if(!done.data)throw Error("Confirmação expirada ou já utilizada.");
   },
   stillConfirmed:async()=>!!(await claimed())&&await context()
  }};
  console.log(guidance?"Ligação pedida pela equipe":"Ligação pedida pelo contato e confirmada");
 }
 async function poll(c:VoiceControl){
  if(prepared)return;
  // Esperar o "pode" de um agendamento não segura quem pediu a ligação para agora.
  if(!asking&&Date.now()-lastRequest>=2500&&allowed(c,"requested")){
   lastRequest=Date.now();asking=true;
   try{await requested()}catch{console.log("Falha ao consultar pedidos de ligação")}finally{asking=false}
   if(prepared)return;
  }
  // Linha livre de novo: pergunta a quem encontrou ocupado se pode ligar.
  if(!asking&&Date.now()-lastReturn>=5000&&allowed(c,"callback")){
   lastReturn=Date.now();asking=true;
   try{if(await offerReturn(db,{organization_id:key.organization_id,line_id:key.line_id},reachable))console.log("Retorno oferecido a quem encontrou a linha ocupada")}catch{console.log("Falha ao oferecer retorno")}finally{asking=false}
  }
  if(pending||Date.now()-lastCheck<8500||(!allowed(c,"commercial")&&!allowed(c,"callback")))return;
  lastCheck=Date.now();pending=true;
  const revision=c.changed_at;
  let event="";
  try{
   const now=Date.now();
   const found=await db.from("customer_agenda_bookings").select("id,version,lead_id,resource_id,ends_at,conversation_id,created_at").match({organization_id:key.organization_id,status:"booked",agent_id:agent}).gte("starts_at",new Date(now-115000).toISOString()).lte("starts_at",new Date(now).toISOString()).gt("ends_at",new Date(now+20000).toISOString()).limit(10);
   if(found.error||!found.data)return;
   for(const b of found.data){
    if(!b.conversation_id||!b.lead_id)continue;
    const [chat,service]=await Promise.all([
     db.from("conversations").select("id,provider_chat_id").match({id:b.conversation_id,organization_id:key.organization_id,lead_id:b.lead_id,whatsapp_instance_id:key.line_id,channel:"whatsapp"}).maybeSingle(),
     db.from("customer_agenda_resources").select("service_name").match({id:b.resource_id,organization_id:key.organization_id,enabled:true,kind:"service"}).maybeSingle()
    ]);
    const name=service.data?.service_name;
    const phone=/^(\d{10,15})@s\.whatsapp\.net$/.exec(chat.data?.provider_chat_id??"")?.[1];
    if(!phone||!phoneAllowed(c,phone)||!name||!isVoiceService(name))continue;
    let kind:"callback"|"commercial"=routeKind(name);
    if(b.created_at&&kind==="commercial"){
     const prev=await events().select("result").match({...key,lead_id:b.lead_id,kind:"callback"}).lte("created_at",b.created_at).gte("created_at",new Date(Date.parse(b.created_at)-86400000).toISOString()).order("created_at",{ascending:false}).limit(1).maybeSingle();
     if(prev.error)continue;
     if(prev.data?.result==="Convite de retorno enviado")kind="callback";
    }
    const end=Date.parse(b.ends_at);
    if(!allowed(c,kind)||await limit(c,kind,end)<10)continue;
    const latest=await read();
    if(!latest||latest.changed_at!==revision||!allowed(latest,kind))return;
    const entry=await events().upsert({...key,id:randomUUID(),booking_id:b.id,booking_version:b.version,lead_id:b.lead_id,kind,result:"Aguardando confirmação"},{onConflict:"line_id,booking_id,booking_version",ignoreDuplicates:true}).select("id").maybeSingle();
    if(!entry.data)continue;
    event=entry.data.id;
    const permission=await requestPermission(db,key.organization_id,key.line_id,phone,b.id,(v,n)=>v===b.version&&n===name,who);
    if(!valid()||prepared)throw Error("interrupted");
    prepared={phone,event,lead:b.lead_id,chat:b.conversation_id,kind,end,permission};
    console.log("SDR · resposta recebida, reconferindo autorização");
    return;
   }
   if(missed&&found.data.length===0&&allowed(c,"callback")&&await limit(c,"callback")>=10)await missed();
  }catch(e){
    if(event)await finish(event,e instanceof Error&&/confirma|expirada|Contato/i.test(e.message)?"Sem confirmação válida":"Bloqueada antes da discagem");
    console.log("SDR · tentativa interrompida sem discagem");
  }finally{pending=false}
 }
 async function take(){
  const t=prepared;prepared=undefined;if(!t)return;
  const c=await read();
  if(!c||!allowed(c,t.kind)||await limit(c,t.kind,t.end)<10){await finish(t.event,"Reserva ou controles mudaram");return}
  return t
 }
 return {poll,limit,take,finish,hasTicket:()=>!!prepared,async close(){if(prepared)await finish(prepared.event,"Linha indisponível");prepared=undefined}}
}
