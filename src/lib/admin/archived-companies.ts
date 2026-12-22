import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ArchivedCompany = { id: string; name: string; ownerEmail: string | null; mainCompany: string | null; archivedAt: string | null; agents: number };

/** Copies of one company created by an old registration fault carry metadata.duplicate_of and are not listed.
 * Companies a client deleted. For the client they are gone; the ConnectyHub keeps every record and can restore them. */
export async function listArchivedCompanies(client: SupabaseClient): Promise<ArchivedCompany[]> {
  const { data, error } = await client.from("organizations").select("id,name,owner_id,billing_organization_id,updated_at")
    .eq("status", "archived").neq("plan_code", "internal").is("metadata->>duplicate_of", null)
    .order("updated_at", { ascending: false }).limit(100);
  if (error || !data?.length) return [];
  const owners = [...new Set(data.map(o => o.owner_id).filter(Boolean))];
  const mains = [...new Set(data.map(o => o.billing_organization_id).filter(Boolean))];
  const ids = data.map(o => o.id);
  const [profiles, parents, agents] = await Promise.all([
    owners.length ? client.from("profiles").select("id,email").in("id", owners) : { data: [] },
    mains.length ? client.from("organizations").select("id,name").in("id", mains) : { data: [] },
    client.from("agent_registry").select("organization_id").in("organization_id", ids).contains("metadata", { archived_with_company: true }),
  ]);
  return data.map(o => ({
    id: o.id, name: o.name, archivedAt: o.updated_at,
    ownerEmail: (profiles.data ?? []).find(p => p.id === o.owner_id)?.email ?? null,
    mainCompany: (parents.data ?? []).find(p => p.id === o.billing_organization_id)?.name ?? null,
    agents: (agents.data ?? []).filter(a => a.organization_id === o.id).length,
  }));
}

/** Brings the company back with the agents that were archived together with it. */
export async function restoreArchivedCompany(client: SupabaseClient, id: string) {
  const now = new Date().toISOString();
  const { data } = await client.from("organizations").update({ status: "active", updated_at: now })
    .eq("id", id).eq("status", "archived").neq("plan_code", "internal").select("id").maybeSingle();
  if (!data) return false;
  const { data: agents } = await client.from("agent_registry").select("id,metadata").eq("organization_id", id).contains("metadata", { archived_with_company: true });
  for (const agent of agents ?? []) {
    const meta = { ...(agent.metadata ?? {}) } as Record<string, unknown>;
    const previous = typeof meta.archived_previous_status === "string" ? meta.archived_previous_status : "paused";
    delete meta.archived_with_company; delete meta.archived_previous_status; delete meta.archived_at;
    await client.from("agent_registry").update({ status: previous === "archived" ? "paused" : previous, metadata: { ...meta, restored_at: now }, updated_at: now }).eq("id", agent.id);
  }
  return true;
}
