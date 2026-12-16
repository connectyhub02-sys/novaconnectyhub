import "server-only";
import { isWithinSchedule } from "./private-behavior";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { WhatsappBehaviorConfig } from "@/lib/whatsapp/agent-behavior";
import { generateConnectyVoiceAudio } from "@/lib/voice/tts";
import { privateReplyPlan } from "./private-behavior";
import { privateButtons, type SocialMessage } from "./private-turn";
import { privateReplyParts, typingDelayMs } from "./private-conversation";

type Row = Record<string,unknown>;
export type DeliveryPart={photo?:string;text:string;audio:boolean;spoken:string;delay:number;buttons:boolean;productIds?:string[]};
export async function deliveryPlan(client:SupabaseClient, input:{
  org:string; conversationId:string; runId:string; agentId:string; meta:Row; text:string; behavior:WhatsappBehaviorConfig;
}){
  const {org,conversationId,runId,meta,text,behavior}=input;
  const {data,error}=await client.from("conversation_messages")
    .select("id,direction,message_type,text_content,occurred_at,provider_message_id,provider_chat_id")
    .eq("organization_id",org).eq("conversation_id",conversationId).eq("direction","inbound")
    .order("occurred_at",{ascending:false}).order("created_at",{ascending:false}).limit(16);
  if(error||!data?.length||data[0].id!==meta.messageId)throw Error("A conversa mudou antes da resposta.");
  if(!isWithinSchedule(behavior))throw Error("Fora do horário do agente.");
  const latest=data[0];
  const messages:SocialMessage[]=data.map(row=>({...row,payload:null} as SocialMessage)).reverse();
  if(meta.private_whatsapp_instance){
    const {makeWhatsappLink}=await import("./private-whatsapp");
    const url=await makeWhatsappLink(client,input);
    const buttons:Row[]=behavior.interactiveMessages && meta.private_whatsapp_button
      ? [{type:"web_url",title:"Falar no WhatsApp",url}] : [];
    const parts:DeliveryPart[]=[{text:buttons.length?text:text+"\n"+url,audio:false,spoken:"",delay:typingDelayMs(text),buttons:!!buttons.length}];
    return {parts,buttons,mid:null,quote:false,reaction:null};
  }
  if(meta.private_quote || meta.private_receipt){
    const buttons:Row[]=[];
    if (meta.private_order && !meta.private_receipt) {
      if (!behavior.interactiveMessages) throw Error("Pagamentos interativos desativados.");
      const {paymentButton}=await import("./private-checkout");
      buttons.push(await paymentButton(client,org,meta,input.agentId));
    }
    const parts:DeliveryPart[]=[{text,audio:false,spoken:"",delay:typingDelayMs(text),buttons:buttons.length>0}];
    return {parts,buttons,mid:null,quote:false,reaction:null};
  }
  const products=behavior.interactiveMessages && Array.isArray(meta.social_product_ids) && !meta.social_store_url
    ? await import("./private-product-links").then(m=>m.privateProductLinks(client,input)).catch(()=>[]) : [];
  // Product actions are attached to the explanation, never to a question.
  const named=products.length>1 && products.every(p=>p.name.length<=20) &&
    new Set(products.map(p=>p.name.toLowerCase())).size===products.length;
  const buttons = products.length ? products.map((p,i)=>({
    type:"web_url" as const, title:products.length===1?"Ver produto":named?p.name:"Ver opção "+(i+1), url:p.url,
  })) : behavior.interactiveMessages && !/[?？]/.test(text.split(/\n{2,}/).at(-1) ?? text) ? privateButtons(meta) : [];
  const blocks=privateReplyParts(text,behavior.splitMessages);
  const parts:DeliveryPart[]=privateReplyPlan({
    behavior,run:{id:runId},conversationId,messages,providerMessageId:latest.provider_message_id,
    messageType:latest.message_type??"text",
  },blocks.join("\n\n"),buttons.length>0 && !products.length);
  if(products.length){
    const productIds=products.map(p=>p.id);
    const last=parts.at(-1);
    const candidate=last && /[?？]/.test(last.text) ? parts.at(-2) : last;
    const explanation=(products.length===1 || named) && products.length===(meta.social_product_ids as string[]).length &&
      candidate && !candidate.audio && candidate.text.length<=640 && !/[?？]/.test(candidate.text) ? candidate : null;
    if(explanation){
      explanation.buttons=true;
      explanation.productIds=productIds;
    }else{
      const caption=products.length===1 ? products[0].name+" na loja" :
        named ? (products.length===2?"Veja as duas opções na loja.":"Veja as três opções na loja.") :
        products.map((p,i)=>`Opção ${i+1} · ${p.name}`).join("\n");
      parts.push({text:caption,audio:false,spoken:"",delay:typingDelayMs(caption),buttons:true,productIds});
    }
  }else if(buttons.length && (parts.at(-1)?.audio || (parts.at(-1)?.text.length??0)>640)){
    parts[parts.length-1].buttons=false;
    const caption="Aqui está o catálogo.";
    parts.push({text:caption,audio:false,spoken:"",delay:typingDelayMs(caption),buttons:true});
  }
  if(behavior.proactiveMedia && typeof meta.social_photo_product==="string"){
    const item=await client.from("intelligence_memory").select("title,metadata").eq("organization_id",org)
      .eq("memory_type","sales_catalog_item").eq("id",meta.social_photo_product).maybeSingle();
    const product=item.data?.metadata;
    if(!item.error && product?.status==="active" && product.stock_status!=="out_of_stock" && Array.isArray(product.media)){
      const photo=product.media.find((m:Row)=>m && (m.kind==="image" || String(m.content_type).startsWith("image/")) &&
        typeof m.storage_url==="string" && m.storage_url.startsWith("https://"));
      if(photo)parts.push({photo:photo.storage_url,text:item.data?.title||"Foto do produto",audio:false,spoken:"",delay:800,buttons:false});
    }
  }
  const mid=latest.provider_message_id?.startsWith(String(meta.channel)+":")?
    latest.provider_message_id.slice(String(meta.channel).length+1):null;
  const quote=behavior.quoteReplyMode==="always"||behavior.quoteReplyMode==="smart"&&
    (meta.debounced===true || latest.message_type==="audio");
  const react=behavior.emojiReactions && typeof meta.social_reaction==="string" &&
    ["👍","❤️","😊","🎉","👏"].includes(meta.social_reaction) &&
    createHash("sha256").update(runId).digest().readUInt32BE(0)%100<behavior.reactionProbability;
  return {parts,buttons,mid:latest.message_type==="postback"?null:mid,quote,reaction:react?meta.social_reaction:null};
}

