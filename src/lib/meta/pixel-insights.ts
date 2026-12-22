import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adsLeadsGraph, metaRecord, MetaGraphError, type AdsLeadsContext } from "./ads-leads-context";
import { pixelConfiguration } from "./pixel-conversions";
import { parsePixelQuality, type PixelEventQuality } from "./number-quality";

/** Pixel events received in the last 7 days (Meta keeps 7 days of hourly stats), as Events Manager's overview. */
export async function pixelEvents(client: SupabaseClient, ctx: AdsLeadsContext, organizationId: string) {
  const config = await pixelConfiguration(client, organizationId);
  const pixelId = String(config?.pixel_id ?? "");
  if (!/^\d{5,30}$/.test(pixelId)) return { pixelId: null, events: [] };
  const since = Math.floor(Date.now() / 1000) - 7 * 86400;
  const body = await adsLeadsGraph(ctx, `${pixelId}/stats`, { aggregation: "event", start_time: String(since) }, false);
  const events = new Map<string, { event: string; count: number; last: string | null; days: Record<string, number> }>();
  for (const hour of (Array.isArray(body.data) ? body.data : []).map(metaRecord)) {
    const at = typeof hour.start_time === "string" ? hour.start_time : null;
    for (const item of (Array.isArray(hour.data) ? hour.data : []).map(metaRecord)) {
      const name = String(item.value ?? ""), count = Number(item.count) || 0;
      if (!name || !count) continue;
      const row = events.get(name) ?? { event: name, count: 0, last: null, days: {} };
      row.count += count;
      if (at && (!row.last || at > row.last)) row.last = at;
      if (at) row.days[at.slice(0, 10)] = (row.days[at.slice(0, 10)] ?? 0) + count;
      events.set(name, row);
    }
  }
  return { pixelId, events: [...events.values()].sort((a, b) => b.count - a.count) };
}

/** Meta's 0 to 10 match score of each website event (Dataset Quality API). Reads only; empty until real events arrive. */
export async function pixelQuality(client: SupabaseClient, ctx: AdsLeadsContext, organizationId: string): Promise<{ pixelId: string | null; events: PixelEventQuality[]; unavailable?: string }> {
  const config = await pixelConfiguration(client, organizationId);
  const pixelId = String(config?.pixel_id ?? "");
  if (!/^\d{5,30}$/.test(pixelId) || config?.ad_account_id !== ctx.adAccountId) return { pixelId: null, events: [] };
  const read = (fields: string) => adsLeadsGraph(ctx, "dataset_quality", { dataset_id: pixelId, fields }, false);
  try {
    // The optional details vary by Meta version; the score alone is the fallback.
    const body = await read("web{event_name,event_match_quality{composite_score,match_key_feedback,diagnostics},event_coverage,data_freshness}")
      .catch(e => { if (e instanceof MetaGraphError && e.definitive) return read("web{event_match_quality,event_name}"); throw e; });
    return { pixelId, events: parsePixelQuality(body) };
  } catch (e) {
    return { pixelId, events: [], unavailable: e instanceof MetaGraphError && e.definitive ? "A Meta não liberou a nota deste Pixel para esta conexão. Reconecte a Meta marcando o conjunto de dados do Pixel." : "A Meta não respondeu agora. Tente de novo em instantes." };
  }
}

export const customEventTypes = { PURCHASE: "Compra", LEAD: "Lead", COMPLETE_REGISTRATION: "Cadastro", ADD_TO_CART: "Adicionar ao carrinho", INITIATED_CHECKOUT: "Início de finalização", CONTACT: "Contato", SCHEDULE: "Agendamento", CONTENT_VIEW: "Visualização de conteúdo", OTHER: "Outro" } as const;

/** Custom conversions of the ad account: a page of the store (URL contains) counted as a result. */
export async function listCustomConversions(ctx: AdsLeadsContext) {
  const body = await adsLeadsGraph(ctx, `${ctx.adAccountId}/customconversions`, { fields: "id,name,custom_event_type,rule,last_fired_time,is_archived,is_unavailable,default_conversion_value", limit: "100" }, false);
  return (Array.isArray(body.data) ? body.data : []).map(metaRecord).filter(c => /^\d{5,30}$/.test(String(c.id)) && c.is_archived !== true).map(c => {
    let url = "";
    try { const rule = JSON.parse(String(c.rule ?? "{}")); url = String(metaRecord(metaRecord(rule).url).i_contains ?? metaRecord((metaRecord(rule).and as unknown[] | undefined)?.map(metaRecord).find(r => r.url)?.url).i_contains ?? ""); } catch { /* other rule */ }
    return { id: String(c.id), name: String(c.name ?? c.id), type: String(c.custom_event_type ?? "OTHER"), url, lastFired: typeof c.last_fired_time === "string" ? c.last_fired_time : null, unavailable: c.is_unavailable === true, value: Number(c.default_conversion_value) || 0 };
  });
}

export function parseConversionInput(raw: unknown) {
  const b = metaRecord(raw);
  const name = typeof b.name === "string" ? b.name.trim() : "", url = typeof b.url === "string" ? b.url.trim() : "";
  if (name.length < 2 || name.length > 100) throw Error("Use um nome de 2 a 100 letras.");
  if (url.length < 2 || url.length > 200 || !/^[\w\-./%?=&#]+$/.test(url)) throw Error("Informe um trecho do endereço, por exemplo obrigado ou /pedido/confirmado.");
  const type = Object.hasOwn(customEventTypes, String(b.type)) ? String(b.type) as keyof typeof customEventTypes : "OTHER";
  const value = b.value === undefined || b.value === "" ? 0 : Number(b.value);
  if (!Number.isFinite(value) || value < 0 || value > 1000000) throw Error("Valor inválido.");
  return { name, url, type, value: Math.round(value * 100) / 100 };
}

/** Creates a custom conversion on the connected Pixel; Meta allows 100 per ad account. Audited. */
export async function createCustomConversion(client: SupabaseClient, ctx: AdsLeadsContext, organizationId: string, actorId: string, input: ReturnType<typeof parseConversionInput>) {
  const config = await pixelConfiguration(client, organizationId);
  const pixelId = String(config?.pixel_id ?? "");
  if (!/^\d{5,30}$/.test(pixelId)) throw Error("Escolha o Pixel da conta antes de criar conversões.");
  if (!ctx.scopes.includes("ads_management")) throw Error("Reconecte a Meta com gestão de anúncios.");
  const created = await adsLeadsGraph(ctx, `${ctx.adAccountId}/customconversions`, { name: input.name, event_source_id: pixelId, custom_event_type: input.type,
    rule: JSON.stringify({ url: { i_contains: input.url } }), ...(input.value ? { default_conversion_value: String(input.value) } : {}) }, false, "POST");
  const id = String(created.id ?? "");
  await client.from("maintenance_audit_logs").insert({ actor_id: actorId, event_type: "meta_custom_conversion_create", target_table: "meta_custom_conversion",
    metadata: { organization_id: organizationId, id, name: input.name, url: input.url, type: input.type } });
  return { id };
}
