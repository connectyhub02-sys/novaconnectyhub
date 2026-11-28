import "server-only";
import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { assertOrganizationFeatureAccess } from "@/lib/billing/access-control";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { organizationAnalyticsToken } from "./organization-analytics";
import { platformGoogleReaderAccount, platformGoogleReadToken } from "./platform-analytics";
import { platformGoogleConnection } from "./platform-google-connection";
import { searchExplorer, searchInspect, searchSitemaps, searchSites } from "./search-explorer";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
async function access(request: Request, admin: boolean) {
  const workspace = await getCurrentWorkspace();
  if (!workspace) throw new Error("Sessão obrigatória.");
  if (admin) {
    if (!workspace.profile.isPlatformAdmin) throw new Error("Acesso restrito ao administrador.");
    const own = await platformGoogleConnection("webmasters.readonly");
    if (own) return { token: own.token, site: own.site, canManage: false, client: null, integration: null, organizationId: null };
    const account = await platformGoogleReaderAccount();
    if (!account) throw new Error("Configure a leitura do Search Console da ConnectyHub.");
    return { token: await platformGoogleReadToken(account, "webmasters.readonly"), site: "https://www.connectyhub.com.br/", canManage: false, client: null, integration: null, organizationId: null };
  }
  const organizationId = resolveDashboardCompanyId({ workspace, requestedCompanyId: new URL(request.url).searchParams.get("companyId") });
  const client = createServiceClient();
  const company = await requireClientCompanyAccess({ client, userId: workspace.user.id, companyId: organizationId });
  await assertOrganizationFeatureAccess({ client, organizationId, featureCode: "google_ads_analytics" });
  const { token, integration } = await organizationAnalyticsToken(client, organizationId, "webmasters.readonly");
  const site = typeof integration.metadata?.search_console_site_url === "string" ? integration.metadata.search_console_site_url : "";
  return { token, site, canManage: ["owner", "admin"].includes(company.role), client, integration, organizationId };
}
function failure(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return json({ error: /^(Sessão|Acesso|Configure|Conecte|Reconecte|O Google|Search Console|Informe|Escolha|Consulte|Página inválida|Relatório|Tipo de pesquisa|Filtro|Selecione|Somente|Propriedade|A conexão)/.test(message) ? message : "Não foi possível consultar a busca orgânica. Confira a conexão e o acesso desta empresa ao recurso." }, statusForDashboardCompanyScopeError(error, /^(Sessão|Acesso|Somente|Propriedade)/.test(message) ? 403 : 422));
}
export async function searchGET(request: Request, admin: boolean) {
  try {
    const ctx = await access(request, admin), params = new URL(request.url).searchParams;
    if (params.get("action") === "setup") return json({ site: ctx.site, sites: ctx.canManage ? await searchSites(ctx.token) : [], canManage: ctx.canManage });
    if (!ctx.site) throw new Error("Selecione a propriedade do Search Console desta empresa.");
    if (params.get("action") === "inspect") return json({ inspection: await searchInspect(ctx.token, ctx.site, params.get("url") || "") });
    if (params.get("action") === "sitemaps") return json({ sitemaps: await searchSitemaps(ctx.token, ctx.site) });
    return json({ site: ctx.site, report: await searchExplorer(ctx.token, ctx.site, params) });
  } catch (error) { return failure(error); }
}
export async function searchPOST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "search-property", maxPayloadBytes: 2048, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const ctx = await access(request, false);
    if (!ctx.canManage || !ctx.client || !ctx.integration) throw new Error("Somente gestores podem selecionar a propriedade.");
    const body = await request.json(), sites = await searchSites(ctx.token);
    if (typeof body.site !== "string" || !sites.some(site => site.siteUrl === body.site)) throw new Error("Propriedade fora da conexão Google desta empresa.");
    const saved = await ctx.client.from("organization_integrations").update({ metadata: { ...ctx.integration.metadata, search_console_site_url: body.site }, updated_at: new Date().toISOString() }).eq("id", ctx.integration.id).eq("organization_id", ctx.organizationId).eq("updated_at", ctx.integration.updated_at).select("id").maybeSingle();
    if (saved.error || !saved.data) throw new Error("A conexão mudou. Atualize e tente novamente.");
    return json({ site: body.site });
  } catch (error) { return failure(error); }
}
