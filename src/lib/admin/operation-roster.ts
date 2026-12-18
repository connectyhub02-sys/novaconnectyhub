import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

type InternalAgent = { id:string; name:string; persona_name:string|null; scope:string; organization_id:string|null; status:string; metadata:{admin_whatsapp?:boolean; agent_kind?:string}|null };
type InternalChannel = { organization_id:string; status:string; metadata:{admin_whatsapp?:boolean; agent_id?:string}|null };

export function internalRoster(org:string, agents:InternalAgent[], channels:InternalChannel[]|null) {
  const available = new Map<string,boolean>();
  for (const channel of channels ?? []) {
    const id = channel.metadata?.agent_id;
    if (!id || channel.organization_id !== org || channel.status==="archived" || channel.metadata?.admin_whatsapp!==true) continue;
    available.set(id,available.get(id)===true || channel.status==="connected");
  }
  return agents.filter(a=>org && a.scope==="platform" && a.organization_id===null && a.status!=="archived" &&
    a.metadata?.admin_whatsapp===true && a.metadata.agent_kind==="whatsapp").map(a=>({
    id:a.id, name:a.persona_name?.trim() || a.name,
    channel:!channels ? "Canal sem confirmação" : available.get(a.id) ? "WhatsApp conectado" :
      available.has(a.id) ? "WhatsApp desconectado" : "Sem vínculo confirmado",
    paused:a.status==="paused",
  }));
}

// Caller verifies platform access and resolves the internal organization server-side.
export async function getInternalRoster(org:string) {
  const client=createServiceClient();
  const [agents, channels]=await Promise.all([
    client.from("agent_registry").select("id,name,persona_name,scope,organization_id,status,metadata")
      .eq("scope","platform").is("organization_id",null).neq("status","archived")
      .contains("metadata",{admin_whatsapp:true,agent_kind:"whatsapp"}).order("created_at"),
    client.from("whatsapp_instances").select("organization_id,status,metadata")
      .eq("organization_id",org).contains("metadata",{admin_whatsapp:true}).neq("status","archived"),
  ]);
  if (agents.error || !agents.data) return null;
  return internalRoster(org,agents.data,channels.error ? null : channels.data);
}
