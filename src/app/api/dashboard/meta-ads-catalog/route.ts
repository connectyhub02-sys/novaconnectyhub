import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { catalogStatus, createCatalogCampaign, syncCatalog } from "@/lib/meta/ads-catalog";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error && e.message.length < 600 ? e.message : "Não foi possível concluir.", uncertain: Boolean((e as { uncertain?: boolean })?.uncertain) },
  statusForDashboardCompanyScopeError(e, e instanceof AnalyticsAccessError ? e.status : 400));

/** Catalog ads: the store's products at Meta and the product sets. Reads only. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    return json(await catalogStatus(client, organizationId));
  } catch (e) { return failure(e); }
}

/** Sending the products, or creating the catalog campaign; always an explicit click of the owner. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ads-catalog", maxPayloadBytes: 8000, rateLimit: { limit: 10, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request);
    const raw = await request.text();
    if (raw.length > 8000) throw Error("Dados inválidos.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (body.action === "sync") return json(await syncCatalog(client, organizationId, workspace.user.id));
    if (body.action === "campaign") return json(await createCatalogCampaign(client, organizationId, workspace.user.id, body));
    throw Error("Ação inválida.");
  } catch (e) { return failure(e); }
}
