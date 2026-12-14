import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isContactWindow } from "@/lib/automations/contact-window";
import { loadAutomationPolicy } from "@/lib/automations/dispatch";
import { leadAcceptsStorePush, pushToStoreLead } from "@/lib/push/store-push";
import type { WhatsappFollowUpEventData } from "@/lib/whatsapp/proactive-followup";

type Row = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Row) : null);

/** Follow-ups the owner did not schedule, per lead, in any 7 days, counting every channel. */
export const crossChannelWeeklyLimit = 2;

/** Journeys a store notice can carry on its own: a nudge, not a conversation. */
export function pushCapableJourney(event: WhatsappFollowUpEventData) {
  if (event.salesCatalogOrderId) return false;
  return Boolean(event.browseProductId || event.reactivation || event.returnId || event.recommendationProductId || event.postSaleKind === "crosssell" || event.birthdayYear);
}

/** Store visits are web nudges: the store's own notice goes first when the lead accepted it. */
export function pushFirstJourney(event: WhatsappFollowUpEventData) {
  return Boolean(event.browseProductId);
}

/** WhatsApp could not carry the message for a reason that does not concern the lead. */
export const pushFallbackReasons = new Set(["whatsapp_disconnected", "missing_token", "missing_instance"]);

export type PushFollowUpMessage = { title: string; body: string; url: string; icon: string | null; tag: string };

/** Short, store-branded notices; never promise prices or discounts the store did not set. */
export function composePushFollowUp(input: {
  event: WhatsappFollowUpEventData;
  storeName: string;
  storeSlug: string;
  firstName: string | null;
  productTitle: string | null;
  productId: string | null;
  logoUrl: string | null;
}): PushFollowUpMessage {
  const { event, storeName, firstName, productTitle } = input;
  const hi = firstName ? `${firstName}, ` : "";
  const base = `/loja/${encodeURIComponent(input.storeSlug)}`;
  const productUrl = input.productId ? `${base}/produto/${encodeURIComponent(input.productId)}` : base;
  const tag = `followup-${event.leadId.slice(0, 8)}`;
  const make = (body: string, url: string) => ({ title: storeName, body, url: `${url}${url.includes("?") ? "&" : "?"}utm_source=push&utm_medium=follow_up`, icon: input.logoUrl, tag });
  if (event.birthdayYear) return make(`${hi}feliz aniversário! 🎉 Que seu dia seja incrível. Um abraço da ${storeName}.`, base);
  if (event.browseProductId && productTitle) {
    return make(event.browseKind === "cart"
      ? `${hi}seu pedido ficou esperando: ${productTitle}. Quer finalizar agora?`
      : `${hi}ainda pensando em ${productTitle}? Toque para ver de novo.`, event.browseKind === "cart" ? `${base}/carrinho` : productUrl);
  }
  if (event.returnId && productTitle) return make(`${hi}que tal repetir ${productTitle} hoje? É só tocar para pedir.`, productUrl);
  if (event.returnId) return make(`${hi}bateu a vontade de novo? Seu pedido de sempre está a um toque.`, base);
  if ((event.recommendationProductId || event.postSaleKind === "crosssell") && productTitle) return make(`${hi}separamos uma sugestão para você: ${productTitle}.`, productUrl);
  if (event.reactivation && productTitle) return make(`${hi}faz tempo que você não aparece! Olha o que tem de bom: ${productTitle}.`, productUrl);
  return make(`${hi}estamos com saudade! Passa aqui para ver as novidades da ${storeName}.`, base);
}

/**
 * Sends the follow-up as the store's own browser notice when the lead accepted it. Same rules as
 * WhatsApp: the owner's switch, the contact window, opt-out and one weekly limit for all channels.
 * Returns null when push does not apply, so the WhatsApp path decides as before.
 */
export async function trySendPushFollowUp(client: SupabaseClient, event: WhatsappFollowUpEventData, now = new Date()) {
  if (!pushCapableJourney(event)) return null;
  const policy = await loadAutomationPolicy(client, event.organizationId).catch(() => null);
  const ownerReturn = Boolean(event.returnId);
  if (ownerReturn ? policy?.returns_enabled === false : !policy?.follow_up_enabled) return null;
  if (policy && !isContactWindow(now, policy.window_start, policy.window_end, policy.timezone)) return null;
  const { data: lead } = await client.from("leads").select("id,display_name,status,metadata")
    .eq("organization_id", event.organizationId).eq("id", event.leadId).maybeSingle();
  if (!lead) return null;
  const metadata = record(lead.metadata) ?? {};
  if (lead.status === "archived" || metadata.whatsapp_opt_out === true || record(metadata.opt_out)?.requested_at) return null;
  if (!(await leadAcceptsStorePush(client, event.organizationId, event.leadId))) return null;
  if (!ownerReturn && !event.birthdayYear) {
    const { data: sent } = await client.from("automation_dispatches").select("id").eq("organization_id", event.organizationId)
      .eq("lead_id", event.leadId).eq("status", "sent").gte("sent_at", new Date(now.getTime() - 7 * 86400000).toISOString()).limit(crossChannelWeeklyLimit);
    if ((sent ?? []).length >= crossChannelWeeklyLimit) return null;
  }
  const { data: organization } = await client.from("organizations").select("id,name,slug,metadata").eq("id", event.organizationId).maybeSingle();
  if (!organization) return null;
  const orgMetadata = record(organization.metadata) ?? {};
  const productId = event.browseProductId ?? event.recommendationProductId ?? event.crossSellProductId ?? event.reactivationProductId ?? null;
  const product = productId
    ? (await client.from("sales_catalog_items").select("id,title,status").eq("organization_id", event.organizationId).eq("id", productId).maybeSingle()).data
    : null;
  const usableProduct = product && product.status === "active" ? product : null;
  const message = composePushFollowUp({
    event,
    storeName: text(orgMetadata.public_display_name) ?? text(organization.name) ?? "Loja",
    storeSlug: text(organization.slug) ?? organization.id,
    firstName: text(lead.display_name)?.split(/\s+/)[0] ?? null,
    productTitle: text(usableProduct?.title),
    productId: usableProduct ? (usableProduct.id as string) : null,
    logoUrl: text(orgMetadata.brand_logo_url),
  });
  const result = await pushToStoreLead({ client, organizationId: event.organizationId, leadId: event.leadId, message });
  if (!result.sent) return null;
  return { channel: "push" as const, message, sent: result.sent };
}
