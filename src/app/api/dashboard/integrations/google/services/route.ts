import { GoogleServiceError } from "@/lib/google/services-http";
import { googleHubAccess } from "@/lib/google/hub-access";
import { organizationAnalyticsToken, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { isGoogleService, googleServiceScopes, scopeGranted, googleAccountPath, serviceAvailable } from "@/lib/google/services-policy";
import { getServiceConnection, withServiceLease } from "@/lib/google/services-store";
import { merchantAccounts, merchantOverview, prepareMerchantSource, syncMerchantProducts, assertMerchantAccount, assertMerchantSyncReady, merchantDeveloperStatus, registerMerchantDeveloper } from "@/lib/google/merchant-service";
import { adsenseAccounts, adsenseOverview, adsenseAdCode, assertAdsenseAccount } from "@/lib/google/adsense-service";
import { gtmAccounts, gtmContainers, prepareGtm, publishGtm, googleTagIds, assertGtmAccount } from "@/lib/google/tagmanager-service";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { logIntegrationAction } from "@/lib/client-os/guided-oauth";
import { merchantServiceAuthorization } from "@/lib/google/merchant-platform";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error ? e.message : "Serviço indisponível." }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422));
async function localAccess(request: Request) {
  const ctx = await googleHubAccess(request), service = new URL(request.url).searchParams.get("service");
  if (!isGoogleService(service)) throw new Error("Selecione um serviço Google.");
  return { ...ctx, service };
}
async function access(request: Request) {
  const ctx = await localAccess(request), { service } = ctx;
  if (!serviceAvailable(service, ctx.platform)) throw new OrganizationAnalyticsError("Este serviço aguarda a verificação das novas permissões pelo Google.", 403);
  const row = await getServiceConnection(ctx.client, ctx.organizationId, service);
  const auth = service === "merchant" && row?.config.merchantMode === "platform" ? await merchantServiceAuthorization(ctx.client, row, ctx.organizationId) : { ...await organizationAnalyticsToken(ctx.client, ctx.organizationId, null), managed: false };
  const { token, integration, managed } = auth;
  return { ...ctx, service, token, integration, managed, managedAccount: managed ? row?.account_path : null, missing: googleServiceScopes[service].filter(scope => !scopeGranted(integration.scopes || [], scope)) };
}
export async function GET(request: Request) {
  try {
    const ctx = await localAccess(request), { service } = ctx;
    const connection = await getServiceConnection(ctx.client, ctx.organizationId, service);
    const local = { service, permissionRequired: false, connection, accounts: [], siteUrl: ctx.siteUrl, platform: ctx.platform };
    if (connection?.config.disabled) return json(local);
    if (!serviceAvailable(service, ctx.platform)) return json({ ...local, reviewPending: true });
    if (service === "merchant" && connection?.config.merchantMode === "platform") {
      try {
        const { token } = await merchantServiceAuthorization(ctx.client, connection, ctx.organizationId);
        return json({ ...local, managed: true, accounts: [{ id: connection.account_path, name: ctx.company.name }], details: await merchantOverview(token, connection.account_path!) });
      } catch (e) { return json({ ...local, managed: true, connectionUnavailable: true, notice: e instanceof Error ? e.message : "Retome a preparação da subconta." }); }
    }
    let authorization: Awaited<ReturnType<typeof organizationAnalyticsToken>>;
    try { authorization = await organizationAnalyticsToken(ctx.client, ctx.organizationId, null); }
    catch (e) {
      if (e instanceof OrganizationAnalyticsError && e.status === 422) return json({ ...local, permissionRequired: true, notice: e.message });
      return json({ ...local, connectionUnavailable: true, notice: "Não foi possível consultar a autorização Google. Tente atualizar. Você ainda pode desligar o serviço nesta operação." });
    }
    const { token, integration } = authorization;
    const missing = googleServiceScopes[service].filter(scope => !scopeGranted(integration.scopes || [], scope));
    if (missing.length) return json({ ...local, permissionRequired: true, missing });
    try {
      let merchantList: Awaited<ReturnType<typeof merchantAccounts>> = [];
      if (service === "merchant") {
        try { merchantList = await merchantAccounts(token); }
        catch (e) {
          if (e instanceof GoogleServiceError && e.reason === "GCP_NOT_REGISTERED") return json({ service, permissionRequired: false, registrationRequired: true, accounts: [], connection, siteUrl: ctx.siteUrl, platform: ctx.platform });
          throw e;
        }
      }
      const accounts = service === "merchant" ? merchantList.map(a => ({ id: a.name, name: a.accountName || a.accountId })) : service === "adsense" ? (await adsenseAccounts(token)).map(a => ({ id: a.name, name: a.displayName || a.name })) : (await gtmAccounts(token)).map(a => ({ id: a.path, name: a.name }));
      let details: unknown = null, notice: string | null = null;
      if (connection?.account_path) {
        if (!accounts.some(a => a.id === connection.account_path)) notice = "A conta salva não está acessível. Escolha a conta desta operação novamente.";
        else try {
          details = service === "merchant" ? await merchantOverview(token, connection.account_path) : service === "adsense" ? await adsenseOverview(token, connection.account_path, String(connection.config.domain || ""), new URL(request.url).searchParams.get("range") || "LAST_30_DAYS") : { containers: await gtmContainers(token, connection.account_path) };
        } catch (e) { notice = e instanceof Error ? e.message : "Consulta indisponível."; }
      }
      return json({ service, permissionRequired: false, accounts, connection, details, notice, siteUrl: ctx.siteUrl, platform: ctx.platform, developerRegistration: service === "merchant" && ctx.platform ? await merchantDeveloperStatus(token) : null, suggestedMeasurementId: integration.metadata?.analytics_measurement_id || "" });
    } catch (e) {
      return json({ ...local, connectionUnavailable: true, notice: e instanceof Error ? e.message : "Consulta indisponível. Você ainda pode desligar o serviço nesta operação." });
    }
  } catch (e) { return failure(e); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-services", maxPayloadBytes: 4096, rateLimit: { limit: 15, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const raw = await request.text(); if (raw.length > 4096) return json({ error: "Solicitação muito grande." }, 413);
    const body = JSON.parse(raw) as Record<string, unknown>;
    // A manager can always stop local collection/automation, even after revoking Google.
    if (body.action === "disable" || body.action === "uninstall" || body.action === "enable") {
      const local = await googleHubAccess(request), service = new URL(request.url).searchParams.get("service");
      if (!isGoogleService(service)) throw new Error("Selecione um serviço Google.");
      if (body.action === "uninstall" && service !== "tagmanager") throw new Error("Esta operação se aplica às tags da loja.");
      await withServiceLease(local.client, local.organizationId, service, async (row, save) => {
        if (body.action === "enable") {
          await save({ config: { ...row.config, disabled: false } });
          return;
        }
        if (service === "tagmanager" && row.config.installed) {
          const stopped = await local.client.from("google_store_tags").update({ enabled: false, updated_at: new Date().toISOString(), updated_by: local.userId }).eq("organization_id", local.organizationId);
          if (stopped.error) throw new Error("Não foi possível desativar as tags instaladas.");
        }
        await save({ automatic: false, config: { ...row.config, disabled: body.action === "disable" ? true : Boolean(row.config.disabled), installed: false, ...(service === "adsense" ? { afpPrepared: false } : {}) } });
      });
      return json({ message: body.action === "enable" ? "Configuração reaberta. Sincronização e instalação continuam dependentes da sua escolha." : body.action === "uninstall" ? "Medição da loja desligada. A versão no Tag Manager foi preservada; uma nova instalação depende da sua escolha." : "Serviço desativado nesta operação. Produtos e versões já existentes no Google foram preservados. Códigos instalados em sites externos devem ser removidos nesses sites." });
    }
    const ctx = await access(request);
    if (ctx.missing.length) throw new Error("Autorize este serviço pelo botão Conectar antes de configurar.");
    const { client, organizationId: org, service, token } = ctx;
    const result = await withServiceLease(client, org, service, async (row, save) => {
      if (row.config.disabled) throw new Error("Reative a configuração do serviço antes de continuar.");
      if (ctx.managed && row.account_path !== ctx.managedAccount) throw new Error("O vínculo foi alterado. Atualize a configuração.");
      if (body.action === "select") {
        if (service === "merchant" && row.config.merchantMode === "platform") throw new Error("A subconta é exclusiva desta loja. Uma migração precisa preservar produtos e acessos; solicite a revisão da equipe.");
        const account = googleAccountPath(service, body.account);
        if (service === "tagmanager" && row.config.installed && row.account_path !== account) throw new Error("Desligue a medição da loja antes de trocar a conta Tag Manager.");
        if (service === "merchant") {
          await assertMerchantAccount(token, account);
          if (row.account_path && row.account_path !== account) {
            const receipts = await client.from("google_merchant_products").select("item_id", { head: true, count: "exact" }).eq("organization_id", org);
            if (receipts.error || receipts.count) throw new Error("Existem produtos sincronizados. Migre a fonte antes de trocar a conta.");
          }
        } else if (service === "adsense") await assertAdsenseAccount(token, account);
        else await assertGtmAccount(token, account);
        await save({ account_path: account, ...(account !== row.account_path ? { config: {}, automatic: false, last_result: {} } : {}) });
        return { message: "Conta selecionada para esta operação." };
      }
      if (service === "merchant" && body.action === "register-developer") {
        if (!ctx.platform) throw new Error("Somente a operação interna configura o projeto da plataforma.");
        const registrationAccount = googleAccountPath("merchant", body.account || row.account_path);
        const registration = await registerMerchantDeveloper(token, registrationAccount, String(body.email || "").trim());
        await save({ config: { ...row.config, developerRegistration: registration } });
        return { message: "Projeto registrado. Aguarde até 5 minutos e atualize as contas. A sincronização continua desligada." };
      }
      const account = googleAccountPath(service, row.account_path);
      if (service === "merchant") {
        if (body.action === "prepare") {
          const source = await prepareMerchantSource(token, account, org);
          await save({ config: { ...row.config, dataSource: source.name, siteUrl: ctx.platform ? `https://www.connectyhub.com.br/loja/${ctx.company.slug}` : ctx.siteUrl } });
          return { message: "Fonte de produtos preparada. Confira o site, frete e devoluções antes de sincronizar.", source };
        }
        if (body.action === "automation") {
          if (typeof body.enabled !== "boolean") throw new Error("Escolha ativar ou pausar.");
          if (body.enabled && !row.config.dataSource) throw new Error("Prepare a fonte de produtos primeiro.");
          if (body.enabled) await assertMerchantSyncReady(token, row, ctx.siteUrl);
          await save({ automatic: body.enabled });
          return { message: body.enabled ? "Sincronização automática ativada. Cada execução verifica os requisitos e registra seu resultado." : "Sincronização automática pausada. Os produtos já enviados permanecem no Google." };
        }
        if (body.action === "sync") {
          const storeUrl = `https://www.connectyhub.com.br/loja/${encodeURIComponent(ctx.company.slug || org)}`;
          const run = await syncMerchantProducts(client, token, row, storeUrl, ctx.siteUrl);
          await save({ last_result: run, last_run_at: new Date().toISOString() });
          return { message: `${run.sent} enviados, ${run.removed} removidos, ${run.pending} restantes. Aprovação de produtos é feita pelo Google.`, result: run };
        }
      }
      if (service === "adsense") {
        if (body.action === "site") {
          const domain = String(body.domain || ""), overview = await adsenseOverview(token, account);
          const site = overview.sites.find(s => s.domain === domain);
          if (!site) throw new Error("Escolha um site desta conta.");
          await save({ config: { ...row.config, domain, siteState: site.state, accountState: overview.account.state } });
          return { message: "Site selecionado. Os relatórios serão filtrados por este domínio." };
        }
        if (body.action === "code") return adsenseAdCode(token, account, String(body.adClient || ""));
      }
      if (service === "tagmanager") {
        if (body.action === "prepare") {
          if (row.config.installed) throw new Error("Desligue a medição da loja antes de preparar outras tags. A nova instalação depende da sua escolha.");
          const ids = googleTagIds(body.measurementId, body.adsId);
          const prepared = await prepareGtm(token, account, org, ctx.siteUrl, ids);
          await save({ config: { ...row.config, containerPath: prepared.container.path, publicId: prepared.container.publicId, versionPath: prepared.version.path, fingerprint: prepared.version.fingerprint, ids, published: false } });
          return { message: "Versão preparada. Confira as tags antes de publicar.", prepared: { container: prepared.container, version: prepared.version, ids } };
        }
        if (body.action === "publish") {
          if (body.fingerprint !== row.config.fingerprint || body.versionPath !== row.config.versionPath) throw new Error("Revise a versão preparada antes de publicar.");
          const ids = row.config.ids;
          if (!Array.isArray(ids) || !ids.every(id => typeof id === "string" && /^(G-[A-Z0-9]{4,20}|AW-\d{6,15})$/.test(id))) throw new Error("Prepare as tags novamente.");
          const version = await publishGtm(token, account, String(row.config.containerPath), String(row.config.versionPath), String(row.config.fingerprint), ids);
          await save({ config: { ...row.config, published: true, publishedAt: new Date().toISOString() }, last_result: { version: version.containerVersionId }, last_run_at: new Date().toISOString() });
          return { message: "Versão publicada e confirmada no Tag Manager. A instalação no site é uma etapa separada." };
        }
        if (body.action === "install") {
          if (!row.config.published) throw new Error("Publique a versão preparada primeiro.");
          if (ctx.platform) throw new Error("A medição da página principal usa a tag da plataforma. A configuração deste contêiner não substitui automaticamente a medição existente.");
          const ids = row.config.ids as string[];
          if (!Array.isArray(ids)) throw new Error("Prepare as tags novamente.");
          const current = await client.from("google_store_tags").select("lead_label,ads_conversion_id").eq("organization_id", org).maybeSingle();
          if (current.error) throw new Error("Não foi possível preservar os eventos da loja.");
          const adsId = ids.find(id => id.startsWith("AW-")) || null;
          const saved = await client.from("google_store_tags").upsert({ organization_id: org, measurement_id: ids.find(id => id.startsWith("G-")) || null, ads_conversion_id: adsId, lead_label: current.data?.ads_conversion_id === adsId ? current.data?.lead_label || null : null, enabled: true, updated_by: ctx.userId, updated_at: new Date().toISOString() });
          if (saved.error) throw new Error("Não foi possível instalar as tags da loja.");
          await save({ config: { ...row.config, installed: true, installedAt: new Date().toISOString() } });
          return { message: "IDs Google instalados na loja, com consentimento do visitante. No domínio compartilhado são usados apenas os IDs aprovados; código livre do contêiner não é executado." };
        }
      }
      throw new Error("Operação inválida para este serviço.");
    });
    await logIntegrationAction({ client, organizationId: org, organizationIntegrationId: ctx.managed ? null : ctx.integration.id, providerId: "google-growth", actorId: ctx.userId, action: `google.${service}.${String(body.action)}`, metadata: { service } });
    return json(result);
  } catch (e) { return failure(e); }
}
