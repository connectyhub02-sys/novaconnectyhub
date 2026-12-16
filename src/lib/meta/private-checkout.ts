import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapSalesCatalogItem, getOrganizationSalesCatalogSettings } from "@/lib/client-os/sales-catalog";
import { createDefaultSalesCatalogCommerceSettings } from "@/lib/sales-catalog/shared";
import { createSalesCatalogPixPaymentSession } from "@/lib/sales-catalog/payment-sessions";
import { buildSalesCatalogCheckoutUrl, normalizeCurrencyAmount } from "@/lib/sales-catalog/mercado-pago";
import { judgeProductsForCompliance } from "@/lib/compliance/product-compliance";
import { activityDefaultDestination } from "@/lib/whatsapp/activity-profile";
import { assertMetaAutomaticSendAllowed } from "./social-auto-send-guard";
import { asksForOrder, paymentChoice, quoteCart, quoteText, readSelection, sameQuote,
  type Quote, type Row, type Method, type Selection } from "./private-cart";
import type { SocialMessage } from "./private-turn";

type Channel = "instagram_direct" | "facebook_messenger";
type Context = { client:SupabaseClient; org:string; thread:string; lead:string; agent:string;
  channel:Channel; meta:Row; history:SocialMessage[]; template:string; cart:unknown; interactive:boolean };
const columns="id,organization_id,lead_id,conversation_id,source,status,payment_status,latest_payment_session_id,metadata,total";
const unavailable="Não consegui validar esse pedido agora. Vou precisar que a equipe confira antes de você pagar.";
const answer=(text:string,meta:Row={})=>({text,meta:{social_store_url:null,social_photo_product:null,social_reaction:null,
  social_suggested_reply_text:text,social_reply_bubbles:[text],...meta}});

async function loadQuote(ctx:Context, selection:Selection[]) {
  const {org,client}=ctx;
  const products=await client.from("intelligence_memory")
    .select("id,organization_id,title,content,metadata,created_at,updated_at")
    .eq("organization_id",org).eq("scope","organization").eq("memory_type","sales_catalog_item")
    .in("id",selection.map(row=>row.productId));
  if(products.error || products.data.length!==selection.length)return null;
  const items=products.data.map(row=>mapSalesCatalogItem(row));
  if(items.some(item=>item.assignedAgentIds.length && !item.assignedAgentIds.includes(ctx.agent)))return null;
  const platform=items.every(item=>item.platformProductId);
  const settings=await getOrganizationSalesCatalogSettings(client,org) ?? createDefaultSalesCatalogCommerceSettings();
  if(!platform){
    const gateway=await client.from("sales_catalog_payment_integrations").select("status")
      .eq("organization_id",org).eq("provider","asaas").eq("status","connected").maybeSingle();
    if(gateway.error || !gateway.data)return null;
  }
  const methods:Method[]=[];
  for(const method of ["pix","card"] as const){
    if(platform || (settings.asaas.enabledMethods.includes(method==="pix"?"pix":"credit_card") &&
      settings.paymentMethods.some(entry=>entry.id===(method==="pix"?"pix":"card_link") && entry.enabled)))methods.push(method);
  }
  // Some older physical products were published to the store with an explicit
  // checkout destination before the agent editor added action_version.
  const checkoutDefault=activityDefaultDestination(ctx.template as Parameters<typeof activityDefaultDestination>[0])==="connectyhub_checkout";
  const storeProducts=items.every(item=>item.actionVersion || (item.fulfillment.mode==="physical" &&
    products.data.find(row=>row.id===item.id)?.metadata?.sales_destination==="connectyhub_checkout"));
  const quote=quoteCart(selection,items,methods,checkoutDefault || storeProducts);
  const minimum=normalizeCurrencyAmount(settings.orderPolicy?.minimumOrderValue);
  if(!quote || settings.orderPolicy?.requireHumanConfirmation ||
     (minimum && quote.subtotal<Math.round(minimum*100)) || (await judgeProductsForCompliance(client,items)).size)return null;
  const lines=quote.lines.map(line=>{
    const item=items.find(i=>i.id===line.productId)!;
    const variant=item.skus.find(s=>s.id===line.sku);
    return {...line,version:products.data.find(r=>r.id===item.id)?.updated_at,
      tag:item.tag,skuCode:variant?.skuCode,origin:item.productOriginType,platformProductId:item.platformProductId,
      flow:item.commercialFlowType,owner:item.revenueOwnerType,commission:item.commissionEligible,
      attributes:variant?.attributes??item.attributes,fulfillment:{mode:item.fulfillment.mode,
        scheduling_required:item.fulfillment.schedulingRequired,service_duration:item.fulfillment.serviceDuration,
        delivery_instructions:item.fulfillment.deliveryInstructions,access_instructions:item.fulfillment.accessInstructions},
      metadata:{source:item.source,billing_cycle:item.billingCycle,billing_interval:item.billingInterval,
        category:item.category,currency:"BRL",stock_status:item.inventory.status,platform_product_id:item.platformProductId,
        platform_product_code:item.platformProductCode,platform_product_commission_percentage:item.platformProductCommissionPercentage,
        platform_product_commission_release_days:item.platformProductCommissionReleaseDays,commission_policy_type:item.commissionPolicyType}};
  });
  return {quote,lines};
}

