import "server-only";
import { organizationAnalyticsToken } from "@/lib/analytics/organization-analytics";
import { merchantServiceAuthorization } from "@/lib/google/merchant-platform";
import { syncMerchantProducts } from "@/lib/google/merchant-service";
import { googleAccountPath, googleServiceScopes, scopeGranted, serviceAvailable } from "@/lib/google/services-policy";
import { withServiceLease } from "@/lib/google/services-store";
import { publishGtm } from "@/lib/google/tagmanager-service";
import { GatewayHttpError, type GatewayAuthContext } from "./gateway";

function changed(): never {
  throw new GatewayHttpError(409, "configuration_changed", "Reveja a conta, a fonte ou a versão preparada no painel.");
}

export async function googleIntegrationWrite(auth: GatewayAuthContext, action: "merchant-sync" | "tagmanager-publish", body: Record<string, unknown>) {
  const { client, apiClient: { organization_id: org } } = auth;
  const service = action === "merchant-sync" ? "merchant" : "tagmanager";
  if (body.confirm !== true || !serviceAvailable(service, false)) changed();
  return withServiceLease(client, org, service, async (row, save) => {
    if (row.organization_id !== org || row.service !== service || row.config.disabled || !row.account_path) changed();
    const account = googleAccountPath(service, row.account_path);
    if (service === "merchant") {
      if (account !== body.account || typeof body.source !== "string" || !body.source || body.source !== row.config.dataSource) changed();
      const company = await client.from("organizations").select("slug,status,plan_code").eq("id", org).single();
      if (company.error || company.data?.status !== "active") changed();
      const { token, integration } = await merchantServiceAuthorization(client, row, org);
      if (!scopeGranted(integration.scopes ?? [], "content")) changed();
      const store = "https://www.connectyhub.com.br/loja/" + encodeURIComponent(company.data.slug || org);
      const platform = company.data.slug === "connectyhub-platform-whatsapp" && company.data.plan_code === "internal";
      const result = await syncMerchantProducts(client, token, row, store, platform ? "https://www.connectyhub.com.br/" : store);
      await save({ last_run_at: new Date().toISOString(), last_result: result });
      return { sent: result.sent, removed: result.removed, pending: result.pending, errors: result.errors.length };
    }
    const { containerPath, versionPath, fingerprint, ids } = row.config;
    if (row.config.published || row.config.installed || typeof containerPath !== "string" ||
        typeof versionPath !== "string" || typeof fingerprint !== "string" || !fingerprint ||
        body.versionPath !== versionPath || body.fingerprint !== fingerprint ||
        !Array.isArray(ids) || !ids.length || !ids.every(id => typeof id === "string" && /^(G-[A-Z0-9]{4,20}|AW-\d{6,15})$/.test(id))) changed();
    const { token, integration } = await organizationAnalyticsToken(client, org, null);
    if (!googleServiceScopes.tagmanager.every(s => scopeGranted(integration.scopes ?? [], s))) changed();
    const version = await publishGtm(token, account, containerPath, versionPath, fingerprint, ids);
    const at = new Date().toISOString();
    await save({ config: { ...row.config, published: true, publishedAt: at }, last_run_at: at, last_result: { version: version.containerVersionId } });
    return { version: version.containerVersionId, published: true };
  });
}
