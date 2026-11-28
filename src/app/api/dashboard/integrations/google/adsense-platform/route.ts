import { googleHubAccess } from "@/lib/google/hub-access";
import { organizationAnalyticsToken, OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { getServiceConnection, withServiceLease } from "@/lib/google/services-store";
import { adsenseOverview } from "@/lib/google/adsense-service";
import { adsensePlatformSettings, ADSENSE_PREPARATION_CONSENT } from "@/lib/google/adsense-platform-policy";
import { scopeGranted } from "@/lib/google/services-policy";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (e: unknown) => json({ error: e instanceof Error ? e.message : "Preparação indisponível." }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422));
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request), settings = adsensePlatformSettings();
    const row = await getServiceConnection(ctx.client, ctx.organizationId, "adsense");
    const signup = settings.signup;
    if (signup) signup.searchParams.set("url", ctx.siteUrl);
    return json({ platform: ctx.platform, ready: settings.ready, customerRevenueShare: settings.customerRevenueShare, adsEnabled: false, signup: !ctx.platform ? signup?.toString() || null : null, prepared: row?.config.afpPrepared === true && !row.config.disabled, publisher: row?.config.afpPublisher || null, consentVersion: ADSENSE_PREPARATION_CONSENT, siteUrl: ctx.siteUrl });
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-adsense-preparation", maxPayloadBytes: 2048, rateLimit: { limit: 10, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const raw = await request.text(); if (raw.length > 2048) return json({ error: "Solicitação muito grande." }, 413);
    const body = JSON.parse(raw) as Record<string, unknown>, ctx = await googleHubAccess(request);
    if (body.action === "stop") {
      await withServiceLease(ctx.client, ctx.organizationId, "adsense", async (row, save) => { await save({ config: { ...row.config, afpPrepared: false } }); });
      return json({ message: "Verificação AdSense retirada da página. Nenhum anúncio foi instalado." });
    }
    if (body.action !== "prepare" || body.consent !== ADSENSE_PREPARATION_CONSENT) throw new Error("Confirme a preparação da verificação AdSense da sua página.");
    if (ctx.platform) throw new Error("O site da ConnectyHub permanece sem veiculação ou preparação de anúncios.");
    if (!adsensePlatformSettings().ready) throw new Error("O Google ainda precisa habilitar o AdSense for Platforms para este domínio.");
    const { token, integration } = await organizationAnalyticsToken(ctx.client, ctx.organizationId, null);
    if (!scopeGranted(integration.scopes || [], "adsense.readonly")) throw new Error("Autorize a leitura da sua conta AdSense primeiro.");
    await withServiceLease(ctx.client, ctx.organizationId, "adsense", async (row, save) => {
      if (row.config.disabled || !row.account_path) throw new Error("Selecione e habilite sua conta AdSense primeiro.");
      const overview = await adsenseOverview(token, row.account_path);
      const publisher = row.account_path.replace("accounts/pub-", "ca-pub-");
      if (!/^ca-pub-\d{16}$/.test(publisher) || !overview.clients.some(c => c.productCode === "AFC" && c.name === `${row.account_path}/adclients/${publisher}`)) throw new Error("A conta ainda não tem um identificador AdSense para conteúdo disponível.");
      await save({ config: { ...row.config, afpPrepared: true, afpPublisher: publisher, afpConsent: ADSENSE_PREPARATION_CONSENT, afpConsentAt: new Date().toISOString(), afpConsentBy: ctx.userId, afpSiteUrl: ctx.siteUrl }, automatic: false });
    });
    return json({ message: "Verificação preparada com o identificador da sua conta. Aguarde a aprovação do Google. Nenhum anúncio foi instalado." });
  } catch (e) { return fail(e); }
}
