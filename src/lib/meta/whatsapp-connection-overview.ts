import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { summarizeOfficialConnections, type OfficialConnectionSummary } from "./whatsapp-connection-summary";

/** Caller supplies only organization IDs already authorized by the workspace/company guard. */
export async function officialConnectionSummaries(client: SupabaseClient, organizationIds: string[]): Promise<Record<string, OfficialConnectionSummary>> {
  const ids = [...new Set(organizationIds)];
  if (!ids.length) return {};
  try {
    const result = await client.from("meta_whatsapp_connections")
      .select("organization_id,status,coexistence,webhook_subscribed,display_phone,verified_name")
      .in("organization_id", ids);
    return Object.fromEntries(ids.map(id => [id, summarizeOfficialConnections(result.error ? null : (result.data ?? []).filter(row => row.organization_id === id))]));
  } catch {
    return Object.fromEntries(ids.map(id => [id, summarizeOfficialConnections(null)]));
  }
}
