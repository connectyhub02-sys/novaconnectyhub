import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicAppUrl } from "@/lib/tracking/tracked-links";

type Row = Record<string,unknown>;

// A number in a message is never the destination of the link or proof of identity.
export function whatsappRequest(input:string) {
  const text=input.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  if(!text || /\b(?:nao|nunca|sem whatsapp|recuso|cancela|pare|prefiro (?:aqui|por aqui)|nao quero|desisti)\b/.test(text)
    || /\b(?:cpf|cnpj|boleto|pix|rastreio|cartao|cep|senha|documento|codigo)\b/.test(text))return false;
  const number=/^(?:\+?55[\s.-]?)?\(?[1-9]\d\)?[\s.-]?[2-9]\d{3,4}[\s.-]?\d{4}[.!]?$/.test(text);
  const channel=/\b(?:whats(?:\s*app|ap+)?|wpp|zap(?:zap)?|wats(?:app)?|whatsapp)\b/;
  if(number)return true;
  if(!channel.test(text))return /\b(?:me (?:chama|chame|chamar)|meu (?:numero|telefone|celular|contato))\b/.test(text)
    && /\d{2}\)?[\s.-]?[2-9]\d{3,4}[\s.-]?\d{4}/.test(text);
  if(/\b(?:problema|erro|bloqueado|parou|instalar|configurar|integracao|automacao|vender|funciona|sistema|bug|curso|robo)\b/.test(text))return false;
  return /\b(?:cham\w*|conversa\w*|fal\w*|atend\w*|continu\w*|prefiro|preferia|mand\w*|envi\w*|pass\w*|quero|vamos|melhor|pelo|pode ser|numero|link|contato|tem|qual|meu|seu|voces tem|ir pro|ir para)\b/.test(text)
    || text.replace(channel,"").replace(/[?.!, ]/g,"")==="";
}

export function companyNumber(value:unknown){
  let phone=String(value??"").replace(/@(?:s\.whatsapp\.net|c\.us)$/i,"").replace(/[()\s+.-]/g,"");
  if(/^55[1-9]\d[6-9]\d{7}$/.test(phone))phone=phone.slice(0,4)+"9"+phone.slice(4);
  return /^[1-9]\d{9,14}$/.test(phone)?phone:null;
}

async function destination(client:SupabaseClient,org:string,agent:string) {
  const {data,error}=await client.from("whatsapp_instances")
    .select("id,phone_number,metadata,connectyhub_api_visibility,connectyhub_api_client_id")
    .eq("organization_id",org).eq("status","connected").eq("metadata->>agent_id",agent);
  if(error)return null;
  const valid=data?.filter(i=>!i.connectyhub_api_client_id && i.connectyhub_api_visibility!=="api_customer" &&
    !i.metadata?.api_gateway && companyNumber(i.phone_number));
  return valid?.length===1 ? valid[0].id : null;
}

export async function whatsappOffer(client:SupabaseClient,org:string,agent:string,meta:Row,interactive:boolean) {
  const instance=await destination(client,org,agent).catch(()=>null);
  const text=instance ?
    "Para continuar comigo no WhatsApp, é só abrir o link e enviar a mensagem pronta. O código vincula as duas conversas." :
    "Não consegui confirmar o WhatsApp do atendimento agora. Podemos continuar por aqui?";
  return {text,metadata:{...meta,social_store_url:null,social_photo_product:null,social_reaction:null,
    social_suggested_reply_text:text,social_reply_bubbles:[text],
    ...(instance?{private_whatsapp_instance:instance,private_whatsapp_button:interactive}:{})}};
}

export const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
export const codeFor=(token:string)=>hash("whatsapp:"+token).slice(0,24);
export async function makeWhatsappLink(client:SupabaseClient,input:{
  org:string; agentId:string; conversationId:string; runId:string; meta:Row;
}){
  const {org,agentId,conversationId,runId,meta}=input;
  const instance=await destination(client,org,agentId);
  if(!instance || instance!==meta.private_whatsapp_instance || !meta.leadId || conversationId!==meta.conversationId
    || !["instagram_direct","facebook_messenger"].includes(String(meta.channel)) ||
    meta.social_approval_source!=="agent_channel_configuration" || meta.comment_automation || meta.social_follow_up)
    throw Error("Destino do atendimento indisponível.");
  const token=randomBytes(24).toString("hex");
  const url=new URL("/r/whatsapp/"+token,getPublicAppUrl());
  if(url.protocol!=="https:")throw Error("Link de atendimento indisponível.");
  const {error}=await client.from("private_whatsapp_handoffs").insert({
    token_hash:hash(token),code_hash:hash(codeFor(token)),organization_id:org,agent_id:agentId,run_id:runId,
    source_lead:meta.leadId,source_thread:conversationId,source_channel:meta.channel,instance_id:instance,
  });
  if(error)throw Error("Não foi possível preparar a passagem para o WhatsApp.");
  return url.href;
}
