import "server-only";
import type {SupabaseClient} from "@supabase/supabase-js";
import {surveyAnswers,surveyDraft} from "./interaction-policy";
import {recipientAliases,recipientIdentity} from "./whatsapp-recipient";
import {assetIdPattern} from "./template-media-policy";
const record=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
export async function receivedInteraction(client:SupabaseClient,org:string,sender:string,phone:string,message:Record<string,unknown>) {
 const interactive=record(message.interactive),flow=record(interactive.nfm_reply),list=record(interactive.list_reply);
 if(interactive.type!=="nfm_reply"&&interactive.type!=="list_reply")return null;
 let response:Record<string,unknown>={};
 if(interactive.type==="nfm_reply"){
  if(typeof flow.response_json!=="string"||flow.response_json.length>12000)return null;
  try{response=record(JSON.parse(flow.response_json));}catch{return null;}
  if(!assetIdPattern.test(String(response.flow_token||"")))return null;
 }else if(typeof record(message.context).id!=="string")return null;
 const identity=recipientIdentity(phone,await recipientAliases(client,org,sender,[phone]));
 let query=client.from("meta_whatsapp_messages").select("id,content").eq("organization_id",org).eq("phone_number_id",sender).in("phone",identity.phones).eq("direction","outbound");
 query=interactive.type==="nfm_reply"?query.eq("request_key",response.flow_token):query.eq("provider_message_id",record(message.context).id);
 const source=await query.maybeSingle();
 if(source.error)throw new Error("Não foi possível conferir a origem da resposta.");
 if(!source.data)return null;
 const content=record(source.data.content);
 let title:string,answers:Array<{question:string;answer:string}>,kind:"survey"|"list";
 try{
  if(interactive.type==="nfm_reply"){
   const survey=surveyDraft(content.survey);answers=surveyAnswers(survey,response);title=survey.title;kind="survey";
  }else{
   const sent=record(content.interactive),action=record(sent.action);
   if(sent.type!=="list"||!Array.isArray(action.sections))return null;
   const rows=action.sections.flatMap(s=>Array.isArray(record(s).rows)?record(s).rows as unknown[]:[]);
   const selected=rows.map(record).find(r=>r.id===list.id);if(!selected)return null;
   title=String(record(sent.header).text||"Lista de opções");answers=[{question: String(record(sent.body).text||"Opção escolhida"),answer:String(selected.title)}];kind="list";
  }
 }catch{return null;}
 let campaignId:string|null=null;
 if(typeof content.campaignId==="string"){
  const campaign=await client.from("meta_whatsapp_campaigns").select("id").eq("organization_id",org).eq("phone_number_id",sender).eq("id",content.campaignId).maybeSingle();
  if(campaign.error)throw new Error("Não foi possível conferir a campanha da resposta.");
  campaignId=campaign.data?.id||null;
 }
 return {source_message_id:source.data.id,campaign_id:campaignId,kind,title,answers,text:`${title}\n${answers.map(a=>`${a.question}: ${a.answer||"Não respondeu"}`).join("\n")}`};
}
export async function saveInteraction(client:SupabaseClient,org:string,sender:string,phone:string,messageId:string,occurredAt:string,response:NonNullable<Awaited<ReturnType<typeof receivedInteraction>>>) {
 const {source_message_id,campaign_id,kind,title,answers}=response;
 const data={source_message_id,campaign_id,kind,title,answers};
 const result=await client.from("meta_whatsapp_interaction_responses").upsert({...data,organization_id:org,phone_number_id:sender,phone,message_id:messageId,occurred_at:occurredAt},{onConflict:"organization_id,phone_number_id,message_id",ignoreDuplicates:true});
 if(result.error)throw new Error("Não foi possível registrar a resposta da interação.");
}
