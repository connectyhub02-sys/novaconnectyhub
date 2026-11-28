import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { loadGoogleGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { googleAdsRead } from "./ads-accounts";
import { conversionCreate, conversionDestination, preparedConversionName, savedConversion, type PreparedAdsConversion } from "./growth-policy";

export const conversionFields = "conversion_action.resource_name, conversion_action.name, conversion_action.status, conversion_action.category, conversion_action.type, conversion_action.tag_snippets, conversion_action.primary_for_goal";
type Action = { resourceName: string; name: string; type: string; status: string; category: string; primaryForGoal?: boolean; tagSnippets?: { eventSnippet?: string }[] };
export async function growthAdsContext(client: SupabaseClient, org: string) {
  const { token, integration } = await organizationAnalyticsToken(client, org, "adwords");
  const config = await loadGoogleGuidedOAuthConfig({ client });
  const customerId = String(integration.metadata?.selected_customer_id || "");
  if (!/^\d{10}$/.test(customerId)) throw new Error("Selecione uma conta anunciante na Central Google.");
  const login = integration.metadata?.selected_login_customer_id || null;
  const read = (query: string) => googleAdsRead(token, config, customerId, query, login);
  const result = await read("SELECT customer.id, customer.manager, customer.status, customer.conversion_tracking_setting.conversion_tracking_id, customer.conversion_tracking_setting.google_ads_conversion_customer, customer.conversion_tracking_setting.conversion_tracking_status FROM customer LIMIT 1");
  const account = result.results?.[0]?.customer;
  if (!account || String(account.id) !== customerId) throw new Error("O Google não confirmou a conta selecionada.");
  return { token, integration, config, customerId, login, read, account };
}

/** Creates only a secondary measurement action; no campaign, budget, goal or tag installation writes. */
export async function prepareAdsConversion(client: SupabaseClient, org: string, platform: boolean, expectedCustomerId: string) {
  const ctx = await growthAdsContext(client, org);
  if (ctx.customerId !== expectedCustomerId) throw new Error("A conta selecionada mudou. Atualize antes de preparar a conversão.");
  if (platform && ctx.integration.metadata?.platform_signup_measurement === true) throw new Error("Desative a medição de cadastros antes de preparar outra configuração.");
  if (ctx.account.manager || ctx.account.status !== "ENABLED") throw new Error("Escolha uma conta anunciante ativa.");
  if (ctx.account.conversionTrackingSetting?.googleAdsConversionCustomer !== `customers/${ctx.customerId}`) throw new Error("Esta conta usa conversões de outra administradora. Configure a ação nessa conta e selecione os identificadores manualmente.");
  const name = preparedConversionName(org, platform);
  const find = async (): Promise<Action | undefined> => (await ctx.read(`SELECT ${conversionFields} FROM conversion_action WHERE conversion_action.name = '${name}' LIMIT 2`)).results?.[0]?.conversionAction;
  let action = await find();
  if (!action) {
    // A deterministic, Google-enforced unique name also reconciles a timeout or two simultaneous requests.
    let creationError: unknown;
    try {
      const r = await fetch(`https://googleads.googleapis.com/${ctx.config.apiVersion}/customers/${ctx.customerId}/conversionActions:mutate`, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(20000),
        headers: { Authorization: `Bearer ${ctx.token}`, "Content-Type": "application/json", ...(ctx.config.developerToken ? { "developer-token": ctx.config.developerToken } : {}), ...(ctx.login ? { "login-customer-id": ctx.login } : {}) },
        body: JSON.stringify({ operations: [{ create: conversionCreate(org, platform) }], partialFailure: false }),
      });
      if (!r.ok) throw new Error(`O Google não confirmou a criação da conversão (HTTP ${r.status}). Confira o acesso de edição à conta.`);
    } catch (e) { creationError = e; }
    action = await find();
    if (!action) throw creationError || new Error("O Google ainda não retornou a ação preparada. Consulte novamente antes de repetir.");
  }
  if (action.type !== "WEBPAGE" || action.category !== (platform ? "SIGNUP" : "BEGIN_CHECKOUT") || action.status !== "ENABLED" || action.primaryForGoal === true) throw new Error("A ação existente foi alterada no Google. Revise sua configuração; ela não será substituída automaticamente.");
  const destination = conversionDestination(action.tagSnippets);
  if (!destination) throw new Error("A ação existe, mas o Google ainda não retornou o ID e rótulo da tag. Consulte novamente.");
  const prepared: PreparedAdsConversion = { customerId: ctx.customerId, resourceName: action.resourceName, name: action.name,
    category: action.category, event: platform ? "sign_up" : "begin_checkout", ...destination, primary: false, status: action.status };
  const saved = await client.from("organization_integrations").update({ metadata: { ...ctx.integration.metadata, prepared_ads_conversion: prepared }, updated_at: new Date().toISOString() })
    .eq("id", ctx.integration.id).eq("organization_id", org).eq("updated_at", ctx.integration.updated_at).select("id").maybeSingle();
  if (saved.error || !saved.data) throw new Error("A conversão foi preparada no Google, mas a conexão mudou. Atualize e prepare novamente para recuperar a mesma ação.");
  return prepared;
}

export async function setPlatformSignupMeasurement(client: SupabaseClient, org: string, enabled: boolean) {
  const row = await client.from("organization_integrations").select("id,metadata,updated_at").eq("organization_id", org).eq("provider_id", "google-growth").maybeSingle();
  if (row.error || !row.data) throw new Error("A conexão própria não foi localizada.");
  if (enabled) {
    if (!process.env.TRACKING_PUBLIC_TOKEN_SECRET) throw new Error("Configure a assinatura da medição antes de ativar este recurso.");
    const candidate = savedConversion(row.data.metadata?.prepared_ads_conversion, String(row.data.metadata?.selected_customer_id || ""));
    if (!candidate || candidate.event !== "sign_up") throw new Error("Prepare a conversão de cadastro antes de ativar a medição.");
    const ctx = await growthAdsContext(client, org);
    if (ctx.customerId !== candidate.customerId) throw new Error("A conta selecionada mudou. Atualize a preparação.");
    const data = await ctx.read(`SELECT ${conversionFields} FROM conversion_action WHERE conversion_action.resource_name = '${candidate.resourceName}' LIMIT 1`);
    const action: Action | undefined = data.results?.[0]?.conversionAction;
    const destination = conversionDestination(action?.tagSnippets);
    if (!action || action.status !== "ENABLED" || action.category !== "SIGNUP" || action.primaryForGoal === true || destination?.adsConversionId !== candidate.adsConversionId || destination?.label !== candidate.label) throw new Error("A ação de cadastro mudou no Google. Revise a preparação antes de ativar.");
  }
  const saved = await client.from("organization_integrations").update({ metadata: { ...row.data.metadata, platform_signup_measurement: enabled }, updated_at: new Date().toISOString() })
    .eq("id", row.data.id).eq("organization_id", org).eq("updated_at", row.data.updated_at).select("id").maybeSingle();
  if (saved.error || !saved.data) throw new Error("A conexão mudou. Atualize e tente novamente.");
  return { enabled };
}
