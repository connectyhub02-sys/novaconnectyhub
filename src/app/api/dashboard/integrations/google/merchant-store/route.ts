import { googleHubAccess } from "@/lib/google/hub-access";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { getServiceConnection, withServiceLease } from "@/lib/google/services-store";
import { merchantPlatformStatus, provisionMerchantStore } from "@/lib/google/merchant-platform";
import { MERCHANT_MCA_ID, MERCHANT_STORE_CONSENT } from "@/lib/google/merchant-platform-policy";
import { serviceAvailable } from "@/lib/google/services-policy";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { logIntegrationAction } from "@/lib/client-os/guided-oauth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const fail = (e: unknown) => json({ error: e instanceof Error ? e.message : "Cadastro indisponível." }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422));
const enabled = () => serviceAvailable("merchant", false) && process.env.GOOGLE_MERCHANT_STORES_ENABLED === "true";
async function verifiedEmail(ctx: Awaited<ReturnType<typeof googleHubAccess>>) {
  const result = await ctx.client.auth.admin.getUserById(ctx.userId);
  if (result.error || !result.data.user?.email_confirmed_at || !result.data.user.email) throw new Error("Confirme o e-mail do seu usuário antes de criar a subconta.");
  return result.data.user.email;
}
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request);
    const row = await getServiceConnection(ctx.client, ctx.organizationId, "merchant");
    let platformStatus = null, notice = "", email = "";
    if (ctx.platform) {
      try { platformStatus = await merchantPlatformStatus(ctx.client); }
      catch (e) { notice = e instanceof Error ? e.message : "Não foi possível consultar a conta multicliente."; }
    } else { try { email = await verifiedEmail(ctx); } catch (e) { notice = e instanceof Error ? e.message : "Confirme seu e-mail."; } }
    // Resuming with another manager does not send a second invitation.
    if (row?.config.merchantMode === "platform" && typeof row.config.merchantAdminEmail === "string") email = row.config.merchantAdminEmail;
    return json({ platform: ctx.platform, provider: MERCHANT_MCA_ID, available: enabled(), reviewPending: !serviceAvailable("merchant", false), consentVersion: MERCHANT_STORE_CONSENT, siteUrl: ctx.siteUrl, name: ctx.company.name, email, managed: row?.config.merchantMode === "platform", account: row?.account_path || null, stage: row?.config.merchantStage || null, disabled: Boolean(row?.config.disabled), platformStatus, notice });
  } catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-merchant-store", maxPayloadBytes: 2048, rateLimit: { limit: 5, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const raw = await request.text(); if (raw.length > 2048) return json({ error: "Solicitação muito grande." }, 413);
    const body = JSON.parse(raw) as Record<string, unknown>;
    const ctx = await googleHubAccess(request);
    if (ctx.platform) throw new Error("A operação própria mantém sua subconta atual. Este cadastro é exclusivo das lojas clientes.");
    if (body.action !== "prepare" || body.consent !== MERCHANT_STORE_CONSENT) throw new Error("Revise e confirme a criação da subconta exclusiva desta loja.");
    if (!enabled()) throw new OrganizationAnalyticsError("A liberação das lojas depende da revisão Google e da homologação da plataforma.", 403);
    const email = await verifiedEmail(ctx);
    const result = await withServiceLease(ctx.client, ctx.organizationId, "merchant", (row, save) => provisionMerchantStore({ client: ctx.client, row, save, name: ctx.company.name, email, userId: ctx.userId, siteUrl: ctx.siteUrl }));
    await logIntegrationAction({ client: ctx.client, organizationId: ctx.organizationId, organizationIntegrationId: null, providerId: "google-growth", actorId: ctx.userId, action: "google.merchant.prepare-store", metadata: { consent: MERCHANT_STORE_CONSENT, account: result.account } });
    return json(result);
  } catch (e) { return fail(e); }
}
