import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activityPresets, type AgentActivityId } from "@/lib/whatsapp/activity-presets";

export function readBusinessActivity(value: unknown): AgentActivityId | null {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(activityPresets, value) ? value as AgentActivityId : null;
}

/** The company's business activity: the whole team of the company is trained for it. */
export async function getCompanyActivity(client: SupabaseClient, organizationId: string) {
  const { data } = await client.from("organizations").select("business_activity").eq("id", organizationId).maybeSingle();
  return readBusinessActivity(data?.business_activity);
}

export async function setCompanyActivity(client: SupabaseClient, organizationId: string, activity: AgentActivityId, onlyIfEmpty = false) {
  let query = client.from("organizations")
    .update({ business_activity: activity, business_activity_set_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", organizationId);
  if (onlyIfEmpty) query = query.is("business_activity", null);
  const { error } = await query;
  if (error) throw new Error(`Não foi possível salvar o ramo de atuação: ${error.message}`);
}

/** Gives the activity chosen at signup to the account's companies that have none yet. */
export async function applyAccountActivity(client: SupabaseClient, userId: string, activity: AgentActivityId) {
  const { data } = await client.from("organizations").select("id")
    .eq("owner_id", userId).is("business_activity", null).neq("plan_code", "internal")
    .not("status", "in", "(archived,cancelled,canceled,deleted)");
  for (const row of data ?? []) await setCompanyActivity(client, row.id, activity, true);
}
