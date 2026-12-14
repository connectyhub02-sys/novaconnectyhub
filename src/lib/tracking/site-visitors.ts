import type { SupabaseClient } from "@supabase/supabase-js";

type JsonRecord = Record<string, unknown>;

const platformSlug = "connectyhub-platform-whatsapp";
let platformCache: { id: string | null; at: number } | null = null;

/** ConnectyHub's own site has no company on its events; its visitors belong to the platform company. */
export async function resolvePlatformOrganizationId(client: SupabaseClient) {
  if (platformCache && Date.now() - platformCache.at < 10 * 60_000) return platformCache.id;
  const { data } = await client.from("organizations").select("id").eq("slug", platformSlug).limit(1).maybeSingle();
  platformCache = { id: (data?.id as string | undefined) ?? null, at: Date.now() };
  return platformCache.id;
}

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 500) : null);
const record = (value: unknown): JsonRecord => (value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {});

/** What one tracking event says about the visitor's file (cold lead). Pure, so it can be tested. */
export function buildSiteVisitorTouch(input: {
  organizationId: string;
  visitorId: string;
  eventType: string;
  payload: JsonRecord;
}) {
  const payload = input.payload;
  const touch = { ...record(payload.first_touch), ...record(payload.attribution) };
  const permission = text(payload.permission);
  const event = input.eventType;
  const precise = record(payload.precise_location);
  return {
    organization_id: input.organizationId,
    visitor_cookie_id: input.visitorId,
    session_cookie_id: text(payload.session_cookie_id),
    event_type: event,
    lead_id: text(payload.lead_id),
    user_id: text(payload.user_id),
    page_path: text(payload.page_path),
    referrer: text(payload.referrer),
    utm_source: text(touch.utm_source),
    utm_medium: text(touch.utm_medium),
    utm_campaign: text(touch.utm_campaign),
    device_type: text(payload.device_type),
    browser: text(payload.browser),
    os: text(payload.os),
    ip_address: text(payload.ip_address),
    city: text(payload.city),
    region: text(payload.region),
    country: text(payload.country),
    push_granted: (event === "push_permission_status" && permission === "granted")
      || (event === "push_subscription_status" && text(payload.status) === "saved"),
    location_shared: event === "gps_location_granted" && Number.isFinite(Number(precise.latitude)),
    cart_activity: /cart|checkout/.test(event) || /\/(carrinho|checkout)(\/|$)/.test(text(payload.page_path) ?? ""),
  };
}

export async function touchSiteVisitor(client: SupabaseClient, input: {
  organizationId: string | null;
  visitorId: string;
  eventType: string;
  payload: JsonRecord;
}) {
  const organizationId = input.organizationId ?? await resolvePlatformOrganizationId(client);
  if (!organizationId || !input.visitorId) return;
  const { error } = await client.rpc("touch_site_visitor", { p: buildSiteVisitorTouch({ ...input, organizationId }) });
  if (error) throw new Error(error.message);
}
