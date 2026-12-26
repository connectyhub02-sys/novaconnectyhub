import type { SupabaseClient } from "@supabase/supabase-js";

const states = ["open", "working", "owner", "resolved"] as const;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function listSupportCases(client: SupabaseClient, filter = "open") {
  let query = client.from("support_cases").select("id,subject,summary,tried,evidence,state,resolution,lesson,conversation_id,lead_id,organization_id,created_at,updated_at,resolved_at,lead:leads(display_name,phone_number),organization:organizations(name)").order("created_at", { ascending: false }).limit(50);
  query = filter === "all" ? query : filter === "resolved" ? query.eq("state", "resolved") : query.neq("state", "resolved");
  const { data, error } = await query;
  if (error) throw new Error("Não foi possível ler os casos de suporte.");
  return { cases: data ?? [] };
}
/** What was solved is written down, and also what the clone Eliane lacked to solve it by herself. */
export async function updateSupportCase(client: SupabaseClient, body: Record<string, unknown>) {
  const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 1500) : ""), state = states.find(s => s === body.state);
  if (!uuid.test(String(body.id)) || !state) throw new Error("Informe o caso e a situação.");
  if (state === "resolved" && text(body.resolution).length < 5) throw new Error("Escreva como foi resolvido.");
  const now = new Date().toISOString();
  const { data, error } = await client.from("support_cases").update({ state, updated_at: now, resolved_at: state === "resolved" ? now : null, ...(text(body.resolution) ? { resolution: text(body.resolution) } : {}), ...(text(body.lesson) ? { lesson: text(body.lesson) } : {}) }).eq("id", String(body.id)).select("id,state,conversation_id").maybeSingle();
  if (error || !data) throw new Error("Caso não encontrado.");
  return data;
}
