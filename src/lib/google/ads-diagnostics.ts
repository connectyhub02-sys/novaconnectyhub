import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
export type AdsDiagnostics = { account: { id: string; descriptiveName?: string; manager: boolean; currencyCode?: string; timeZone?: string; status?: string }; children: { id: string; descriptiveName: string; manager: boolean; status: string }[]; conversions: { id: string; name: string; type: string; status: string; category: string }[]; detailError?: string };
export async function adsDiagnostics(client: SupabaseClient, organizationId: string): Promise<AdsDiagnostics> {
  const { token, integration } = await organizationAnalyticsToken(client, organizationId, "adwords");
  const customerId = String(integration.metadata?.selected_customer_id || "");
  if (!/^\d{10}$/.test(customerId)) throw new Error("Selecione uma conta Google Ads desta conexão.");
  const config = await loadGoogleGuidedOAuthConfig({ client });
  const run = async (query: string) => {
    const response = await fetch(`https://googleads.googleapis.com/v24/customers/${customerId}/googleAds:search`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${token}`, ...(config.developerToken ? { "developer-token": config.developerToken } : {}), "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
    if (!response.ok) throw new Error(`O Google não permitiu consultar esta conta (HTTP ${response.status}). Verifique o acesso da conta conectada.`);
    return response.json();
  };
  const identity = await run("SELECT customer.id, customer.descriptive_name, customer.manager, customer.currency_code, customer.time_zone, customer.status FROM customer LIMIT 1");
  const account = identity.results?.[0]?.customer;
  if (!account) throw new Error("O Google não retornou a conta selecionada.");
  const result: AdsDiagnostics = { account, children: [], conversions: [] };
  try {
    if (account.manager) {
      const data = await run("SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager, customer_client.status FROM customer_client WHERE customer_client.level = 1 LIMIT 100");
      result.children = (data.results ?? []).map((row: { customerClient: AdsDiagnostics["children"][number] }) => row.customerClient);
    } else {
      const data = await run("SELECT conversion_action.id, conversion_action.name, conversion_action.status, conversion_action.type, conversion_action.category FROM conversion_action WHERE conversion_action.status != 'REMOVED' LIMIT 100");
      result.conversions = (data.results ?? []).map((row: { conversionAction: AdsDiagnostics["conversions"][number] }) => row.conversionAction);
    }
  } catch { result.detailError = account.manager ? "Não foi possível listar as contas vinculadas." : "Não foi possível consultar as ações de conversão desta conta."; }
  return result;
}