export async function privateOrderState(client:SupabaseClient, org:string, id:string) {
  const {data:order,error}=await client.from("sales_catalog_orders").select(columns)
    .eq("organization_id",org).eq("source","meta_private").eq("id",id).maybeSingle();
  if(error||!order?.latest_payment_session_id||order.status==="cancelled"||order.status==="draft")return null;
  const {data:session,error:failure}=await client.from("sales_catalog_payment_sessions")
    .select("id,status,provider,provider_payment_id,expires_at,method,currency,amount")
    .eq("organization_id",org).eq("order_id",id).eq("id",order.latest_payment_session_id).maybeSingle();
  if(failure || session?.provider!=="asaas" || session.currency!=="BRL")return null;
  const amount=normalizeCurrencyAmount(order.total);
  const paid=order.payment_status==="confirmed" && session.status==="approved" && Boolean(session.provider_payment_id)
    && Boolean(amount && amount>0 && amount===normalizeCurrencyAmount(session.amount));
  const payable=order.status==="pending_payment" && order.payment_status==="pending" &&
    ["created","pending"].includes(session.status) && (!session.expires_at || Date.parse(session.expires_at)>Date.now());
  return {order,session,paid,payable};
}

export function belongsToChat(order:Row, meta:Row, agent:string){
  const source=order.metadata as Row;
  return order.lead_id===meta.leadId && order.conversation_id===meta.conversationId &&
    source?.agent_id===agent && source.channel===meta.channel && Boolean(meta.externalAccountId && meta.externalUserId) &&
    meta.providerChatId===String(meta.channel)+":"+meta.externalAccountId+":"+meta.externalUserId;
}

export async function paymentButton(client:SupabaseClient,org:string,meta:Row,agent:string) {
  const method=meta.private_method;
  if(typeof meta.private_order!=="string" || (method!=="pix" && method!=="card"))throw Error("Pedido inválido.");
  const state=await privateOrderState(client,org,meta.private_order);
  if(!state?.payable || !belongsToChat(state.order,meta,agent) || state.session.id!==meta.private_session)
    throw Error("Este checkout não está mais disponível.");
  const url=new URL(buildSalesCatalogCheckoutUrl(state.session.id));
  if(url.protocol!=="https:")throw Error("Checkout indisponível.");
  url.searchParams.set("payment_method",method);
  return {type:"web_url",title:method==="pix"?"Pagar com Pix":"Pagar com cartão",url:url.href};
}

async function previousReply(ctx:Context, previous:SocialMessage) {
  const id=previous.payload?.agent_run_id;
  if(typeof id!=="string" || previous.payload?.agent_id!==ctx.agent ||
     !(Date.parse(previous.occurred_at)>Date.now()-30*60_000))return null;
  const {data,error}=await ctx.client.from("agent_runs").select("id,metadata")
    .eq("organization_id",ctx.org).eq("agent_id",ctx.agent).eq("id",id).eq("run_status","completed").maybeSingle();
  const m=data?.metadata;
  if(error || !m || m.meta_dispatch_status!=="sent" || m.social_approval_source!=="agent_channel_configuration" ||
     m.providerChatId!==ctx.meta.providerChatId || m.conversationId!==ctx.thread || m.leadId!==ctx.lead ||
     m.channel!==ctx.channel || !m.private_quote)return null;
  return {id,quote:m.private_quote as Quote,orderId:m.private_order as string|undefined};
}