export function interactiveMessage(text:string,buttons:Row[]){
  return {attachment:{type:"template",payload:{template_type:"button",text,buttons}}};
}

export async function renderSocialVoice(client:SupabaseClient,behavior:WhatsappBehaviorConfig,input:{
  org:string;agentId:string;runId:string;conversationId:string;leadId:string|null;channel:string;
  index:number;total:number;spoken:string;internal:boolean;createdAt:string|null
}){
  const audio=await generateConnectyVoiceAudio({
    client,organizationId:input.org,userId:null,text:input.spoken,
    voiceId:behavior.audioVoiceId||null,voiceName:behavior.audioVoiceName||null,
    voicePublicOwnerId:behavior.audioVoicePublicOwnerId||null,voiceSource:behavior.audioVoiceSource||null,
    modelId:behavior.audioModelId||null,studioSettings:behavior.audioStudioSettings,
    source:"meta_social_agent",idempotencyKey:"meta-voice:"+input.runId+":"+input.index,
    metadata:{agentId:input.agentId,agentRunId:input.runId,conversationId:input.conversationId,
      leadId:input.leadId,agentScope:input.internal?"platform":"customer",channel:input.channel,
      audioChunkIndex:input.index,agentRunCreatedAt:input.createdAt,audioChunksTotal:input.total},
  });
  if(!audio.audioUrl?.startsWith("https://")) throw Error("Áudio indisponível.");
  return {url:audio.audioUrl,mediaId:audio.mediaId,objectKey:audio.objectKey};
}
