/**
 * "Onde anunciar": the places of an audience, shared by the panel, the API and Max (pure code).
 * One list mixes cities, states, neighborhoods, CEP areas and pins with a radius, each included or excluded.
 */
export type GeoKind = "city" | "region" | "neighborhood" | "subcity" | "zip" | "pin";
export type GeoItem = {
  kind: GeoKind;
  /** Meta's code; for a pin, any unique text made by the panel. */
  key: string;
  name: string;
  region: string;
  /** Cities (17 to 80 km, null = only the city) and pins (1 to 80 km). */
  radiusKm: number | null;
  lat?: number; lng?: number;
  exclude?: boolean;
};
export const MAX_ZIPS = 200, MAX_GEO_ITEMS = 250;
export const CITY_RADIUS = { min: 17, max: 80, fallback: 25 }, PIN_RADIUS = { min: 1, max: 80, fallback: 5 };
/** Housing, jobs and credit: Meta refuses small areas, CEPs and exclusions. */
export const SPECIAL_RADIUS = 25;
export const geoKindLabel: Record<GeoKind, string> = { city: "Cidade", region: "Estado", neighborhood: "Bairro", subcity: "Distrito", zip: "Área do CEP", pin: "Ponto no mapa" };

const clamp = (v: number, min: number, max: number) => Math.round(Math.max(min, Math.min(max, v)));
export const cityRadius = (km: number | null, special = false) => km === null ? (special ? SPECIAL_RADIUS : null) : clamp(km, special ? SPECIAL_RADIUS : CITY_RADIUS.min, CITY_RADIUS.max);
export const pinRadius = (km: number | null, special = false) => clamp(km ?? PIN_RADIUS.fallback, special ? SPECIAL_RADIUS : PIN_RADIUS.min, PIN_RADIUS.max);

/** CEPs pasted in any shape → the 5-digit areas Meta works with, without repetition. */
export function parseZips(text: string) {
  const tokens = String(text ?? "").match(/\d[\d.-]*/g) ?? [], areas: string[] = [], invalid: string[] = [];
  for (const token of tokens) {
    const digits = token.replace(/\D/g, "");
    if (digits.length === 8 || digits.length === 5) { const area = digits.slice(0, 5); if (!areas.includes(area)) areas.push(area); }
    else if (!invalid.includes(token)) invalid.push(token);
  }
  return { areas, invalid };
}

/** Only valid items leave here; used for saved audiences and anything that comes from outside the screen. */
export function cleanGeoItems(raw: unknown): GeoItem[] {
  const seen = new Set<string>();
  return (Array.isArray(raw) ? raw : []).flatMap(value => {
    const r = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    const kind = String(r.kind) as GeoKind, key = String(r.key ?? "").slice(0, 60);
    if (!Object.hasOwn(geoKindLabel, kind) || seen.has(kind + key)) return [];
    if (kind === "zip" ? !/^\d{5}$/.test(key) : kind === "pin" ? !key : !/^\d{1,30}$/.test(key)) return [];
    const lat = Number(r.lat), lng = Number(r.lng), point = r.lat !== undefined && r.lat !== null && r.lng !== undefined && r.lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    if (kind === "pin" && !point) return [];
    const km = r.radiusKm === null || r.radiusKm === undefined || !Number.isFinite(Number(r.radiusKm)) ? null : Number(r.radiusKm);
    seen.add(kind + key);
    return [{ kind, key, name: String(r.name ?? "").slice(0, 120), region: String(r.region ?? "").slice(0, 80),
      radiusKm: kind === "city" ? cityRadius(km) : kind === "pin" ? pinRadius(km) : null, ...(point ? { lat, lng } : {}), ...(r.exclude === true ? { exclude: true } : {}) }];
  }).slice(0, MAX_GEO_ITEMS);
}

export type GeoAudience = {
  cities?: { key: string; radiusKm: number | null }[]; regions?: string[]; neighborhoods?: string[]; subcities?: string[]; zips?: string[];
  places?: { latitude: number; longitude: number; radiusKm: number; name?: string }[];
  excluded?: Omit<GeoAudience, "excluded">;
};
function group(items: GeoItem[], special: boolean): Omit<GeoAudience, "excluded"> {
  const keys = (kind: GeoKind) => items.filter(i => i.kind === kind).map(i => i.key);
  const out = {
    cities: items.filter(i => i.kind === "city").map(i => ({ key: i.key, radiusKm: cityRadius(i.radiusKm, special) })),
    regions: keys("region"), neighborhoods: keys("neighborhood"), subcities: keys("subcity"), zips: keys("zip"),
    places: items.filter(i => i.kind === "pin").map(i => ({ latitude: i.lat!, longitude: i.lng!, radiusKm: pinRadius(i.radiusKm, special), ...(i.name ? { name: i.name } : {}) })),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.length));
}
/** What the campaign API receives in "audience" for these places. */
export function geoAudience(items: GeoItem[], special: boolean): GeoAudience {
  const out = items.filter(i => i.exclude);
  return { ...group(items.filter(i => !i.exclude), special), ...(out.length && !special ? { excluded: group(out, false) } : {}) };
}
/** Why these places cannot be used yet, or "" when they can. */
export function geoProblem(items: GeoItem[], special: boolean) {
  if (!items.some(i => !i.exclude)) return items.length ? "Inclua pelo menos um lugar; só exclusões não bastam." : "Escolha pelo menos um lugar.";
  if (special && items.some(i => i.exclude)) return "Imóveis, emprego e crédito: a Meta não aceita excluir lugares. Tire as exclusões.";
  if (special && items.some(i => i.kind === "zip" || i.kind === "neighborhood" || i.kind === "subcity")) return "Imóveis, emprego e crédito: a Meta não aceita CEP nem bairro. Use cidade, estado ou ponto no mapa com 25 km ou mais.";
  if (items.filter(i => i.kind === "zip").length > MAX_ZIPS) return `Use até ${MAX_ZIPS} áreas de CEP.`;
  return "";
}
export function geoItemText(i: GeoItem, special = false) {
  const km = i.kind === "city" ? cityRadius(i.radiusKm, special) : i.kind === "pin" ? pinRadius(i.radiusKm, special) : null;
  const name = i.kind === "zip" ? `CEP ${i.key}${i.name && i.name !== i.key ? ` (${i.name})` : ""}` : i.name || "Ponto no mapa";
  return km ? `${name} + ${km} km` : name;
}
export function describeGeo(items: GeoItem[], special = false, max = 4) {
  const list = (v: GeoItem[]) => v.slice(0, max).map(i => geoItemText(i, special)).join(", ") + (v.length > max ? ` e mais ${v.length - max}` : "");
  const included = items.filter(i => !i.exclude), out = items.filter(i => i.exclude);
  return !included.length ? "Nenhum lugar escolhido" : list(included) + (out.length ? `. Menos: ${list(out)}` : "");
}
