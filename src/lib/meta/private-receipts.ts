import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getOrganizationSalesCatalogSettings } from "@/lib/client-os/sales-catalog";
import { privateOrderState } from "./private-checkout";
import { assertMetaAutomaticSendAllowed } from "./social-auto-send-guard";
import { isWithinSchedule } from "./private-behavior";
import { resolveMetaSocialTrigger } from "./social-agent-policy";
import { enqueueApprovedMetaSocialDispatch } from "./social-dispatcher";

type Ticket={order_id:string; org_id:string; receipt_id:string};

// A payment event is only a wakeup. Both authoritative records must be paid.
// An order-scoped UUID prevents duplicates across webhook redelivery and cron.
export async function queuePrivateReceipt(client:SupabaseClient,ticket:Ticket) {
  const {order_id:id,org_id:org,receipt_id:runId}=ticket;
  const state=await privateOrderState(client,org,id);
  if(!state?.paid || state.order.metadata?.private_receipt_id!==runId)return false;
  const {conversation_id:thread,lead_id:lead,metadata:origin}=state.order;
  const agent=origin.agent_id, channel=origin.channel;
  if(!lead || !thread || !agent || !["instagram_direct","facebook_messenger"].includes(channel))return false;
  const settings=await getOrganizationSalesCatalogSettings(client,org);
  if(settings?.automationSettings.paymentStatusNotifications===false)return false;
  const preview=await client.from("agent_runs").select("metadata").eq("id",id)
    .eq("organization_id",org).eq("agent_id",agent).eq("run_status","completed").maybeSingle();
  const source=preview.data?.metadata;
  if(preview.error || !source?.private_quote || source.meta_dispatch_status!=="sent" || source.channel!==channel ||
    source.conversationId!==thread || source.leadId!==lead || source.providerChatId!==channel+":"+source.externalAccountId+":"+source.externalUserId)return false;
  const {data:latest,error}=await client.from("conversation_messages").select("id,occurred_at,provider_chat_id")
    .eq("organization_id",org).eq("conversation_id",thread).eq("lead_id",lead).eq("provider","meta")
    .eq("direction","inbound").order("occurred_at",{ascending:false}).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(error || !latest || source.providerChatId!==latest.provider_chat_id ||
    !(Date.parse(latest.occurred_at)>Date.now()-24*3600_000))return false;
  const allowed=await assertMetaAutomaticSendAllowed({client,organizationId:org,agentId:agent,conversationId:thread,channel});
  if(!isWithinSchedule(allowed.behavior))return false;
  const leadRow=await client.from("leads").select("metadata").eq("id",lead).eq("organization_id",org).maybeSingle();
  if(leadRow.error||!leadRow.data||leadRow.data.metadata?.social_opt_out)return false;
  const text="Pagamento confirmado! Recebemos seu pedido "+id.slice(0,8).toUpperCase()+". Obrigado pela compra!";
  const now=new Date().toISOString();
  const metadata={
    channel,conversationId:thread,leadId:lead,messageId:latest.id,occurredAt:latest.occurred_at,
    externalAccountId:source.externalAccountId,externalUserId:source.externalUserId,providerChatId:source.providerChatId,
    social_agent_name:source.social_agent_name,private_receipt:true,private_order:id,
    social_approval_source:"agent_channel_configuration",social_approved_reply_text:text,social_suggested_reply_text:text,
    social_approval_status:"approved",social_approved_at:now,ready_for_meta_dispatch:true,meta_dispatch_status:"pending_adapter",
  };
  const insert=await client.from("agent_runs").insert({id:runId,agent_id:agent,organization_id:org,
    trigger_source:resolveMetaSocialTrigger(channel),run_status:"completed",input_summary:"Pagamento confirmado pela loja.",
    output_summary:text,cost_credits:0,started_at:now,finished_at:now,metadata});
  if(insert.error?.code==="23505")return false;
  if(insert.error)throw Error("Falha ao registrar confirmação social.");
  await enqueueApprovedMetaSocialDispatch({client,runId,metadata});
  return true;
}

export async function sweepPrivateReceipts(client:SupabaseClient){
  const {data,error}=await client.rpc("pending_meta_private_receipts");
  if(error)throw Error("Não foi possível consultar confirmações da Meta.");
  let queued=0,held=0;
  for(const ticket of (data??[]) as Ticket[]){
    try{if(await queuePrivateReceipt(client,ticket))queued++;else held++;}
    catch{held++;}
  }
  return {queued,held};
}
