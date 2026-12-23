import { createServiceClient } from "@/lib/supabase/service";
import { verifyOrganizationTrackingToken } from "@/lib/tracking/organization-attribution";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { isPublicCommerceAvailable } from "@/lib/sales-catalog/public-commerce-access";
import { isUuid } from "@/lib/meta/conversion-policy";
import { saveCheckoutClick } from "@/lib/google-ads/conversions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** The store tells which Google click led to this checkout, only after the visitor allowed Google measurement. */
export async function POST(request: Request) {
  try {
    const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "google-ads-click", maxPayloadBytes: 2048, rateLimit: { limit: 30, windowMs: 60000 } });
    if (!guard.ok) return json({ error: guard.message }, guard.status);
    if (!request.headers.get("content-type")?.startsWith("application/json")) return json({}, 415);
    const raw = await request.text(); if (raw.length > 2048) return json({}, 413);
    const b = JSON.parse(raw) as Record<string, unknown>, org = b.organizationId;
    if (!isUuid(org) || !verifyOrganizationTrackingToken(org, typeof b.trackingToken === "string" ? b.trackingToken : null)) return json({}, 403);
    if (b.consent !== true || !isUuid(b.sessionId) || (b.kind !== "gclid" && b.kind !== "gbraid" && b.kind !== "wbraid") || typeof b.clickId !== "string" || !/^[A-Za-z0-9_.-]{10,600}$/.test(b.clickId)) return json({}, 422);
    const client = createServiceClient(); if (!await isPublicCommerceAvailable(org, client)) return json({ active: false });
    await saveCheckoutClick(client, { organizationId: org, sessionId: b.sessionId, kind: b.kind, clickId: b.clickId });
    return json({ ok: true });
  } catch { return json({}, 400); }
}
