import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { createServiceClient } from "@/lib/supabase/service";
import { loadPublicStorefrontOrganization } from "@/lib/sales-catalog/public-storefront-loader";
import { resolveStoreVisitorLead } from "@/lib/push/store-push";
import { touchSiteVisitor } from "@/lib/tracking/site-visitors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

/**
 * A store visitor accepted (or cancelled) the store's own notices. The browser subscription is
 * kept once for the device; the consent belongs to this store only and goes to its lead file.
 */
export async function POST(request: NextRequest) {
  const guard = validatePublicWriteRequest({
    headers: request.headers,
    requestUrl: request.url,
    routeKey: "store-push",
    maxPayloadBytes: 16 * 1024,
    rateLimit: { limit: 20, windowMs: 10 * 60_000 },
  });
  if (!guard.ok) {
    return NextResponse.json({ error: guard.message }, { status: guard.status, headers: guard.retryAfterSeconds ? { "Retry-After": String(guard.retryAfterSeconds) } : undefined });
  }

  const body = (await request.json().catch(() => ({}))) as JsonRecord;
  const storeSlug = readString(body.store_slug);
  const visitorId = readString(body.visitor_cookie_id);
  const sessionId = readString(body.session_cookie_id);
  const action = body.action === "unsubscribe" ? "unsubscribe" : "subscribe";
  const subscription = readRecord(body.subscription);
  const keys = readRecord(subscription?.keys);
  const endpoint = readString(subscription?.endpoint);
  const p256dh = readString(keys?.p256dh);
  const auth = readString(keys?.auth);
  if (!storeSlug || !visitorId || !endpoint || (action === "subscribe" && (!p256dh || !auth))) {
    return NextResponse.json({ error: "Dados de aviso incompletos." }, { status: 400 });
  }
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000) {
    return NextResponse.json({ error: "Endereço de aviso inválido." }, { status: 400 });
  }

  const organization = await loadPublicStorefrontOrganization(storeSlug);
  if (!organization?.storefrontAvailable) return NextResponse.json({ error: "Loja indisponível." }, { status: 404 });

  const client = createServiceClient();
  const now = new Date().toISOString();
  const { data: existing } = await client.from("push_subscriptions").select("id").eq("endpoint", endpoint).maybeSingle<{ id: string }>();

  if (action === "unsubscribe") {
    if (existing) {
      await client.from("store_push_consents").update({ unsubscribed_at: now })
        .eq("organization_id", organization.id).eq("subscription_id", existing.id);
    }
    return NextResponse.json({ ok: true });
  }

  let subscriptionId = existing?.id ?? null;
  if (subscriptionId) {
    // Same device: refresh the keys, never move a team member's device to the store.
    await client.from("push_subscriptions").update({ p256dh, auth, permission: "granted", consent_status: "granted", unsubscribed_at: null, last_seen_at: now })
      .eq("id", subscriptionId);
  } else {
    const { data: created, error } = await client.from("push_subscriptions").insert({
      visitor_cookie_id: visitorId, session_cookie_id: sessionId, organization_id: organization.id,
      subscription_scope: "client", traffic_source: "store_push_prompt", consent_status: "granted",
      endpoint, p256dh, auth, permission: "granted", user_agent: request.headers.get("user-agent"),
      metadata: { endpoint_hash: createHash("sha256").update(endpoint).digest("hex").slice(0, 24), source: "store_push_prompt" },
      last_seen_at: now,
    }).select("id").single<{ id: string }>();
    if (error || !created) return NextResponse.json({ error: "Não foi possível ativar os avisos." }, { status: 500 });
    subscriptionId = created.id;
  }

  const leadId = await resolveStoreVisitorLead(client, organization.id, { visitorId, sessionId });
  const { error: consentError } = await client.from("store_push_consents").upsert({
    organization_id: organization.id, subscription_id: subscriptionId, visitor_cookie_id: visitorId,
    lead_id: leadId, store_slug: organization.slug ?? storeSlug, source: "store_prompt",
    last_seen_at: now, unsubscribed_at: null,
  }, { onConflict: "organization_id,subscription_id" });
  if (consentError) return NextResponse.json({ error: "Não foi possível ativar os avisos." }, { status: 500 });

  await client.from("intelligence_events").insert({
    scope: "organization", organization_id: organization.id, source_type: "client_marketing_tracking", source_id: visitorId,
    event_type: "store_push_consent_granted", title: "Cliente aceitou avisos da loja",
    summary: "O cliente aceitou receber avisos desta loja no navegador.", confidence: 1, visibility: "organization",
    tags: ["store_push", leadId ? "lead_tracking" : "visitor_tracking"],
    payload: { visitor_cookie_id: visitorId, session_cookie_id: sessionId, lead_id: leadId, subscription_id: subscriptionId, store_slug: storeSlug },
  });

  await touchSiteVisitor(client, { organizationId: organization.id, visitorId, eventType: "push_subscription_status",
    payload: { status: "saved", session_cookie_id: sessionId, lead_id: leadId } }).catch(() => undefined);

  return NextResponse.json({ ok: true, linked_to_lead: Boolean(leadId) });
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 1000) : null;
}
