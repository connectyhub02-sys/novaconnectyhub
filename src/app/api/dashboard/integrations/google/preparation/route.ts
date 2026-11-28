import { NextResponse } from "next/server";
import { googleHubAccess } from "@/lib/google/hub-access";
import { growthReadiness } from "@/lib/google/growth-readiness";
import { prepareAdsConversion, setPlatformSignupMeasurement } from "@/lib/google/growth-ads";
import { OrganizationAnalyticsError } from "@/lib/analytics/organization-analytics";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(e: unknown) {
  const message = e instanceof Error ? e.message : "";
  return json({ error: /^(A conta|A ação|A conexão|A conversão|O Google|Esta conta|Escolha|Selecione|Conecte|Reconecte|Sessão|Somente|Confirme|Configure|Prepare|Desative)/.test(message) ? message : "Não foi possível preparar a medição. Confira as permissões desta empresa e tente novamente." }, e instanceof OrganizationAnalyticsError ? e.status : statusForDashboardCompanyScopeError(e, 422));
}
export async function GET(request: Request) {
  try {
    const ctx = await googleHubAccess(request);
    return json(await growthReadiness(ctx.client, ctx.organizationId, ctx.platform, ctx.siteUrl));
  } catch (e) { return failure(e); }
}
export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-preparation", maxPayloadBytes: 2048, rateLimit: { limit: 10, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "JSON obrigatório." }, 415);
  try {
    const ctx = await googleHubAccess(request), body = await request.json();
    if (body.action === "platform_measurement") {
      if (!ctx.platform || typeof body.enabled !== "boolean" || body.consent !== "signup-measurement-v1") throw new Error("Confirme a configuração da medição da operação própria.");
      return json(await setPlatformSignupMeasurement(ctx.client, ctx.organizationId, body.enabled));
    }
    if (body.action !== "prepare_conversion" || body.consent !== "secondary-conversion-v1" || !/^\d{10}$/.test(body.customerId || "")) throw new Error("Confirme a preparação da conversão secundária para a conta selecionada.");
    const prepared = await prepareAdsConversion(ctx.client, ctx.organizationId, ctx.platform, body.customerId);
    return json({ prepared, detail: "Conversão secundária preparada. Nenhuma campanha, orçamento ou instalação de tag foi alterada." });
  } catch (e) { return failure(e); }
}
