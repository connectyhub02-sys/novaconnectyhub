import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { geocode } from "@/lib/meta/geo-search";
import type { GeoItem, GeoKind } from "@/lib/meta/geo-targets";
import type { GoogleAdsContext, Row } from "./client";
import type { CampaignPlan } from "./plan";

const kinds: Record<string, GeoKind> = { City: "city", Municipality: "city", State: "region", District: "neighborhood", Neighborhood: "neighborhood", "Postal Code": "zip", Borough: "subcity", County: "subcity", Region: "region" };
type Constant = { id?: string; name?: string; targetType?: string; status?: string };
/** Cities, states, neighborhoods and CEP areas with Google's own codes, in the same shape the map picker uses. */
export async function searchGooglePlaces(ctx: GoogleAdsContext, q: string): Promise<{ items: GeoItem[] }> {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return { items: [] };
  const data = await ctx.call("geoTargetConstants:suggest", { locale: "pt_BR", countryCode: "BR", locationNames: { names: [query] } });
  const items = (Array.isArray(data.geoTargetConstantSuggestions) ? data.geoTargetConstantSuggestions : []).flatMap((s: { geoTargetConstant?: Constant; geoTargetConstantParents?: Constant[] }) => {
    const c = s.geoTargetConstant, kind = kinds[c?.targetType ?? ""];
    if (!c?.id || !kind || c.status !== "ENABLED") return [];
    const parents = (s.geoTargetConstantParents ?? []).filter(p => p.targetType !== "Country").map(p => p.name).filter(Boolean);
    return [{ kind, key: kind === "zip" ? String(c.name) : c.id, name: String(c.name), region: kind === "region" ? "" : parents.join(", ").slice(0, 80), radiusKm: null } satisfies GeoItem];
  });
  return { items: items.filter((x, i) => items.findIndex(o => o.kind === x.kind && o.key === x.key) === i).slice(0, 20) };
}
/** CEP areas (5 digits) → Google's code of each one. */
async function zipCodes(ctx: GoogleAdsContext, areas: string[]) {
  const out: Record<string, string> = {}, valid = [...new Set(areas.filter(z => /^\d{5}$/.test(z)))].slice(0, 200);
  if (!valid.length) return out;
  const rows = await ctx.search(`SELECT geo_target_constant.id, geo_target_constant.name FROM geo_target_constant WHERE geo_target_constant.country_code = 'BR' AND geo_target_constant.target_type = 'Postal Code' AND geo_target_constant.status = 'ENABLED' AND geo_target_constant.name IN (${valid.map(z => `'${z}'`).join(", ")})`);
  for (const r of rows) out[String(r.geoTargetConstant?.name)] = String(r.geoTargetConstant?.id);
  return out;
}
export async function checkGoogleZips(ctx: GoogleAdsContext, areas: string[]) {
  const found = await zipCodes(ctx, areas);
  return { items: areas.filter(z => found[z]).map(z => ({ kind: "zip", key: z, name: `CEP ${z}`, region: "", radiusKm: null }) satisfies GeoItem), unknown: areas.filter(z => !found[z]) };
}
/** Everything the operations need: CEP codes, and the center of each city that has a radius. Never drops a place in silence. */
export async function resolvePlaces(ctx: Pick<GoogleAdsContext, "search" | "client"> & GoogleAdsContext, plan: CampaignPlan): Promise<{ plan: CampaignPlan; geoTargets: Record<string, string> }> {
  const codes = await zipCodes(ctx, plan.geo.filter(g => g.kind === "zip").map(g => g.key)), geoTargets: Record<string, string> = {}, geo: GeoItem[] = [];
  for (const g of plan.geo) {
    if (g.kind === "zip") { if (!codes[g.key]) throw Error(`O Google não anuncia por esta área de CEP: ${g.key}. Use um ponto no mapa.`); geoTargets[`zip:${g.key}`] = codes[g.key]; }
    if (g.kind === "city" && g.radiusKm && !g.exclude && g.lat === undefined) {
      const at = await center(ctx.client, g);
      if (!at) throw Error(`Não localizamos o centro de ${g.name} para usar o raio. Escolha só a cidade ou um ponto no mapa.`);
      geo.push({ ...g, lat: at.lat, lng: at.lng }); continue;
    }
    geo.push(g);
  }
  return { plan: { ...plan, geo }, geoTargets };
}
const center = (client: SupabaseClient, g: GeoItem) => geocode(client, [g.name, g.region, "Brasil"].filter(Boolean).join(", ")).catch(() => null);
/** Codes used by the keyword research, which only knows whole places; false when a radius had to be widened to Brazil. */
export function researchPlaces(plan: Pick<CampaignPlan, "country" | "geo">, codes: Record<string, string> = {}) {
  const ids = plan.country ? [] : plan.geo.filter(g => !g.exclude && g.kind !== "pin").map(g => g.kind === "zip" ? codes[`zip:${g.key}`] ?? "" : g.key).filter(Boolean);
  return { ids: ids.length ? ids.slice(0, 10) : ["2076"], exact: plan.country || ids.length > 0 };
}
export type { Row };
