import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, selectedMetaAsset } from "./ads-leads-context";
import { libraryMedia } from "./expanded-ads";
import { previewFormats } from "./placements";

export type AdPreviewInput = { format: string; mediaIds: string[]; message: string; headline: string; description?: string; cta?: string; destination: "STORE" | "WHATSAPP" | "LEAD_FORM" | "WEBSITE"; link?: string };
export type AdPreview = { src: string; width: number; height: number; approximateButton: boolean };

const text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";
function httpsLink(raw: unknown) {
  try { const u = new URL(String(raw)); return u.protocol === "https:" ? u.href : ""; } catch { return ""; }
}
/** Validates what the browser sends; the media must belong to the company's own library. */
export function parsePreviewInput(b: Record<string, unknown>): AdPreviewInput {
  const format = String(b.format ?? "");
  if (!previewFormats.has(format)) throw Error("Posicionamento sem prévia.");
  const mediaIds = Array.isArray(b.mediaIds) ? b.mediaIds.map(String).slice(0, 10) : [];
  if (!mediaIds.length) throw Error("Escolha a foto do anúncio para ver a prévia.");
  const destination = ["STORE", "WHATSAPP", "LEAD_FORM", "WEBSITE"].includes(String(b.destination)) ? b.destination as AdPreviewInput["destination"] : "WEBSITE";
  return { format, mediaIds, destination, message: text(b.message, 2200), headline: text(b.headline, 120), description: text(b.description, 120), cta: text(b.cta, 40) || undefined, link: httpsLink(b.link) || undefined };
}
/** Reads the preview iframe Meta returns; only Meta's own preview address is accepted. */
export function previewFromBody(body: unknown): Omit<AdPreview, "approximateButton"> {
  const html = String(metaRecord((Array.isArray(metaRecord(body).data) ? metaRecord(body).data as unknown[] : [])[0]).body ?? "");
  const src = /src\s*=\s*["']([^"']+)["']/i.exec(html)?.[1]?.replace(/&amp;/g, "&") ?? "";
  let host = "";
  try { const u = new URL(src); host = u.protocol === "https:" ? u.hostname : ""; } catch { /* not a URL */ }
  // Meta serves the preview from facebook.com (www, business or another subdomain); nothing else is shown.
  if (!/(^|\.)facebook\.com$/.test(host)) throw Error(html ? `A Meta devolveu uma prévia em formato inesperado (${host || "sem endereço"}).` : "A Meta não devolveu a prévia.");
  const size = (k: string, fallback: number) => Math.min(1200, Math.max(200, Number(new RegExp(`${k}="(\\d+)"`).exec(html)?.[1]) || fallback));
  return { src, width: size("width", 320), height: size("height", 560) };
}

/** Ad preview rendered by Meta for one placement. Creates nothing in the ad account. */
export async function generateAdPreview(client: SupabaseClient, organizationId: string, input: AdPreviewInput): Promise<AdPreview> {
  const ctx = await loadAdsLeadsContext(client, organizationId);
  if (!ctx.adAccountId || !ctx.pageId) throw Error("Conecte a conta de anúncios e a Página para ver a prévia.");
  const integration = await client.from("organization_integrations").select("metadata").eq("id", ctx.integrationId).eq("organization_id", organizationId).single();
  const instagram = selectedMetaAsset(metaRecord(integration.data?.metadata), "instagram_business_id");
  const media = await Promise.all(input.mediaIds.map(id => libraryMedia(client, organizationId, id)));
  if (media.some(m => m.contentType === "video/mp4")) throw Error("A prévia da Meta para vídeo aparece depois que o vídeo é enviado à Meta, na criação.");
  const link = input.link ?? `https://www.facebook.com/${ctx.pageId}`;
  const button = (approximate: boolean) => approximate || !input.cta ? { type: "LEARN_MORE", value: { link } }
    : input.destination === "WHATSAPP" ? { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP", link } } : { type: input.cta, value: { link } };
  const creative = (approximate: boolean) => ({ object_story_spec: { page_id: ctx.pageId, ...(instagram ? { instagram_user_id: instagram } : {}),
    link_data: { link, message: input.message || " ", name: input.headline || undefined, description: input.description || undefined, call_to_action: button(approximate),
      ...(media.length > 1 ? { child_attachments: media.map(m => ({ link, picture: m.url, name: input.headline || undefined, call_to_action: button(approximate) })), multi_share_end_card: false } : { picture: media[0].url }) } } });
  const ask = (approximate: boolean) => adsLeadsGraph(ctx, `${ctx.adAccountId}/generatepreviews`, { creative: JSON.stringify(creative(approximate)), ad_format: input.format }, false);
  try { return { ...previewFromBody(await ask(false)), approximateButton: false }; }
  catch (first) {
    // Some buttons (WhatsApp, forms) need the final destination created first; the preview then shows "Saiba mais".
    if (!input.cta) throw first;
    return { ...previewFromBody(await ask(true)), approximateButton: true };
  }
}
