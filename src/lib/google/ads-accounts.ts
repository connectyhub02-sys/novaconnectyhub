import "server-only";
import { resourceAllowed } from "@/lib/client-os/resource-exclusions";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { loadGoogleGuidedOAuthConfig, saveOAuthCredentials, deleteOAuthCredentials, logIntegrationAction } from "@/lib/client-os/guided-oauth";

export type GoogleAdsAccount = { id: string; name: string; manager: boolean; status: string; loginCustomerId: string | null; available: boolean };
type Config = Awaited<ReturnType<typeof loadGoogleGuidedOAuthConfig>>;
export async function googleAdsRead(token: string, config: Config, customerId: string, query: string, loginCustomerId: string | null = null) {
  if (!/^\d{10}$/.test(customerId) || (loginCustomerId && !/^\d{10}$/.test(loginCustomerId))) throw new Error("Escolha uma conta Google Ads válida.");
  const r = await fetch(`https://googleads.googleapis.com/${config.apiVersion}/customers/${customerId}/googleAds:search`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(config.developerToken ? { "developer-token": config.developerToken } : {}), ...(loginCustomerId ? { "login-customer-id": loginCustomerId } : {}) },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`O Google não disponibilizou esta conta (HTTP ${r.status}). Ela pode estar em cadastro ou sem acesso para consulta.`);
  return r.json();
}
export async function discoverGoogleAdsAccounts(token: string, config: Config, metadata?: unknown) {
  const r = await fetch(`https://googleads.googleapis.com/${config.apiVersion}/customers:listAccessibleCustomers`, { cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, ...(config.developerToken ? { "developer-token": config.developerToken } : {}) } });
  if (!r.ok) throw new Error("O Google não permitiu listar as contas Ads desta conexão.");
  const data = await r.json();
  const ids = (Array.isArray(data.resourceNames) ? data.resourceNames : []).map((name: string) => /^customers\/(\d{10})$/.exec(name)?.[1]).filter(Boolean) as string[];
  const accounts = new Map<string, GoogleAdsAccount>();
  const notices: string[] = ids.length > 20 ? ["Mostrando as primeiras 20 contas de acesso direto."] : [];
  for (const id of ids.slice(0, 20)) {
    if (!resourceAllowed(metadata, "google_ads", id)) continue;
    try {
      const identity = await googleAdsRead(token, config, id, "SELECT customer.id, customer.descriptive_name, customer.manager, customer.status FROM customer LIMIT 1");
      const customer = identity.results?.[0]?.customer;
      if (!customer) throw new Error("Conta indisponível");
      accounts.set(id, { id, name: customer.descriptiveName || id, manager: customer.manager === true, status: customer.status || "UNKNOWN", loginCustomerId: null, available: true });
      if (customer.manager) {
        try {
          const hierarchy = await googleAdsRead(token, config, id, "SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager, customer_client.status FROM customer_client WHERE customer_client.level > 0 LIMIT 1000");
          if (hierarchy.results?.length >= 1000) notices.push(`A hierarquia de ${id} excede o limite desta consulta.`);
          for (const row of hierarchy.results ?? []) {
            const child = row.customerClient;
            if (!child || !/^\d{10}$/.test(child.id) || accounts.has(child.id) || !resourceAllowed(metadata, "google_ads", child.id)) continue;
            accounts.set(child.id, { id: child.id, name: child.descriptiveName || child.id, manager: child.manager === true, status: child.status || "UNKNOWN", loginCustomerId: id, available: true });
          }
        } catch { notices.push(`Não foi possível listar as contas vinculadas à administradora ${id}.`); }
      }
    } catch {
      if (!accounts.has(id)) accounts.set(id, { id, name: "Cadastro incompleto ou acesso indisponível", manager: false, status: "UNAVAILABLE", loginCustomerId: null, available: false });
    }
  }
  return { accounts: [...accounts.values()], notices };
}
export async function selectGoogleAdvertiser(client: SupabaseClient, organizationId: string, actorId: string, customerId: string) {
  const { token, integration } = await organizationAnalyticsToken(client, organizationId, "adwords");
  const config = await loadGoogleGuidedOAuthConfig({ client });
  if (!resourceAllowed(integration.metadata, "google_ads", customerId)) throw new Error("Esta conta foi excluída desta operação.");
  const { accounts } = await discoverGoogleAdsAccounts(token, config, integration.metadata);
  const selected = accounts.find(a => a.id === customerId && a.available && !a.manager && a.status === "ENABLED");
  if (!selected) throw new Error("Escolha uma conta anunciante ativa desta conexão. Contas administradoras e cadastros incompletos não veiculam campanhas próprias.");
  await googleAdsRead(token, config, selected.id, "SELECT customer.id FROM customer LIMIT 1", selected.loginCustomerId);
  const updated = await client.from("organization_integrations").update({ external_account_id: selected.id, external_account_label: selected.name, metadata: { ...integration.metadata, selected_customer_id: selected.id, selected_login_customer_id: selected.loginCustomerId, selected_customer_name: selected.name, accessible_customers: accounts.filter(a => a.available).map(a => a.id) }, updated_at: new Date().toISOString() }).eq("id", integration.id).eq("organization_id", organizationId).eq("updated_at", integration.updated_at).select("id").maybeSingle();
  if (updated.error || !updated.data) throw new Error("A conexão mudou. Atualize e tente novamente.");
  await saveOAuthCredentials({ client, organizationId, actorId, credentials: [{ integrationId: "google-ads", envName: "GOOGLE_ADS_CUSTOMER_ID", label: "Google Ads Customer ID", kind: "identifier", requirement: "recommended", value: selected.id }, { integrationId: "google-ads", envName: "GOOGLE_ADS_LOGIN_CUSTOMER_ID", label: "Google Ads manager de acesso", kind: "identifier", requirement: "optional", value: selected.loginCustomerId || "" }] });
  if (!selected.loginCustomerId) await deleteOAuthCredentials({ client, organizationId, integrationId: "google-ads", envNames: ["GOOGLE_ADS_LOGIN_CUSTOMER_ID"] });
  await logIntegrationAction({ client, organizationId, organizationIntegrationId: integration.id, providerId: "google-growth", actorId, action: "oauth.selection.updated", metadata: { selected_customer_id: selected.id, selected_login_customer_id: selected.loginCustomerId } });
  return selected;
}
