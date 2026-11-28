import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { scopeGranted, serviceAvailable } from "./services-policy";
import { withServiceLease } from "./services-store";
import { syncMerchantProducts } from "./merchant-service";
export async function runGoogleMerchantSync(client: SupabaseClient) {
  const due = await client.from("google_service_connections").select("organization_id").eq("service", "merchant").eq("automatic", true).or(`last_run_at.is.null,last_run_at.lt.${new Date(Date.now() - 240000).toISOString()}`).order("last_run_at", { ascending: true, nullsFirst: true }).limit(1);
  if (due.error) throw new Error("Não foi possível consultar as sincronizações Google.");
  const results = [];
  for (const row of due.data || []) {
    try {
      results.push(await withServiceLease(client, row.organization_id, "merchant", async (current, save) => {
        if (!current.automatic || current.config.disabled) return { skipped: "paused" };
        try {
          await assertOrganizationFeatureAccess({ client, organizationId: row.organization_id, featureCode: "google_ads_analytics" });
          const { token, integration } = await organizationAnalyticsToken(client, row.organization_id, null);
          if (!scopeGranted(integration.scopes || [], "content")) throw new Error("Autorize o Merchant Center novamente.");
          // Re-derive the URL from the tenant instead of trusting a stored/caller URL.
          const company = await client.from("organizations").select("id,slug,status,plan_code").eq("id", row.organization_id).single();
          if (company.error || !company.data || company.data.status !== "active") throw new Error("A operação não está ativa para sincronização.");
          const siteUrl = `https://www.connectyhub.com.br/loja/${encodeURIComponent(company.data.slug || company.data.id)}`;
          const platform = company.data.slug === "connectyhub-platform-whatsapp" && company.data.plan_code === "internal";
          if (!serviceAvailable("merchant", platform)) throw new Error("Aguardando verificação das permissões Merchant pelo Google.");
          const result = await syncMerchantProducts(client, token, current, siteUrl, platform ? "https://www.connectyhub.com.br/" : siteUrl);
          await save({ last_run_at: new Date().toISOString(), last_result: result });
          return { organizationId: row.organization_id, sent: result.sent, removed: result.removed, pending: result.pending, errors: result.errors.length };
        } catch (e) {
          const error = e instanceof Error ? e.message : "Sincronização indisponível.";
          await save({ last_run_at: new Date().toISOString(), last_result: { error } });
          return { organizationId: row.organization_id, error };
        }
      }));
    } catch (e) { results.push({ organizationId: row.organization_id, error: e instanceof Error ? e.message : "Operação indisponível." }); }
  }
  return results;
}
