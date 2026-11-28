import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { organizationAnalyticsToken } from "./organization-analytics";

/** The admin's Google reports follow its own Central Google selection, never a customer's grant. */
export async function platformGoogleConnection(permission: "analytics.readonly" | "webmasters.readonly") {
  const client = createServiceClient();
  const org = await client.from("organizations").select("id").eq("slug", "connectyhub-platform-whatsapp").eq("plan_code", "internal").eq("status", "active").maybeSingle();
  if (org.error) throw new Error("Não foi possível consultar a operação própria.");
  if (!org.data) return null;
  const connection = await client.from("organization_integrations").select("id,status").eq("organization_id", org.data.id).eq("provider_id", "google-growth").maybeSingle();
  if (connection.error) throw new Error("Não foi possível consultar a conexão própria do Google.");
  // The legacy reader remains available only before the own-operation OAuth connection exists.
  if (!connection.data) return null;
  const { token, integration } = await organizationAnalyticsToken(client, org.data.id, permission);
  const metadata = integration.metadata || {};
  if (permission === "analytics.readonly" && !/^\d{1,20}$/.test(metadata.analytics_property_id || "")) throw new Error("Selecione a propriedade do Analytics na Central Google.");
  if (permission === "webmasters.readonly" && !metadata.search_console_site_url) throw new Error("Selecione a propriedade do Search Console na Central Google.");
  return { token, propertyId: String(metadata.analytics_property_id || ""), measurementId: String(metadata.analytics_measurement_id || ""), site: String(metadata.search_console_site_url || "") };
}
