import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
export type ChannelMember = {lead_id:string; conversation_id:string; channel:string; group_id:string; confirmation_source?:string};
type Thread = {id:string; lead_id:string; organization_id:string; channel:string; provider:string;
  provider_chat_id:string|null; whatsapp_instance_id:string|null; metadata:Row|null;
  instance?: {connectyhub_api_visibility:string|null;connectyhub_api_client_id:string|null;metadata:Row|null;status:string}|null};

export function privateThread(row:Thread, org:string) {
  if(row.organization_id!==org || !row.lead_id || row.metadata?.is_group_chat || row.metadata?.chat_kind==="group" || row.metadata?.isGroupChat || row.metadata?.is_group ||
     /@(?:g\.us|broadcast|newsletter)/i.test(row.provider_chat_id??"")) return false;
  if (row.channel==="instagram_direct" || row.channel==="facebook_messenger")
    return row.provider==="meta" && !row.whatsapp_instance_id;
  const i=row.instance;
  return Boolean(row.channel==="whatsapp" && row.whatsapp_instance_id && i && i.status!=="archived" &&
    !i.connectyhub_api_client_id && i.connectyhub_api_visibility!=="api_customer" && !i.metadata?.api_gateway &&
    (i.metadata?.client_agent===true || i.metadata?.agent_id || i.metadata?.created_from==="client_dashboard"));
}

export async function privateThreads(client:SupabaseClient,org:string,ids:string[]) {
  const rows=await client.from("conversations")
    .select("id,lead_id,organization_id,channel,provider,provider_chat_id,whatsapp_instance_id,metadata,instance:whatsapp_instances!whatsapp_instance_id(status,connectyhub_api_visibility,connectyhub_api_client_id,metadata,organization_id)")
    .eq("organization_id",org).in("id",ids);
  if(rows.error) throw Error("Conversas indisponíveis.");
  return (rows.data as unknown as (Thread & {instance?: {organization_id:string}|null})[])
    .filter(r=>privateThread(r,org) && (!r.instance || r.instance.organization_id===org));
}

export async function linkedChannels(client:SupabaseClient,org:string,leadId:string,
  whatsapp?:{conversationId:string;instanceId:string;agentId:string}) {
  const columns="group_id,lead_id,conversation_id,channel,confirmation_source";
  const own=await client.from("lead_private_channels").select(columns).eq("organization_id",org).eq("lead_id",leadId).maybeSingle();
  if(own.error) throw Error("Vínculo indisponível.");
  if(!own.data) return [];
  if(whatsapp && (own.data.channel!=="whatsapp" || own.data.conversation_id!==whatsapp.conversationId))return [];
  const rows=await client.from("lead_private_channels").select(columns).eq("organization_id",org).eq("group_id",own.data.group_id);
  if(rows.error) throw Error("Canais indisponíveis.");
  const members=rows.data as ChannelMember[];
  const threads=await privateThreads(client,org,members.map(m=>m.conversation_id));
  if(whatsapp && !threads.some(t=>t.id===whatsapp.conversationId && t.lead_id===leadId && t.channel==="whatsapp"
    && t.whatsapp_instance_id===whatsapp.instanceId && t.instance?.status==="connected"
    && t.instance.metadata?.agent_id===whatsapp.agentId))return [];
  const valid=members.filter(m=>threads.some(t=>t.id===m.conversation_id && t.lead_id===m.lead_id && t.channel===m.channel));
  return valid.some(m=>m.lead_id===leadId && (!whatsapp || m.conversation_id===whatsapp.conversationId)) ? valid : [];
}

// Only bounded, non-transactional context enters the agent. Never copy addresses,
// contact or payment fields from another channel into the current lead.
function safeSnippet(value:unknown) {
  if(typeof value!=="string" || /https?:|@|\d(?:[\d .()/-]*\d){5}|senha|cartão|c[oó]digo|endere[cç]o|documento|\bpix\b|\bcpf\b/i.test(value)) return "";
  return value.replace(/\s+/g," ").trim().slice(0,300);
}

export function memorySummary(metadata: Row | null) {
  const memory=metadata?.lead_memory as Row|undefined;
  return safeSnippet(memory?.summary) || safeSnippet(metadata?.ai_summary);
}

export async function sharedPrivateContext(client:SupabaseClient,org:string,leadId:string,conversationId:string) {
  const members=await linkedChannels(client,org,leadId);
  if(!members.some(m=>m.lead_id===leadId && m.conversation_id===conversationId)) return [];
  const others=members.filter(m=>m.lead_id!==leadId);
  if(!others.length) return [];
  const [leads,messages]=await Promise.all([
    client.from("leads").select("id,channel,status,metadata").eq("organization_id",org).in("id",others.map(m=>m.lead_id)),
    client.from("conversation_messages").select("conversation_id,lead_id,text_content,occurred_at").eq("organization_id",org)
      .in("conversation_id",others.map(m=>m.conversation_id)).eq("direction","inbound")
      .order("occurred_at",{ascending:false}).limit(12),
  ]);
  if(leads.error||messages.error) return [];
  return others.flatMap(m=>{
    const lead=leads.data.find(l=>l.id===m.lead_id && l.channel===m.channel);
    if(!lead||lead.status==="archived"||lead.metadata?.merged_into||lead.metadata?.social_opt_out||lead.metadata?.opt_out?.requested_at) return [];
    const recent=messages.data.filter(r=>r.conversation_id===m.conversation_id && r.lead_id===m.lead_id)
      .slice(0,3).reverse().map(r=>safeSnippet(r.text_content)).filter(Boolean);
    return [{channel:m.channel,summary:memorySummary(lead.metadata),recent}];
  });
}
