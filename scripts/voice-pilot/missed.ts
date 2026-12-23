import type {SupabaseClient} from "@supabase/supabase-js";
import {recentCallFromMessage,type RecentCall} from "@orkesio-labs/sdk-calls";
import {callOrkesio,type OrkesioInbox} from "@/lib/orkesio/client";
import {fetchWhatsappOutbound} from "@/lib/whatsapp/outbound-delivery";
import {isConversationPausedForHuman} from "@/lib/whatsapp/human-intervention";
import {getContractAccess} from "@/lib/billing/contract-access";
import {prepareLeadContact} from "@/lib/automations/lead-contact-preferences";
import {leadContactMessage,sendLeadContactMessage} from "@/lib/automations/lead-contact-message";
import {allowOutbound,hasCalls,type VoiceControl} from "@/lib/voice-pilot/line-control";
import {policyFor,permits} from "@/lib/voice-pilot/policy";
export function matchesMissed(c:RecentCall|null,phone:string,when:number){
 return !!c&&c.direction==="in"&&c.phone===phone&&!c.video&&!c.group&&c.missed&&["missed","busy"].includes(c.result)&&!!c.at&&Math.abs(c.at.getTime()-when)<10000
}
export const invite="Vi sua ligação. Quer marcar um retorno por voz? Me diga um horário ou podemos conversar por aqui.";
export const invited="Convite de retorno enviado";
export async function offerMissed(db:SupabaseClient,inbox:OrkesioInbox,key:{organization_id:string;line_id:string},only:string|null,agent:string,read:()=>Promise<VoiceControl|null>,valid:()=>boolean,since:number){
 const {organization_id:org,line_id:line}=key;
 const eligible=(c:VoiceControl|null,phone=only??"qualquer contato")=>!!c&&valid()&&hasCalls(c)&&allowOutbound(c,phone,true)&&permits(policyFor(c.policy),"callback");
 const initial=await read();if(!initial||!eligible(initial))return;
 const {data:m}=await db.from("conversation_messages").select("id,lead_id,conversation_id,occurred_at,provider_chat_id").match({organization_id:org,whatsapp_instance_id:line,...(only?{provider_chat_id:only+"@s.whatsapp.net"}:{}),direction:"inbound",message_type:"call",text_content:"[Ligação recebida pelo WhatsApp]"}).gte("occurred_at",new Date(Math.max(since,Date.now()-180000,Date.parse(initial.changed_at))).toISOString()).lt("occurred_at",new Date(Date.now()-35000).toISOString()).order("occurred_at",{ascending:false}).limit(1).maybeSingle();
 const phone=/^(\d{10,15})@s\.whatsapp\.net$/.exec(m?.provider_chat_id??"")?.[1];
 if(!m?.lead_id||!m.conversation_id||!phone)return;
 const scope={organization_id:org,whatsapp_instance_id:line,provider_chat_id:m.provider_chat_id};
 const recent=await db.from("voice_sdr_events").select("id").match({...key,kind:"callback",lead_id:m.lead_id}).gte("created_at",new Date(Date.now()-86400000).toISOString()).limit(1);
 if(recent.error||recent.data?.length)return;
 const messages=await callOrkesio<{messages:unknown[]}>(inbox,{path:"/messages",query:{category:"call",limit:15}});
 const calls=messages.messages.map(recentCallFromMessage).filter(c=>c?.phone===phone&&c.at&&c.at.getTime()>=Date.parse(m.occurred_at)-10000);
 if(calls.length!==1||!matchesMissed(calls[0],phone,Date.parse(m.occurred_at)))return;
 const check=async()=>{
  const [c,lead,instance,last]=await Promise.all([
   read(),db.from("leads").select("metadata,status").match({organization_id:org,id:m.lead_id,phone_number:phone,channel:"whatsapp"}).single(),
   db.from("whatsapp_instances").select("metadata").match({organization_id:org,id:line,status:"connected"}).single(),
   db.from("conversation_messages").select("id").match({organization_id:org,conversation_id:m.conversation_id}).order("created_at",{ascending:false}).limit(1).single()
  ]);
  if(!eligible(c,phone)||c?.changed_at!==initial.changed_at||last.data?.id!==m.id||!lead.data||lead.data.status==="archived"||lead.data.metadata?.whatsapp_opt_out||lead.data.metadata?.opt_out?.requested_at||instance.data?.metadata?.agent_id!==agent||instance.data.metadata?.behavior_config?.agentEnabled!==true||await isConversationPausedForHuman(db,m.conversation_id)||!(await getContractAccess(org,db)).allowed)return null;
  return prepareLeadContact(db,org,m.lead_id)
 };
 const link=await check();if(!link)return;
 const entry=await db.from("voice_sdr_events").insert({...key,id:m.id,kind:"callback",lead_id:m.lead_id,result:"Verificando retorno"});
 if(entry.error)return;
 let result="Convite sem confirmação de entrega";
 try{
  const response=await sendLeadContactMessage((path,body)=>fetchWhatsappOutbound(inbox.baseUrl+path,{method:"POST",headers:{"Content-Type":"application/json",token:inbox.token},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)},{instanceId:line,client:db}),{...leadContactMessage(invite,link),number:phone,track_source:"connectyhub",track_id:"retorno_"+m.id},async()=>!!await check());
  const receipt=await response.json().catch(()=>null);
  if(!response.ok||!receipt||receipt.error||receipt.success===false)return;
  result=invited;
  await db.from("conversation_messages").insert({...scope,lead_id:m.lead_id,conversation_id:m.conversation_id,provider:"uazapi",direction:"outbound",message_type:"interactive",text_content:invite,occurred_at:new Date().toISOString(),payload:{delivery_source:"voice_callback",event_id:m.id}})
 }finally{await db.from("voice_sdr_events").update({result}).match({...key,id:m.id})}
}
