import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { serviceList, serviceRequest, GoogleServiceError } from "./services-http";
import { googleAccountPath, sameWebsite, scopeGranted, serviceAvailable } from "./services-policy";
import { MERCHANT_MCA_ID, MERCHANT_STORE_CONSENT, merchantStoreAlias, merchantStoreCreation, merchantStoreFilter } from "./merchant-platform-policy";
import { prepareMerchantSource, type MerchantAccount } from "./merchant-service";
import type { ServiceConnection } from "./services-store";
const root = "https://merchantapi.googleapis.com/accounts/v1/";
type Save = (patch: Partial<ServiceConnection>) => Promise<void>;
type Homepage = { uri?: string; claimed?: boolean };

export async function merchantPlatformAuthorization(client: SupabaseClient) {
  const org = await client.from("organizations").select("id").eq("slug", "connectyhub-platform-whatsapp").eq("plan_code", "internal").eq("status", "active").single();
  if (org.error || !org.data) throw new Error("A operação Merchant da plataforma não está disponível.");
  const auth = await organizationAnalyticsToken(client, org.data.id, null);
  if (!scopeGranted(auth.integration.scopes || [], "content")) throw new Error("A plataforma precisa renovar sua autorização Merchant.");
  return auth;
}
export async function findManagedMerchant(token: string, org: string) {
  const accounts = await serviceList<MerchantAccount>(token, `${root}accounts?filter=${encodeURIComponent(merchantStoreFilter(org))}&pageSize=100`, "accounts");
  if (accounts.length > 1) throw new Error("Vínculo Merchant duplicado. A plataforma precisa revisar antes de continuar.");
  if (accounts[0]) {
    googleAccountPath("merchant", accounts[0].name);
    if (accounts[0].name === `accounts/${MERCHANT_MCA_ID}`) throw new Error("A conta administradora não pode ser usada como loja.");
  }
  return accounts[0] || null;
}
export function assertManagedConsent(row: ServiceConnection) {
  if (row.service !== "merchant" || row.config.disabled || row.config.merchantMode !== "platform" || row.config.merchantConsent !== MERCHANT_STORE_CONSENT || row.config.merchantAlias !== merchantStoreAlias(row.organization_id) || !row.config.merchantConsentBy || !row.config.merchantConsentAt) throw new Error("A loja não autorizou este vínculo Merchant ou o serviço está desligado.");
}
/** Platform credentials are usable ONLY for the exact persisted, opted-in tenant binding. */
export async function merchantServiceAuthorization(client: SupabaseClient, row: ServiceConnection | null, org: string) {
  if (row?.config.merchantMode !== "platform") return { ...await organizationAnalyticsToken(client, org, null), managed: false };
  if (row.organization_id !== org) throw new Error("Vínculo Merchant de outra operação.");
  assertManagedConsent(row);
  if (!serviceAvailable("merchant", false) || process.env.GOOGLE_MERCHANT_STORES_ENABLED !== "true") throw new Error("O vínculo de lojas aguarda liberação da plataforma e revisão Google.");
  const auth = await merchantPlatformAuthorization(client);
  const account = await findManagedMerchant(auth.token, org);
  if (!account || account.name !== row.account_path) throw new Error("O Google não confirmou a subconta exclusiva desta loja. Retome a preparação.");
  return { ...auth, managed: true };
}
export async function merchantPlatformStatus(client: SupabaseClient) {
  const { token } = await merchantPlatformAuthorization(client);
  const account = await serviceRequest<MerchantAccount>(token, `${root}accounts/${MERCHANT_MCA_ID}`);
  const homepage = await serviceRequest<Homepage>(token, `${root}accounts/${MERCHANT_MCA_ID}/homepage`);
  return { account: account.name, homepage, domainReady: Boolean(homepage.claimed && sameWebsite(homepage.uri || "", "https://www.connectyhub.com.br/")) };
}
/** Call under the service lease. An uncertain create is reconciled, never blindly repeated. */
export async function provisionMerchantStore(input: { client: SupabaseClient; row: ServiceConnection; save: Save; name: string; email: string; userId: string; siteUrl: string }) {
  const { client, row, save, name, email, userId, siteUrl } = input;
  if (!serviceAvailable("merchant", false) || process.env.GOOGLE_MERCHANT_STORES_ENABLED !== "true") throw new Error("O cadastro de lojas aguarda a liberação da plataforma e revisão Google.");
  if (row.config.disabled) throw new Error("Reabra a configuração do Merchant antes de continuar.");
  if (row.account_path && row.config.merchantMode !== "platform") throw new Error("Esta operação já escolheu uma conta própria. A migração deve ser revisada pela equipe para preservar produtos e acessos.");
  const body = merchantStoreCreation(row.organization_id, name, email);
  if (!siteUrl.startsWith("https://www.connectyhub.com.br/loja/") || new URL(siteUrl).search || new URL(siteUrl).hash) throw new Error("Endereço da loja inválido.");
  const { token } = await merchantPlatformAuthorization(client);
  const homepage = await serviceRequest<Homepage>(token, `${root}accounts/${MERCHANT_MCA_ID}/homepage`);
  if (!homepage.claimed || !sameWebsite(homepage.uri || "", "https://www.connectyhub.com.br/")) throw new Error("A plataforma ainda precisa concluir a reivindicação do domínio na conta multicliente. Nenhuma subconta foi criada.");
  let account = await findManagedMerchant(token, row.organization_id);
  let config = { ...row.config };
  if (!account) {
    if (config.merchantCreateStartedAt || row.account_path) throw new Error("Existe uma tentativa anterior sem confirmação. A equipe precisa reconciliar o cadastro no Google; nenhuma segunda conta será criada.");
    config = { ...config, merchantMode: "platform", merchantAlias: merchantStoreAlias(row.organization_id), merchantConsent: MERCHANT_STORE_CONSENT, merchantConsentAt: new Date().toISOString(), merchantConsentBy: userId, merchantAdminEmail: email, merchantCreateStartedAt: new Date().toISOString(), merchantStage: "creating" };
    await save({ config, automatic: false });
    try { account = await serviceRequest<MerchantAccount>(token, `${root}accounts:createAndConfigure`, "POST", body); }
    catch (e) {
      // Definitive validation/auth/quota refusals can be retried. Timeouts, conflict and 5xx need reconciliation.
      if (e instanceof GoogleServiceError && [400, 401, 403, 429].includes(e.status)) await save({ config: { ...config, merchantCreateStartedAt: null, merchantStage: "needs_attention" } });
      throw e;
    }
  }
  assertManagedConsent({ ...row, config });
  const path = googleAccountPath("merchant", account.name);
  if (row.account_path && row.account_path !== path) throw new Error("A subconta retornada diverge do vínculo salvo. Revisão necessária.");
  const confirmed = await findManagedMerchant(token, row.organization_id);
  if (confirmed?.name !== path) throw new Error("Aguardando o Google confirmar o vínculo exclusivo da subconta. Retome a preparação em instantes.");
  config = { ...config, merchantStage: "account_created" };
  await save({ account_path: path, config, automatic: false });
  const current = await serviceRequest<Homepage>(token, `${root}${path}/homepage`);
  if (current.uri && !sameWebsite(current.uri, siteUrl)) throw new Error("A subconta possui outro endereço. Revise a mudança de endereço antes de continuar.");
  if (!current.uri) await serviceRequest(token, `${root}${path}/homepage?updateMask=uri`, "PATCH", { name: `${path}/homepage`, uri: siteUrl });
  const checked = await serviceRequest<Homepage>(token, `${root}${path}/homepage`);
  if (!checked.claimed) await serviceRequest(token, `${root}${path}/homepage:claim`, "POST", { overwrite: false });
  const verified = await serviceRequest<Homepage>(token, `${root}${path}/homepage`);
  if (!verified.claimed || !sameWebsite(verified.uri || "", siteUrl)) throw new Error("Subconta criada. O Google ainda não confirmou o site desta loja. Retome a preparação após a revisão.");
  const source = await prepareMerchantSource(token, path, row.organization_id);
  await save({ account_path: path, config: { ...config, merchantStage: "prepared", dataSource: source.name, siteUrl }, automatic: false });
  return { message: "Subconta, endereço e fonte preparados. Aceite o convite no seu e-mail e conclua os dados comerciais, termos, frete e devoluções no Google. A sincronização continua desligada.", account: path };
}
