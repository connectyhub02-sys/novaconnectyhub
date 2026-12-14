import { NextResponse, type NextRequest } from "next/server";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { createServiceClient } from "@/lib/supabase/service";
import { loadPublicStorefrontOrganization } from "@/lib/sales-catalog/public-storefront-loader";
import { touchSiteVisitor } from "@/lib/tracking/site-visitors";
import { loadPlatformWhatsappOrganizationId, recordStoreWhatsappHandoff, saveStoreVisitorLocation } from "@/lib/push/store-visitor";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

/**
 * What a store visitor chose to share with this store: the exact location (browser GPS) or the
 * code carried into WhatsApp, which later ties this browsing to the WhatsApp lead.
 */
export async function POST(request: NextRequest) {
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: "store-visitor",
    maxPayloadBytes: 4 * 1024,
    rateLimit: { limit: 40, windowMs: 10 * 60_000 },
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: guard.status, headers: guard.retryAfterSeconds ? { "Retry-After": String(guard.retryAfterSeconds) } : undefined });
  }
  const body = (await request.json().catch(() => ({}))) as JsonRecord;
  const storeSlug = readString(body.store_slug, 200);
  const visitorId = readString(body.visitor_cookie_id, 120);
  const sessionId = readString(body.session_cookie_id, 120);
  // "connectyhub": the ConnectyHub site and panel, whose WhatsApp leads live in the admin panel.
  const platformSite = body.site === "connectyhub";
  if ((!storeSlug && !platformSite) || !visitorId) return NextResponse.json({ error: "Dados incompletos." }, { status: 400 });

  const action = body.action;
  if (action !== "location" && action !== "whatsapp_handoff") return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  const latitude = Number(body.latitude), longitude = Number(body.longitude);
  const code = readString(body.code, 6);
  if (action === "location" && !(Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) {
    return NextResponse.json({ error: "Localização inválida." }, { status: 400 });
  }
  if (action === "whatsapp_handoff" && (!code || !/^[A-HJ-NP-Z2-9]{6}$/.test(code))) return NextResponse.json({ error: "Código inválido." }, { status: 400 });

  const client = createServiceClient();
  if (platformSite) {
    if (action !== "whatsapp_handoff") return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    const organizationId = await loadPlatformWhatsappOrganizationId(client);
    if (!organizationId) return NextResponse.json({ error: "Indisponível." }, { status: 404 });
    const user = await (await createClient()).auth.getUser().then(result => result.data.user, () => null);
    await recordStoreWhatsappHandoff(client, { organizationId, code: code!, visitorId, sessionId, pagePath: readString(body.page_path, 300), productId: null, userId: user?.id ?? null });
    return NextResponse.json({ ok: true });
  }
  const organization = await loadPublicStorefrontOrganization(storeSlug!);
  if (!organization?.storefrontAvailable) return NextResponse.json({ error: "Loja indisponível." }, { status: 404 });

  if (action === "location") {
    const accuracy = Number(body.accuracy);
    const { leadId } = await saveStoreVisitorLocation(client, {
      organizationId: organization.id, visitorId, sessionId, latitude, longitude,
      accuracy: Number.isFinite(accuracy) && accuracy >= 0 ? Math.min(accuracy, 100_000) : null,
    });
    await touchSiteVisitor(client, { organizationId: organization.id, visitorId, eventType: "gps_location_granted",
      payload: { session_cookie_id: sessionId, lead_id: leadId, precise_location: { latitude, longitude } } }).catch(() => undefined);
    return NextResponse.json({ ok: true, linked_to_lead: Boolean(leadId) });
  }

  await recordStoreWhatsappHandoff(client, {
    organizationId: organization.id, code: code!, visitorId, sessionId,
    pagePath: readString(body.page_path, 300), productId: readString(body.product_id, 80),
  });
  return NextResponse.json({ ok: true });
}

function readString(value: unknown, max: number) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}
