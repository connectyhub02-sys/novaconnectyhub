import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

/** Whether the company has Google connected and which advertiser account was chosen; no secrets leave the server. */
export async function googleAdsConnection(organizationId: string) {
  const { data } = await createServiceClient().from("organization_integrations").select("status,metadata").eq("organization_id", organizationId).eq("provider_id", "google-growth").maybeSingle(), m = (data?.metadata ?? {}) as Record<string, unknown>;
  return { connected: data?.status === "connected", accessible: Array.isArray(m.accessible_customers) ? m.accessible_customers.filter((id): id is string => typeof id === "string") : [], selected: typeof m.selected_customer_id === "string" && m.selected_customer_id ? m.selected_customer_id : null };
}
