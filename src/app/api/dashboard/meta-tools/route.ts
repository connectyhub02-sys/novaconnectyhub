import { NextResponse } from "next/server";
import { metaAnalyticsAccess, AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { metaOrganicAccess, OrganicAccessError } from "@/lib/meta/organic-access";
import { resolvePlanFeatureEntitlement } from "@/lib/billing/plan-entitlements";
import { expandedInsights } from "@/lib/meta/expanded-insights";
import { createAdPart } from "@/lib/meta/expanded-ads";
import { extendedKeys, extendedMeta, adBodyLimit } from "@/lib/meta/expanded-contract";
import { limitedOfficialBody } from "@/lib/connectyhub-api/official-request";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { loadInboxContext } from "@/lib/meta/inbox-content";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(e: unknown) {
  const status = e instanceof AnalyticsAccessError || e instanceof OrganicAccessError ? e.status : 400;
  return json(
    {
      error:
        e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir a operação.",
      uncertain: Boolean((e as { uncertain?: boolean })?.uncertain),
    },
    status,
  );
}
async function manager(request: Request) {
  const access = await metaAnalyticsAccess(request);
  const { company, workspace } = access;
  const entitlement = resolvePlanFeatureEntitlement("ai_traffic_manager", {
    isPlatformAdmin: workspace.profile.isPlatformAdmin,
    organizationStatus: company.status,
    planCode: company.planCode,
    featureOverrides: company.featureOverrides,
  });
  if (!entitlement.allowed || !["owner", "admin"].includes(company.role))
    throw new AnalyticsAccessError("A gestão de anúncios exige um gestor autorizado da empresa.", 403);
  return access;
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    if (params.get("view") === "setup") {
      const { client, organizationId } = await manager(request);
      const ctx = await loadInboxContext(client, organizationId);
      if (!ctx.pageId || !ctx.adAccountId || !ctx.scopes.includes("ads_management"))
        throw Error(
          "Autorize a gestão de anúncios e selecione a Página e a conta de anúncios em Contas conectadas.",
        );
      const numbers = await client
        .from("meta_whatsapp_connections")
        .select("phone_number_id,display_phone")
        .eq("organization_id", organizationId)
        .eq("status", "connected");
      if (numbers.error) throw Error("Não foi possível carregar os números.");
      return json({ account: ctx.adAccountId, page: ctx.pageId, numbers: numbers.data });
    }
    const { client, organizationId, company, workspace } = await metaOrganicAccess(request);
    const entitlement = resolvePlanFeatureEntitlement("meta_organic_insights", {
      isPlatformAdmin: workspace.profile.isPlatformAdmin,
      organizationStatus: company.status,
      planCode: company.planCode,
      featureOverrides: company.featureOverrides,
    });
    if (!entitlement.allowed) throw new OrganicAccessError(entitlement.description, 403);
    return json(
      await expandedInsights(client, organizationId, Object.fromEntries(params), params.has("ids")),
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
    const action = extendedKeys.find((key) => key === new URL(request.url).searchParams.get("action"));
    if (!action || extendedMeta[action].family !== "ads_manage")
      return json({ error: "Operação desconhecida." }, 400);
    const limit = action === "upload_ad_media" ? adBodyLimit : 64000;
    const guard = validatePublicWriteRequest({
      headers: request.headers,
      requestUrl: request.url,
      routeKey: "meta-tools",
      maxPayloadBytes: limit,
      rateLimit: { limit: 25, windowMs: 60000 },
    });
    if (!guard.ok) return json({ error: guard.message }, guard.status);
    const { client, organizationId } = await manager(request);
    const body = JSON.parse(new TextDecoder().decode(await limitedOfficialBody(request, limit)));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("Dados inválidos.");
    // This session can only prepare paused objects. There is no activation action here.
    return json(await createAdPart(client, organizationId, action, body, 100000));
  } catch (e) {
    return failure(e);
  }
}