export async function privateCommerce(ctx:Context) {
  const {org,client,thread,lead,agent,channel,meta,history}=ctx;
  const current=history[0];
  if(!current || current.id!==meta.messageId || current.direction!=="inbound" || current.provider_chat_id!==meta.providerChatId ||
    meta.leadId!==lead || meta.conversationId!==thread || meta.providerChatId!==channel+":"+meta.externalAccountId+":"+meta.externalUserId)
    return null;
  const boundary=history.findIndex(m=>m.direction==="outbound");
  const batch=history.slice(0,boundary<0?history.length:boundary).reverse().map(m=>m.text_content??"").join(" ");
  const intent=readSelection(ctx.cart);
  const choice=paymentChoice(batch);
  const wantsStatus=/\b(?:paguei|pago|pagamento (?:aprovado|confirmado|caiu)|comprovante|caiu o pix|recebeu o pix)\b/i.test(batch);
  if(!choice && !wantsStatus && !(intent.length && asksForOrder(batch)))return null;
  if(wantsStatus){
    const last=await client.from("sales_catalog_orders").select("id")
      .eq("organization_id",org).eq("lead_id",lead).eq("conversation_id",thread).eq("source","meta_private")
      .order("created_at",{ascending:false}).limit(1).maybeSingle();
    const state=last.data?.id ? await privateOrderState(client,org,last.data.id) : null;
    if(state?.paid && belongsToChat(state.order,meta,agent)){
      const receipt=await client.from("agent_runs").select("id").eq("organization_id",org)
        .eq("id",state.order.metadata.private_receipt_id).eq("metadata->>meta_dispatch_status","sent").maybeSingle();
      if(receipt.data)return answer("O pagamento do pedido "+state.order.id.slice(0,8).toUpperCase()+" já foi confirmado pela loja.");
    }
    return answer("Vou conferir a confirmação do provedor. Você também pode acompanhar o status no checkout.");
  }
  if(!ctx.interactive)return null;
  const previous=boundary>0 ? await previousReply(ctx,history[boundary]) : null;
  const confirmation=choice && previous && history.slice(0,boundary).every(m=>m.message_type==="text"||m.message_type==="message");
  const request=confirmation?readSelection(previous.quote.lines):intent;
  if(!request.length)return choice ? answer("Qual produto e quantidade você quer fechar?") : null;
  const validated=await loadQuote(ctx,request);
  if(!validated)return answer(unavailable);
  const {quote,lines}=validated;
  const text=quoteText(quote);
  if(text.length>880)return answer("Vamos dividir esse pedido em partes? Quais itens você quer fechar primeiro?");
  if(!confirmation || !choice || !previous || !sameQuote(quote,previous.quote) ||
      !previous.quote.methods.includes(choice) || !quote.methods.includes(choice))
    return answer(text,{private_quote:quote});
  await assertMetaAutomaticSendAllowed({client,organizationId:org,conversationId:thread,agentId:agent,channel});
  let orderId=previous.orderId;
  if(!orderId){
    const created=await client.rpc("create_meta_private_order",{p_org:org,p_agent:agent,p_lead:lead,p_thread:thread,
      p_preview:previous.id,p_message:current.id,p_channel:channel,p_method:choice,p_items:lines});
    if(created.error || created.data!==previous.id)return answer(unavailable);
    orderId=previous.id;
    try{
      // Defer provider charging until the customer completes the store's checkout.
      await createSalesCatalogPixPaymentSession({client,organizationId:org,orderId,source:"checkout",
        preferredMethod:choice,deferProvider:true,deferReason:"social_checkout"});
    }catch{
      await client.from("sales_catalog_orders").update({status:"needs_human"}).eq("organization_id",org)
        .eq("id",orderId).eq("status","draft").is("latest_payment_session_id",null);
      return answer(unavailable);
    }
  }
  const state=await privateOrderState(client,org,orderId);
  if(!state?.payable || !belongsToChat(state.order,meta,agent))return answer("Confira o status do pedido na loja antes de tentar pagar novamente.");
  return answer("Seu pedido está pronto. Confira os dados e o total antes de pagar.",{
    private_quote:quote,private_order:orderId,private_session:state.session.id,private_method:choice,
  });
}

export async function validateCommerceSend(client:SupabaseClient,org:string,meta:Row,agent:string,runId:string) {
  const id=String(meta.private_order);
  const state=await privateOrderState(client,org,id);
  const thread=await client.from("conversations").select("lead_id,provider_chat_id,channel")
    .eq("organization_id",org).eq("id",String(meta.conversationId)).eq("provider","meta").maybeSingle();
  if(thread.error || !thread.data || thread.data.lead_id!==meta.leadId ||
     thread.data.provider_chat_id!==meta.providerChatId || thread.data.channel!==meta.channel ||
     !state || !belongsToChat(state.order,meta,agent) ||
     (meta.private_receipt ? !state.paid || runId!==state.order.metadata.private_receipt_id :
      !state.payable || state.session.id!==meta.private_session))
    throw Error("A situação do pedido ou o destinatário mudou.");
}
