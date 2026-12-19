import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activityLabel } from "@/lib/whatsapp/activity-profile";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { getCompanyActivity } from "./business-activity";

const cache = new Map<string, { at: number; lines: string[] }>();
const ttl = 60_000;

/**
 * Instructions from the Agent School for one role in the company's business activity.
 * Only formations published as trained reach the agents; empty or in-progress ones add nothing.
 */
export async function loadFormationLines(client: SupabaseClient, organizationId: string, roleId: string): Promise<string[]> {
  const key = `${organizationId}:${roleId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.lines;
  const activity = await getCompanyActivity(client, organizationId);
  let lines: string[] = [];
  if (activity) {
    const { data } = await client.from("agent_school_formations").select("status,version,skills,knowledge")
      .eq("role_id", roleId).eq("activity_id", activity).maybeSingle();
    if (data?.status === "trained") lines = formationLines(activity, Number(data.version) || 1, data.skills, String(data.knowledge ?? ""));
  }
  cache.set(key, { at: Date.now(), lines });
  return lines;
}

export function formationLines(activity: AgentActivityId, version: number, skills: unknown, knowledge: string) {
  const list = Array.isArray(skills) ? skills.filter((s) => typeof s?.name === "string" && s.name.trim()) : [];
  return [
    `Formação da Escola de Agentes ConnectyHub para o ramo ${activityLabel(activity) ?? activity} (versão ${version}). Use-a como base do seu trabalho; as instruções da empresa e do dono continuam valendo acima dela.`,
    ...(list.length ? ["Skills desta formação:", ...list.map((s: { name: string; description?: string }) => `- ${s.name.trim()}${s.description?.trim() ? `: ${s.description.trim()}` : ""}`)] : []),
    ...(knowledge.trim() ? ["Conhecimento do ramo:", knowledge.trim()] : []),
  ];
}
