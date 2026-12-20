import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { controlCampaign, parseControlInput } from "@/lib/meta/campaign-control";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** Panel-only: turn a campaign on/off or change its daily budget, always from an explicit owner click. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-campaign-control", maxPayloadBytes: 4000, rateLimit: { limit: 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request);
    const raw = await request.text();
    if (raw.length > 4000) throw Error("Dados inválidos.");
    return json(await controlCampaign(client, organizationId, workspace.user.id, parseControlInput(JSON.parse(raw))));
  } catch (e) {
    return json({ error: e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir.", uncertain: Boolean((e as { uncertain?: boolean })?.uncertain) },
      statusForDashboardCompanyScopeError(e, e instanceof AnalyticsAccessError ? e.status : 400));
  }
}
