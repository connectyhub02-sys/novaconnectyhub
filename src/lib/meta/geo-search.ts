import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { loadGoogleMapsCredentials } from "@/lib/google-maps/credentials";
import { adsLeadsGraph, loadAdsLeadsContext, metaRecord, type AdsLeadsContext } from "./ads-leads-context";
import { MAX_ZIPS, PIN_RADIUS, type GeoItem, type GeoKind } from "./geo-targets";

/** Search of places for "Onde anunciar": Meta's own places, CEP areas and addresses on the map. Reads only. */
const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
const stateName = (v: unknown) => text(v).replace(/\s*\((state|estado)\)$/i, "");
const rows = (body: unknown) => { const d = metaRecord(body).data; return (Array.isArray(d) ? d : []).map(metaRecord); };
export type Point = { lat: number; lng: number; name: string; region: string };

/** Map addresses: Google when its account is active, otherwise OpenStreetMap (one question per second, answers kept). */
const answers = new Map<string, Point | null>();
let line: Promise<unknown> = Promise.resolve(), googleOffUntil = 0;
const remember = (key: string, value: Point | null) => { if (answers.size > 800) answers.delete(answers.keys().next().value!); answers.set(key, value); return value; };
async function read(url: string) {
  const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(9000), headers: { "User-Agent": "ads-location-search/1.0", "Accept-Language": "pt-BR" } });
  if (!r.ok) throw Error("O mapa não respondeu agora. Tente de novo em instantes.");
  return r.json() as Promise<unknown>;
}
async function google(client: SupabaseClient, params: Record<string, string>): Promise<Point | null> {
  if (Date.now() < googleOffUntil) return null;
  try {
    const { serverApiKey } = await loadGoogleMapsCredentials(client);
    if (!serverApiKey) { googleOffUntil = Date.now() + 3600000; return null; }
    const body = metaRecord(await read(`https://maps.googleapis.com/maps/api/geocode/json?${new URLSearchParams({ ...params, language: "pt-BR", region: "br", key: serverApiKey })}`));
    if (body.status !== "OK") { if (body.status !== "ZERO_RESULTS") googleOffUntil = Date.now() + 3600000; return null; }
    const first = metaRecord((body.results as unknown[])[0]), at = metaRecord(metaRecord(first.geometry).location);
    const part = (type: string) => text((Array.isArray(first.address_components) ? first.address_components : []).map(metaRecord).find(c => Array.isArray(c.types) && c.types.includes(type))?.long_name);
    return { lat: Number(at.lat), lng: Number(at.lng), name: text(first.formatted_address).split(" - ")[0].slice(0, 120), region: part("administrative_area_level_1") };
  } catch { return null; }
}
function openStreetMap(path: string, params: Record<string, string>) {
  const next = line.then(() => read(`https://nominatim.openstreetmap.org/${path}?${new URLSearchParams({ ...params, format: "jsonv2", addressdetails: "1" })}`));
  // The public service allows one question per second.
  line = next.catch(() => undefined).then(() => new Promise(r => setTimeout(r, 1100)));
  return next;
}
function osmPoint(raw: unknown): Point | null {
  const r = metaRecord(raw), a = metaRecord(r.address), lat = Number(r.lat), lng = Number(r.lon);
  if (!r.lat || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const city = text(a.city) || text(a.town) || text(a.village) || text(a.municipality), street = [text(a.road), text(a.house_number)].filter(Boolean).join(", ");
  const name = [street, text(a.suburb) || text(a.neighbourhood), city].filter((v, i, all) => v && all.indexOf(v) === i).join(", ");
  return { lat, lng, name: (name || text(r.display_name).split(",").slice(0, 2).join(",")).slice(0, 120), region: text(a.state) };
}
export async function geocode(client: SupabaseClient, query: string): Promise<Point | null> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 200), key = `q:${q.toLowerCase()}`;
  if (q.length < 3) return null;
  if (answers.has(key)) return answers.get(key)!;
  const found = await google(client, { address: q, components: "country:BR" });
  if (found) return remember(key, found);
  const list = await openStreetMap("search", { q, countrycodes: "br", limit: "1" });
  return remember(key, osmPoint(Array.isArray(list) ? list[0] : null));
}
export async function reverseGeocode(client: SupabaseClient, lat: number, lng: number): Promise<Point | null> {
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return null;
  const key = `r:${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (answers.has(key)) return answers.get(key)!;
  const found = await google(client, { latlng: `${lat},${lng}` }) ?? osmPoint(await openStreetMap("reverse", { lat: String(lat), lon: String(lng), zoom: "17" }));
  return remember(key, found ? { ...found, lat, lng } : null);
}

const kinds: GeoKind[] = ["city", "region", "neighborhood", "subcity"];
const cityOf = (row: Record<string, unknown>) => text(row.primary_city) || text(row.name);
/** CEP areas Meta knows (5 digits). Unknown ones come back apart, because one wrong CEP makes Meta refuse the whole audience. */
export async function checkZips(ctx: AdsLeadsContext, areas: string[]) {
  const list = [...new Set(areas.filter(z => /^\d{5}$/.test(z)))].slice(0, MAX_ZIPS);
  if (!list.length) return { items: [] as GeoItem[], unknown: [] as string[] };
  const body = await adsLeadsGraph(ctx, "search", { type: "adgeolocationmeta", zips: JSON.stringify(list.map(z => `BR:${z}`)) }, false);
  const found = metaRecord(metaRecord(body.data).zips), items: GeoItem[] = [], unknown: string[] = [];
  for (const area of list) {
    const row = metaRecord(found[`BR:${area}`]);
    if (Number(row.primary_city_id) > 0) items.push({ kind: "zip", key: area, name: cityOf(row), region: stateName(row.region), radiusKm: null });
    else unknown.push(area);
  }
  return { items, unknown };
}
/** A complete CEP as a pin at its street. Only the CEP leaves the server. */
async function cepPin(client: SupabaseClient, cep: string): Promise<GeoItem | null> {
  try {
    const d = metaRecord(await read(`https://brasilapi.com.br/api/cep/v2/${cep}`)), at = metaRecord(metaRecord(d.location).coordinates);
    const street = text(d.street), city = text(d.city), name = [street, city].filter(Boolean).join(", ");
    let lat = Number(at.latitude), lng = Number(at.longitude);
    if (!at.latitude || !at.longitude || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      const point = await geocode(client, [name, text(d.state)].filter(Boolean).join(", "));
      if (!point) return null;
      lat = point.lat; lng = point.lng;
    }
    return { kind: "pin", key: `cep-${cep}`, name: name || cep, region: text(d.state), radiusKm: PIN_RADIUS.fallback, lat, lng };
  } catch { return null; }
}
export async function searchPlaces(client: SupabaseClient, organizationId: string, query: string): Promise<{ items: GeoItem[]; notice?: string }> {
  const q = query.trim().slice(0, 100), ctx = await loadAdsLeadsContext(client, organizationId);
  const digits = q.replace(/[\s.-]/g, "");
  if (/^\d{5}(\d{3})?$/.test(digits)) {
    const [{ items }, pin] = await Promise.all([checkZips(ctx, [digits.slice(0, 5)]), digits.length === 8 ? cepPin(client, digits) : null]);
    const all = pin ? [pin, ...items] : items;
    return { items: all, ...(all.length ? {} : { notice: "CEP não encontrado. Confira os números." }) };
  }
  if (q.length < 2 || /^\d+$/.test(digits)) return { items: [] };
  const found = rows(await adsLeadsGraph(ctx, "search", { type: "adgeolocation", location_types: JSON.stringify(kinds), q, country_code: "BR", limit: "15" }, false))
    .filter(r => kinds.includes(r.type as GeoKind) && /^\d{1,30}$/.test(text(r.key)) && text(r.name));
  const order: Record<string, number> = { city: 0, region: 1, subcity: 2, neighborhood: 3 };
  const items = found.map(r => ({ kind: r.type as GeoKind, key: text(r.key), name: text(r.name).replace(/, Brazil$/, ""), region: r.type === "region" ? "" : stateName(r.region), radiusKm: r.type === "city" ? 25 : null }))
    .sort((a, b) => order[a.kind] - order[b.kind]).slice(0, 12);
  return { items };
}
/** The company's own address as a pin, for local campaigns. */
export async function companyPin(client: SupabaseClient, organizationId: string): Promise<GeoItem | null> {
  const list = (await listOrganizationLocations(client, organizationId)).filter(l => l.serviceMode !== "no_fixed_location");
  const place = list.find(l => l.latitude !== null && l.longitude !== null) ?? list.find(l => l.address || l.cep || l.city);
  if (!place) return null;
  const at = place.latitude !== null && place.longitude !== null ? { lat: place.latitude, lng: place.longitude }
    : await geocode(client, [place.address, place.city, place.region].filter(Boolean).join(", ") || place.cep || "").catch(() => null)
      ?? (place.city ? await geocode(client, [place.city, place.region].filter(Boolean).join(", ")).catch(() => null) : null);
  return at ? { kind: "pin", key: `empresa-${place.id ?? "1"}`, name: place.address || place.label || place.city || "Endereço da empresa", region: place.region ?? "", radiusKm: PIN_RADIUS.fallback, lat: at.lat, lng: at.lng } : null;
}
