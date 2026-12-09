import "server-only";
import {invalidateOfficialTemplates} from "./template-cache";
import type {SupabaseClient} from "@supabase/supabase-js";
import {cloudRequest,officialConnection,officialSettings,type OfficialConnection} from "./whatsapp-cloud";
import {decryptCredentialValue} from "@/lib/security/credentials-crypto";
import {loadOwnerNoticeDelivery} from "@/lib/billing/account-notice-preferences";
import {loadPlatformNotificationSender} from "@/lib/billing/notification-sender";
import {getAppBaseUrl} from "@/lib/sales-catalog/mercado-pago";
import {isTemplateReviewDecision,type TemplateReviewNotice,type TemplateSubmissionReceipt} from "./template-review-policy";

const table="meta_whatsapp_template_reviews";
type Review={id:string;organization_id:string;waba_id:string;phone_number_id:string;template_id:string;name:string;language:string;status:string;reason:string|null;notice_state:string;attempts:number;created_at:string};
async function notificationAvailability(client:SupabaseClient,org:string):Promise<TemplateReviewNotice>{
 const owner=await loadOwnerNoticeDelivery(client,org);
 if(!owner.phone)return "missing_phone";
 if(!owner.enabled)return "disabled";
 return await loadPlatformNotificationSender(client,null,owner.phone)?"enabled":"sender_unavailable";
}
/** Called only after Meta returns a receipt. A tracking failure must never invite a duplicate POST. */
export async function trackTemplateReview(client:SupabaseClient,connection:Pick<OfficialConnection,"organization_id"|"waba_id"|"phone_number_id">,input:{id:string;status:string;name:string;language:string}):Promise<Pick<TemplateSubmissionReceipt,"monitoring"|"notification">>{
 try{
  if(!/^\d{5,30}$/.test(String(input.id)))return {monitoring:false,notification:"unavailable"};
  const saved=await client.from(table).upsert({organization_id:connection.organization_id,waba_id:connection.waba_id,phone_number_id:connection.phone_number_id,template_id:String(input.id),name:input.name,language:input.language,status:isTemplateReviewDecision(input.status)?input.status:"PENDING"},{onConflict:"organization_id,waba_id,template_id",ignoreDuplicates:true});
  if(saved.error)return {monitoring:false,notification:"unavailable"};
  let notification:TemplateReviewNotice="unavailable";
  try{notification=await notificationAvailability(client,connection.organization_id);}catch{}
  return {monitoring:true,notification};
 }catch{return {monitoring:false,notification:"unavailable"};}
}

/** Signed webhook wakes the poller; it never sends a WhatsApp from the webhook handler. */
export async function templateReviewWebhook(client:SupabaseClient,waba:string,value:Record<string,unknown>){
 const id=String(value.message_template_id??"");
 if(!/^\d{5,30}$/.test(waba)||!/^\d{5,30}$/.test(id))return;
 await invalidateOfficialTemplates(client,waba);
 if(!isTemplateReviewDecision(String(value.event)))return;
 // Re-read current status from Meta rather than trusting webhook arrival order.
 const result=await client.from(table).update({next_check_at:new Date().toISOString()}).eq("waba_id",waba).eq("template_id",id).eq("status","PENDING").eq("notice_state","waiting");
 if(result.error)throw new Error("Não foi possível registrar a atualização do modelo.");
}

export async function processTemplateReviews(client:SupabaseClient){
 const due=await client.from(table).select("*").eq("notice_state","waiting").lte("next_check_at",new Date().toISOString()).order("next_check_at").limit(40);
 if(due.error)throw new Error("Não foi possível consultar os modelos em análise.");
 let checked=0,queued=0;const started=Date.now();
 for(const original of (due.data??[]) as Review[]){
  if(Date.now()-started>40000)break;
  const row={...original};
  const update=(values:Record<string,unknown>)=>client.from(table).update({...values,updated_at:new Date().toISOString()}).eq("id",row.id).eq("organization_id",row.organization_id).eq("notice_state","waiting");
  try{
   if(!isTemplateReviewDecision(row.status)){
    if(Date.parse(row.created_at)<Date.now()-30*86400000){const stopped=await update({status:"STOPPED",notice_state:"skipped",next_check_at:null,reason:"Acompanhamento encerrado após 30 dias sem decisão."});if(stopped.error)throw new Error("Falha ao encerrar acompanhamento.");continue;}
    const connection=await officialConnection(client,row.organization_id,row.phone_number_id);
    if(!connection||connection.waba_id!==row.waba_id)throw new Error("Remetente indisponível.");
    const result=await cloudRequest<{id:string;name:string;language:string;status:string;rejected_reason?:string}>(await officialSettings(client),decryptCredentialValue(connection.encrypted_token),row.template_id,undefined,{fields:"id,name,language,status,rejected_reason"});
    if(String(result.id)!==row.template_id||result.name!==row.name||result.language!==row.language)throw new Error("O modelo retornado não corresponde ao acompanhamento.");
    checked++;
    if(!isTemplateReviewDecision(result.status)){
     const terminal=["DELETED","PENDING_DELETION","DISABLED","ARCHIVED"].includes(result.status);
     const next=await update({...(terminal?{status:"STOPPED",notice_state:"skipped"}:{}),next_check_at:terminal?null:new Date(Date.now()+5*60000).toISOString(),attempts:0});
     if(next.error)throw new Error("Falha ao atualizar acompanhamento.");continue;
    }
    row.status=result.status;row.reason=String(result.rejected_reason??"").slice(0,500)||null;
    const decision=await update({status:row.status,reason:row.reason,attempts:0});if(decision.error)throw new Error("Falha ao salvar decisão.");
   }
   const owner=await loadOwnerNoticeDelivery(client,row.organization_id);
   if(!owner.enabled){const skip=await update({notice_state:"skipped",next_check_at:null});if(skip.error)throw new Error("Falha ao respeitar preferência de avisos.");continue;}
   if(!owner.phone)throw new Error("Telefone do titular não cadastrado.");
   const message=`ConnectyHub · WhatsApp oficial\n\n${row.status==="APPROVED"?"A Meta aprovou":"A Meta reprovou"} o modelo “${row.name}” (${row.language}).\n${row.status==="APPROVED"?"Você já pode usá-lo para preparar ou programar uma campanha.":"Confira os detalhes e revise o modelo antes de enviar novamente."}${row.status==="REJECTED"&&row.reason?`\nMotivo informado pela Meta: ${row.reason}`:""}\n\nA decisão é da Meta. Consulte sua conta: ${getAppBaseUrl()}/dashboard/chat-meta?tab=models`;
   const notice=await client.rpc("queue_meta_template_review_notice",{p_review:row.id,p_phone:owner.phone,p_message:message});
   if(notice.error)throw new Error("Falha ao registrar aviso de decisão.");if(notice.data)queued++;
  }catch{
   const retry=await update({attempts:row.attempts+1,next_check_at:new Date(Date.now()+Math.min(3600000,5*60000*2**Math.min(row.attempts,4))).toISOString()});
   if(retry.error)throw new Error("Falha ao reagendar acompanhamento do modelo.");
  }
 }
 return {checked,queued};
}
