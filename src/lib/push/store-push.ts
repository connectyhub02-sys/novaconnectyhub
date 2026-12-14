import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { sendStorePushToLead, storeLeadHasPush, type StorePushResult, type WebPushMessage } from "./web-push";

/** The store's lead behind this browser, as the store already recognised it (never another store's). */
export async function resolveStoreVisitorLead(
  client: SupabaseClient,
  organizationId: string,
  input: { visitorId: string | null; sessionId: string | null },
) {
  const identities = [
    input.visitorId ? `and(identity_type.eq.visitor_cookie,identity_value.eq.${escapeOrValue(input.visitorId)})` : null,
    input.sessionId ? `and(identity_type.eq.session_cookie,identity_value.eq.${escapeOrValue(input.sessionId)})` : null,
  ].filter(Boolean);
  if (!identities.length) return null;
  const { data } = await client.from("lead_web_identities").select("lead_id")
    .eq("organization_id", organizationId).or(identities.join(","))
    .not("lead_id", "is", null)
    .order("confidence", { ascending: false }).order("last_seen_at", { ascending: false })
    .limit(1).maybeSingle<{ lead_id: string | null }>();
  return data?.lead_id ?? null;
}

/**
 * A visitor may accept the notices before the store knows who they are. Once the browser is tied
 * to the lead (WhatsApp link, order), the pending consents of that browser join the lead file.
 */
export async function linkPendingStorePushConsents(client: SupabaseClient, organizationId: string, leadId: string) {
  const { data: identities } = await client.from("lead_web_identities").select("identity_value")
    .eq("organization_id", organizationId).eq("lead_id", leadId).eq("identity_type", "visitor_cookie").limit(20);
  const visitorIds = (identities ?? []).map(row => (row as { identity_value: string | null }).identity_value).filter((value): value is string => Boolean(value));
  if (!visitorIds.length) return 0;
  const { data } = await client.from("store_push_consents").update({ lead_id: leadId })
    .eq("organization_id", organizationId).is("lead_id", null).in("visitor_cookie_id", visitorIds).select("id");
  return data?.length ?? 0;
}

export async function leadAcceptsStorePush(client: SupabaseClient, organizationId: string, leadId: string) {
  await linkPendingStorePushConsents(client, organizationId, leadId).catch(() => 0);
  return storeLeadHasPush(client, organizationId, leadId);
}

export async function pushToStoreLead(input: { client: SupabaseClient; organizationId: string; leadId: string; message: WebPushMessage }): Promise<StorePushResult> {
  await linkPendingStorePushConsents(input.client, input.organizationId, input.leadId).catch(() => 0);
  return sendStorePushToLead(input);
}

function escapeOrValue(value: string) {
  return `"${value.replace(/["\\]/g, "")}"`;
}

/** Order stage notice (confirmed, out for delivery, ready) for a customer who accepted this store's notices. */
export async function pushOrderUpdateToLead(client: SupabaseClient, input: { organizationId: string; leadId: string; orderId: string; body: string }) {
  if (!(await leadAcceptsStorePush(client, input.organizationId, input.leadId).catch(() => false))) return { sent: false };
  const { data: organization } = await client.from("organizations").select("id,name,slug,metadata").eq("id", input.organizationId).maybeSingle();
  if (!organization) return { sent: false };
  const metadata = (organization.metadata && typeof organization.metadata === "object" ? organization.metadata : {}) as Record<string, unknown>;
  const name = (typeof metadata.public_display_name === "string" && metadata.public_display_name.trim()) || organization.name || "Loja";
  const logo = typeof metadata.brand_logo_url === "string" ? metadata.brand_logo_url : null;
  return pushToStoreLead({ client, organizationId: input.organizationId, leadId: input.leadId, message: {
    title: name, body: input.body, icon: logo, tag: `order-${input.orderId.slice(0, 8)}`,
    url: `/loja/${encodeURIComponent((organization.slug as string | null) ?? organization.id)}?utm_source=push&utm_medium=order_status`,
  } });
}
