import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { skills } from "@/lib/client-os/team";
import { agencyRoles } from "@/lib/agent-catalog/roles";
import { agentPromptTemplates } from "@/lib/whatsapp/agent-prompt-templates";

export type FormationStatus = "empty" | "training" | "trained";
export type FormationSkill = { name: string; description: string };
export type Formation = {
  id: string; roleId: string; activityId: string; status: FormationStatus; version: number;
  skills: FormationSkill[]; knowledge: string; updatedAt: string;
};

/** Office roles trained per business activity. Max coordinates them and has no formation of his own. */
export const schoolRoles = [
  ...skills.filter((s) => s.id !== "coordination")
    .map((s) => ({ id: s.id, name: s.specialist, sector: s.sector, title: s.title, operational: true })),
  ...agencyRoles,
];
export const schoolActivities = agentPromptTemplates.map((a) => ({ id: a.id, label: a.label, kind: a.kind }));

const statuses = new Set<FormationStatus>(["empty", "training", "trained"]);

function readSkills(value: unknown): FormationSkill[] {
  return Array.isArray(value) ? value.flatMap((item) => {
    const name = typeof item?.name === "string" ? item.name.trim().slice(0, 80) : "";
    const description = typeof item?.description === "string" ? item.description.trim().slice(0, 600) : "";
    return name ? [{ name, description }] : [];
  }).slice(0, 40) : [];
}

function toFormation(row: Record<string, unknown>): Formation {
  return {
    id: String(row.id), roleId: String(row.role_id), activityId: String(row.activity_id),
    status: statuses.has(row.status as FormationStatus) ? row.status as FormationStatus : "empty",
    version: Number(row.version) || 0, skills: readSkills(row.skills),
    knowledge: typeof row.knowledge === "string" ? row.knowledge : "", updatedAt: String(row.updated_at),
  };
}

/** Every role has an (empty) formation in every activity; new roles and activities appear on their own. */
export async function listFormations(client: SupabaseClient): Promise<Formation[]> {
  const rows = schoolRoles.flatMap((role) => schoolActivities.map((activity) => ({ role_id: role.id, activity_id: activity.id })));
  const { error: seedError } = await client.from("agent_school_formations")
    .upsert(rows, { onConflict: "role_id,activity_id", ignoreDuplicates: true });
  if (seedError) throw new Error(`Não foi possível preparar a escola: ${seedError.message}`);
  const all: Formation[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("agent_school_formations")
      .select("id,role_id,activity_id,status,version,skills,knowledge,updated_at").order("activity_id").range(from, from + 999);
    if (error) throw new Error(`Não foi possível ler a escola: ${error.message}`);
    all.push(...(data ?? []).map(toFormation));
    if (!data || data.length < 1000) break;
  }
  return all;
}

export async function saveFormation(client: SupabaseClient, input: { id: string; status: unknown; skills: unknown; knowledge: unknown; userId: string }) {
  const status = statuses.has(input.status as FormationStatus) ? input.status as FormationStatus : null;
  if (!status) throw new Error("Situação inválida.");
  const knowledge = typeof input.knowledge === "string" ? input.knowledge.slice(0, 20000) : "";
  const list = readSkills(input.skills);
  if (status === "trained" && (!list.length || knowledge.trim().length < 40)) {
    throw new Error("Para marcar como formado, cadastre ao menos uma skill e o conhecimento do ramo.");
  }
  const { data: current } = await client.from("agent_school_formations").select("version,status").eq("id", input.id).maybeSingle();
  if (!current) throw new Error("Formação não encontrada.");
  // Each time a formation is (re)published as trained it gets a new version.
  const version = status === "trained" ? Number(current.version) + 1 : Number(current.version);
  const { data, error } = await client.from("agent_school_formations")
    .update({ status, skills: list, knowledge, version, updated_by: input.userId, updated_at: new Date().toISOString() })
    .eq("id", input.id).select("id,role_id,activity_id,status,version,skills,knowledge,updated_at").maybeSingle();
  if (error || !data) throw new Error("Não foi possível salvar a formação.");
  return toFormation(data);
}

/** Formation statuses of one activity, for the client's team. */
export async function activityFormations(client: SupabaseClient, activityId: string) {
  const { data } = await client.from("agent_school_formations").select("role_id,status,version").eq("activity_id", activityId);
  return new Map((data ?? []).map((row) => [String(row.role_id), { status: row.status as FormationStatus, version: Number(row.version) || 0 }]));
}
