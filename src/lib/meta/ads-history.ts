import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { historyEntry, type HistoryEntry } from "./ads-history-model";

/** The last changes to ads made through the panel, the API or Max, with who made each one. Reads only. */
export async function listHistory(client: SupabaseClient, organizationId: string, before?: string | null) {
  let query = client.from("maintenance_audit_logs").select("id,actor_id,event_type,metadata,created_at")
    .like("event_type", "meta%").eq("metadata->>organization_id", organizationId).order("created_at", { ascending: false }).limit(100);
  if (before && !Number.isNaN(Date.parse(before))) query = query.lt("created_at", new Date(before).toISOString());
  const rows = await query;
  if (rows.error) throw Error("Não foi possível abrir o histórico.");
  const actors = [...new Set((rows.data ?? []).map(r => r.actor_id).filter((v): v is string => typeof v === "string"))];
  const people = actors.length ? await client.from("profiles").select("id,full_name,email").in("id", actors) : { data: [], error: null };
  const names = new Map((people.data ?? []).map(p => [String(p.id), String(p.full_name || p.email || "Usuário")]));
  const entries = (rows.data ?? []).map(r => historyEntry(r, r.actor_id ? names.get(String(r.actor_id)) ?? "Usuário" : "Sistema (Max ou API)")).filter((e): e is HistoryEntry => Boolean(e));
  return { entries, more: (rows.data ?? []).length === 100 ? (rows.data ?? [])[99].created_at : null };
}
