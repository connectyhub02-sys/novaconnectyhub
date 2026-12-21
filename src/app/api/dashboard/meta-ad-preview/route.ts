import { NextResponse } from "next/server";
import { requireAdsManager } from "@/lib/meta/ads-manager-access";
import { AnalyticsAccessError } from "@/lib/meta/analytics-access";
import { OrganicAccessError } from "@/lib/meta/organic-access";
import { generateAdPreview, parsePreviewInput } from "@/lib/meta/ad-preview";
import { limitedOfficialBody } from "@/lib/connectyhub-api/official-request";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isSameOriginRequest } from "@/lib/security/same-origin-request";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** The ad as Meta renders it in one placement (Feed, Stories, Reels, Marketplace…). Reads only; creates nothing. */
export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return json({ error: "Origem inválida." }, 403);
    const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "meta-ad-preview", maxPayloadBytes: 16000, rateLimit: { limit: 90, windowMs: 60000 } });
    if (!guard.ok) return json({ error: guard.message }, guard.status);
    const { client, organizationId } = await requireAdsManager(request);
    const body = JSON.parse(new TextDecoder().decode(await limitedOfficialBody(request, 16000)));
    if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("Dados inválidos.");
    return json(await generateAdPreview(client, organizationId, parsePreviewInput(body)));
  } catch (e) {
    const status = e instanceof AnalyticsAccessError || e instanceof OrganicAccessError ? e.status : 400;
    return json({ error: e instanceof Error && e.message.length < 480 ? e.message : "Prévia indisponível." }, status);
  }
}
