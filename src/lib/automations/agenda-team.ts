import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAgentResponsibleHumans } from "@/lib/agents/responsible-human";
import { readBusinessActivity, getCompanyActivity } from "@/lib/client-os/business-activity";
import { activityLabel } from "@/lib/whatsapp/activity-profile";
import { normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";
import { agendaProfile } from "./agenda-profiles";

export type AgendaTeam = Awaited<ReturnType<typeof agendaTeam>>;

// Only project safe labels and availability. Never send prompts, private numbers or credentials.
export async function agendaTeam(client: SupabaseClient, org: string) {
  const activity = await getCompanyActivity(client, org);
  const [agents, instances] = await Promise.all([
    client.from("agent_registry").select("id,name,persona_name,metadata")
      .eq("organization_id",org).neq("status","archived"),
    client.from("whatsapp_instances").select("id,status,metadata")
      .eq("organization_id",org).neq("status","archived"),
  ]);
  if (agents.error || instances.error) throw new Error("Não foi possível consultar os atendentes da empresa.");
  if(instances.data.some(i=>i.status==="connected" && i.metadata?.admin_whatsapp===true)){
    const internal=await client.rpc("agenda_internal_channel_agents",{p_org:org}).select("id,name,persona_name,metadata");
    if(!internal.error && Array.isArray(internal.data)) agents.data.push(...internal.data);
  }
  const options = agents.data.filter(a => !a.metadata?.controls_all_whatsapp_agents).map(a => {
    const template = readBusinessActivity(a.metadata?.prompt_builder_config?.templateId);
    const connected = instances.data.some(i => {
      const m = i.metadata ?? {};
      return i.status === "connected" && [m.agent_id,m.agentId,m.whatsapp_agent_id,m.producer_agent_id,
        ...(Array.isArray(m.agent_ids) ? m.agent_ids : [])].includes(a.id);
    });
    const enabled = normalizeWhatsappBehaviorSettings(a.metadata?.whatsapp_behavior_config).agentEnabled;
    return { id: String(a.id), name: String(a.persona_name || a.name || "Atendente"),
      matches: Boolean(activity && activity === template), connected, enabled,
      notices: readAgentResponsibleHumans(a.metadata).some(person => person.notifyOperational) };
  });
  const matches = options.filter(a => a.connected && a.enabled && a.matches);
  return { activity, label: activity ? activityLabel(activity) : null, profile: agendaProfile(activity),
    options, suggestedId: matches.length === 1 ? matches[0].id : null };
}
