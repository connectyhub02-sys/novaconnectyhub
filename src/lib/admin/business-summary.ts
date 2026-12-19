import type { SupabaseClient } from "@supabase/supabase-js";

export type PlatformBusinessSummary = {
  stores: number | null;
  orders30d: number | null;
  paidOrders30d: number | null;
  clientAgents: number | null;
  internalAgents: number | null;
};

async function count(query: PromiseLike<{ count: number | null; error: unknown }>) {
  const { count: total, error } = await query;
  return error ? null : total ?? 0;
}

/** Stores, orders and agents across every company, for the admin Início. Unknown values stay null. */
export async function getPlatformBusinessSummary(client: SupabaseClient): Promise<PlatformBusinessSummary> {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [skus, orders30d, paidOrders30d, clientAgents, internalAgents] = await Promise.all([
    client.from("sales_catalog_skus").select("organization_id").limit(20000),
    count(client.from("sales_catalog_orders").select("id", { count: "exact", head: true }).gte("created_at", since)),
    count(client.from("sales_catalog_orders").select("id", { count: "exact", head: true }).gte("created_at", since).eq("payment_status", "confirmed")),
    count(client.from("agent_registry").select("id", { count: "exact", head: true }).eq("scope", "organization").neq("status", "archived")),
    count(client.from("agent_registry").select("id", { count: "exact", head: true }).eq("scope", "platform").neq("status", "archived")),
  ]);
  const stores = skus.error ? null : new Set((skus.data ?? []).map(row => row.organization_id as string)).size;
  return { stores, orders30d, paidOrders30d, clientAgents, internalAgents };
}
