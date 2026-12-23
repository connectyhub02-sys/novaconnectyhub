import type {SupabaseClient} from "@supabase/supabase-js";
import {requestPermission} from "./permission";
import {isVoiceService} from "@/lib/voice-pilot/brief";
import {policyFor,permits,callLimit,type Kind} from "@/lib/voice-pilot/policy";
import {allowOutbound,type VoiceControl} from "@/lib/voice-pilot/line-control";
import {randomUUID} from "node:crypto";
type Binding={organization_id:string;line_id:string};
type Ticket={id:string;version:number;lead:string;service:string;end:number;kind:"callback"|"commercial";event:string;revision:string;permission:Awaited<ReturnType<typeof requestPermission>>};
export const routeKind=(name:string)=>/^retorno/i.test(name.trim())?"callback":"commercial";
export function scheduler(db:SupabaseClient,key:Binding,phone:string,agent:string,read:()=>Promise<VoiceControl|null>,valid:()=>boolean,missed?:()=>Promise<void>){
 const events=()=>db.from("voice_sdr_events");
 let pending=false,prepared:Ticket|undefined,lastCheck=0;
 const finish=async(id:string,result:string,seconds?:number)=>{
  const r=await events().update({result,...(seconds===undefined?{}:{seconds:Math.max(0,Math.min(120,seconds))})}).match({...key,id});
  if(r.error){console.log("Falha ao atualizar atividade de voz");return}
    const {data:activity}=await events().select("lead_id,kind,booking_id").match({...key,id}).maybeSingle();
    if(!activity?.lead_id)return;
    const log=await db.from("intelligence_events").insert({id,organization_id:key.organization_id,scope:"organization",visibility:"organization",source_type:"voice_sdr",source_id:activity.lead_id,event_type:"voice.session",title:activity.kind==="incoming"?"Ligação recebida":activity.kind==="callback"?"Retorno por voz":"Ligação comercial",summary:result+(seconds?" · "+seconds+" s":""),tags:["whatsapp","voz"],payload:{lead_id:activity.lead_id,booking_id:activity.booking_id,seconds},occurred_at:new Date().toISOString()});
    if(log.error)console.log("Falha ao registrar atividade de voz no CRM");
 };
 async function limit(c:VoiceControl,k:Kind,end=Infinity){
  const start=new Date(Date.now()-10800000).toISOString().slice(0,10)+"T03:00:00Z";
  const {data,error}=await events().select("seconds,reserved").match(key).gt("reserved",0).gte("created_at",start).limit(20);
  if(error||!data||data.length>=20)return 0;
  return callLimit(policyFor(c.policy),k,c.max_seconds,data.reduce((n,r)=>n+(r.seconds??r.reserved),0),(Math.min(end,Date.parse(c.expires_at))-Date.now())/1000);
 }
 const allowed=(c:VoiceControl,k:Kind)=>valid()&&c.remaining>0&&permits(policyFor(c.policy),k)&&allowOutbound(c,phone,k==="callback");
 async function poll(c:VoiceControl){
  if(pending||prepared||Date.now()-lastCheck<8500||(!allowed(c,"commercial")&&!allowed(c,"callback")))return;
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
     db.from("conversations").select("id").match({id:b.conversation_id,organization_id:key.organization_id,lead_id:b.lead_id,whatsapp_instance_id:key.line_id,provider_chat_id:phone+"@s.whatsapp.net",channel:"whatsapp"}).maybeSingle(),
     db.from("customer_agenda_resources").select("service_name").match({id:b.resource_id,organization_id:key.organization_id,enabled:true,kind:"service"}).maybeSingle()
    ]);
    const name=service.data?.service_name;
    if(!chat.data||!name||!isVoiceService(name))continue;
    let kind:Ticket["kind"]=routeKind(name);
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
    const permission=await requestPermission(db,key.organization_id,key.line_id,phone,b.id,(v,n)=>v===b.version&&n===name);
    if(!valid())throw Error("interrupted");
    prepared={event,id:b.id,version:b.version,lead:b.lead_id,kind,service:name,end,permission,revision};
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
  if(!c||c.changed_at!==t.revision||!allowed(c,t.kind)||await limit(c,t.kind,t.end)<10){await finish(t.event,"Reserva ou controles mudaram");return}
  return t
 }
 return {poll,limit,take,finish,hasTicket:()=>!!prepared,async close(){if(prepared)await finish(prepared.event,"Linha indisponível");prepared=undefined}}
}
