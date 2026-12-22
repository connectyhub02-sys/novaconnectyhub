import { NextResponse } from "next/server";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { archivePreset, createBoost, estimateAudience, listAudienceForms, listAudienceVideos, listBoosts, listMetaActivity, listPresets, readForecast, savePreset } from "@/lib/meta/ads-planning";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";
import { statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const failure = (e: unknown) => json({ error: e instanceof Error && e.message.length < 480 ? e.message : "Não foi possível concluir.", uncertain: Boolean((e as { uncertain?: boolean })?.uncertain) },
  statusForDashboardCompanyScopeError(e, e instanceof AnalyticsAccessError ? e.status : 400));

/** Planning of Meta ads: forecast, reusable audiences, videos and forms for audiences, budget increases and Meta's own log. */
export async function GET(request: Request) {
  try {
    const { client, organizationId } = await requireAdsManager(request);
    const p = new URL(request.url).searchParams;
    switch (p.get("view")) {
      case "presets": return json(await listPresets(client, organizationId));
      case "forecast": return json(await readForecast(client, organizationId, p.get("objective") ?? "", p.get("goal") ?? "", p.get("event")));
      case "videos": return json(await listAudienceVideos(client, organizationId));
      case "forms": return json(await listAudienceForms(client, organizationId));
      case "boosts": return json(await listBoosts(client, organizationId, p.get("level"), p.get("id")));
      case "activity": return json(await listMetaActivity(client, organizationId, p.get("after") ?? ""));
    }
    throw Error("Consulta inválida.");
  } catch (e) { return failure(e); }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
  // The estimate only reads and follows the form as it is filled in, so it has its own, larger limit.
  const estimate = new URL(request.url).searchParams.get("op") === "estimate";
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: estimate ? "meta-ads-estimate" : "meta-ads-planning", maxPayloadBytes: 40000, rateLimit: { limit: estimate ? 40 : 20, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  try {
    const { client, organizationId, workspace } = await requireAdsManager(request);
    const raw = await request.text();
    if (raw.length > 40000) throw Error("Dados inválidos.");
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (estimate) return json(await estimateAudience(client, organizationId, body));
    if (body.action === "preset_save") return json(await savePreset(client, organizationId, workspace.user.id, body));
    if (body.action === "preset_archive") return json(await archivePreset(client, organizationId, String(body.id ?? "")));
    if (body.action === "boost") return json(await createBoost(client, organizationId, workspace.user.id, body));
    throw Error("Ação inválida.");
  } catch (e) { return failure(e); }
}
