"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibre, Marker } from "maplibre-gl";
import { Building2, Eraser, ListPlus, Loader2, Map as MapIcon, MapPin, Search, X } from "lucide-react";
import { CITY_RADIUS, MAX_ZIPS, PIN_RADIUS, SPECIAL_RADIUS, cityRadius, geoItemText, geoKindLabel, geoProblem, parseZips, pinRadius, type GeoItem } from "@/lib/meta/geo-targets";
import { adInput } from "./meta-ad-parts";
import { PanelTabs } from "./panel-tabs";

const style = "https://tiles.openfreemap.org/styles/liberty";
const brazil: [[number, number], [number, number]] = [[-74, -33.9], [-34.5, 5.4]];
const include = "#2563EB", exclude = "#DC2626";
type Point = { lat: number; lng: number; name: string; region: string };
const same = (a: GeoItem, b: GeoItem) => a.kind === b.kind && a.key === b.key;
const radiusOf = (i: GeoItem, special: boolean) => i.kind === "city" ? cityRadius(i.radiusKm, special) : i.kind === "pin" ? pinRadius(i.radiusKm, special) : null;

/** Circle of `km` around a point, as a map polygon. */
function circle(lat: number, lng: number, km: number) {
  const ring: [number, number][] = [];
  for (let i = 0; i <= 72; i++) {
    const a = i / 72 * 2 * Math.PI;
    ring.push([lng + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.cos(a), lat + km / 110.57 * Math.sin(a)]);
  }
  return ring;
}
async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || "Não foi possível consultar agora.");
  return d as T;
}

/**
 * Where the ad shows: search (city, state, neighborhood, CEP or address), a click on the map, the company's address or
 * a pasted list of CEPs. Every place can be included or excluded; cities and pins have their own radius.
 */
export function GeoPicker({ url, value, onChange, special = false, pinRadiusKm = PIN_RADIUS.fallback, startAtCompany = false }: {
  url: string; value: GeoItem[]; onChange: (v: GeoItem[]) => void; special?: boolean; pinRadiusKm?: number;
  /** Local campaign template: begins with the company's address when there is one. */
  startAtCompany?: boolean;
}) {
  const [tab, setTab] = useState<"map" | "zips">("map");
  const [q, setQ] = useState(""), [found, setFound] = useState<{ q: string; items: GeoItem[]; notice?: string } | null>(null);
  const [busy, setBusy] = useState(""), [note, setNote] = useState(""), [error, setError] = useState("");
  const [zipText, setZipText] = useState(""), [mapState, setMapState] = useState<"loading" | "ready" | "failed">("loading");
  // Approximate position of cities, states and CEP areas, only to draw them.
  const [spots, setSpots] = useState<Record<string, Point | null>>({});
  const box = useRef<HTMLDivElement>(null), map = useRef<MapLibre | null>(null), lib = useRef<typeof import("maplibre-gl") | null>(null), markers = useRef<Marker[]>([]), fitted = useRef("");
  const latest = useRef({ value, onChange, special, pinRadiusKm });
  useEffect(() => { latest.current = { value, onChange, special, pinRadiusKm }; });

  const add = useCallback((items: GeoItem[]) => {
    const now = latest.current;
    now.onChange([...now.value, ...items.filter(n => !now.value.some(v => same(v, n)))]);
  }, []);
  const patch = (item: GeoItem, p: Partial<GeoItem>) => onChange(value.map(v => same(v, item) ? { ...v, ...p } : v));
  const dropPin = useCallback(async (lat: number, lng: number) => {
    const key = `ponto-${lat.toFixed(5)}-${lng.toFixed(5)}`;
    add([{ kind: "pin", key, name: "Ponto no mapa", region: "", radiusKm: pinRadius(latest.current.pinRadiusKm, latest.current.special), lat, lng }]);
    const d = await get<{ point: Point | null }>(`${url}&view=geocode&lat=${lat}&lng=${lng}`).catch(() => null);
    const now = latest.current;
    if (d?.point?.name) now.onChange(now.value.map(v => v.kind === "pin" && v.key === key ? { ...v, name: d.point!.name, region: d.point!.region } : v));
  }, [add, url]);

  const movePin = useCallback(async (item: GeoItem, lat: number, lng: number) => {
    const place = (p: Partial<GeoItem>) => { const now = latest.current; now.onChange(now.value.map(v => same(v, item) ? { ...v, ...p } : v)); };
    place({ lat, lng, name: "Ponto no mapa", region: "" });
    const d = await get<{ point: Point | null }>(`${url}&view=geocode&lat=${lat}&lng=${lng}`).catch(() => null);
    if (d?.point?.name) place({ name: d.point.name, region: d.point.region });
  }, [url]);

  const companyAddress = useCallback(async (quiet: boolean) => {
    if (!quiet) { setBusy("company"); setError(""); setNote(""); }
    try {
      const { pin } = await get<{ pin: GeoItem | null }>(`${url}&view=company_pin`);
      if (pin) add([{ ...pin, radiusKm: pinRadius(latest.current.pinRadiusKm, latest.current.special) }]);
      else setNote("A empresa ainda não tem endereço cadastrado. Digite o endereço ou o CEP na busca, ou clique no mapa.");
    } catch (e) { if (!quiet) setError(e instanceof Error ? e.message : "Não foi possível ler o endereço da empresa."); } finally { if (!quiet) setBusy(""); }
  }, [add, url]);
  const started = useRef(false);
  useEffect(() => { if (startAtCompany && !started.current && !latest.current.value.length) { started.current = true; void companyAddress(true); } }, [startAtCompany, companyAddress]);

  useEffect(() => {
    let gone = false;
    import("maplibre-gl").then(mod => {
      if (gone || !box.current) return;
      const gl = (mod as unknown as { default?: typeof mod }).default ?? mod;
      lib.current = gl;
      const m = new gl.Map({ container: box.current, style, bounds: brazil, fitBoundsOptions: { padding: 12 }, cooperativeGestures: true, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
        locale: { "CooperativeGesturesHandler.WindowsHelpText": "Segure Ctrl e role para aproximar o mapa", "CooperativeGesturesHandler.MacHelpText": "Segure ⌘ e role para aproximar o mapa", "CooperativeGesturesHandler.MobileHelpText": "Use dois dedos para mover o mapa",
          "NavigationControl.ZoomIn": "Aproximar", "NavigationControl.ZoomOut": "Afastar" } });
      map.current = m;
      m.touchZoomRotate.disableRotation();
      m.addControl(new gl.NavigationControl({ showCompass: false }), "bottom-right");
      m.getCanvas().style.cursor = "crosshair";
      m.on("click", e => void dropPin(Number(e.lngLat.lat.toFixed(6)), Number(e.lngLat.wrap().lng.toFixed(6))));
      m.on("load", () => {
        if (gone) return;
        m.addSource("areas", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({ id: "areas-fill", type: "fill", source: "areas", paint: { "fill-color": ["get", "color"], "fill-opacity": 0.18 } });
        m.addLayer({ id: "areas-line", type: "line", source: "areas", paint: { "line-color": ["get", "color"], "line-width": 2 } });
        setMapState("ready");
      });
      m.on("error", () => { if (!gone) setMapState(s => s === "loading" ? "failed" : s); });
    }).catch(() => { if (!gone) setMapState("failed"); });
    return () => { gone = true; markers.current = []; map.current?.remove(); map.current = null; };
  }, [dropPin]);

  // Position of what has no coordinates: one question per different city or state.
  const unknown = useMemo(() => [...new Set(value.filter(i => i.lat === undefined && i.name).map(i => [i.name, i.region].filter(Boolean).join(", ")))].slice(0, 20), [value]);
  useEffect(() => {
    const next = unknown.find(k => !(k in spots));
    if (!next) return;
    const abort = new AbortController();
    get<{ point: Point | null }>(`${url}&view=geocode&q=${encodeURIComponent(next)}`, abort.signal).then(d => setSpots(s => ({ ...s, [next]: d.point })))
      .catch(() => { if (!abort.signal.aborted) setSpots(s => ({ ...s, [next]: null })); });
    return () => abort.abort();
  }, [unknown, spots, url]);

  useEffect(() => {
    const m = map.current, gl = lib.current;
    if (mapState !== "ready" || !m || !gl) return;
    const drawn = value.map(i => { const p = i.lat !== undefined ? { lat: i.lat, lng: i.lng! } : spots[[i.name, i.region].filter(Boolean).join(", ")]; return p ? { i, lat: p.lat, lng: p.lng, km: radiusOf(i, special) } : null; }).filter(d => d !== null);
    (m.getSource("areas") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: drawn.filter(d => d.km).map(d => ({ type: "Feature" as const, properties: { color: d.i.exclude ? exclude : include }, geometry: { type: "Polygon" as const, coordinates: [circle(d.lat, d.lng, d.km!)] } })) });
    markers.current.forEach(x => x.remove());
    const spotsUsed = new Set<string>();
    markers.current = drawn.flatMap(d => {
      const at = `${d.lat},${d.lng}`;
      if (spotsUsed.has(at)) return [];
      spotsUsed.add(at);
      const marker = new gl.Marker({ color: d.i.exclude ? exclude : include, scale: d.i.kind === "pin" ? 1 : 0.75, draggable: d.i.kind === "pin" }).setLngLat([d.lng, d.lat]);
      marker.getElement().title = geoItemText(d.i, special);
      marker.on("dragend", () => { const p = marker.getLngLat(); void movePin(d.i, Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6))); });
      return [marker.addTo(m)];
    });
    // Frames the places when the list changes, not on each radius step.
    const key = drawn.map(d => d.i.kind + d.i.key).join("|");
    if (key !== fitted.current) {
      fitted.current = key;
      if (!drawn.length) m.fitBounds(brazil, { padding: 12, duration: 600 });
      else {
        const b = new gl.LngLatBounds();
        drawn.forEach(d => circle(d.lat, d.lng, d.km ?? (d.i.kind === "region" ? 250 : 3)).forEach(p => b.extend(p)));
        m.fitBounds(b, { padding: 48, maxZoom: 14, duration: 600 });
      }
    }
  }, [value, spots, mapState, special, movePin]);

  const query = q.trim();
  useEffect(() => {
    if (query.length < 2) return;
    const abort = new AbortController();
    const t = setTimeout(() => get<{ items: GeoItem[]; notice?: string }>(`${url}&view=places&q=${encodeURIComponent(query)}`, abort.signal)
      .then(d => setFound({ q: query, items: d.items ?? [], notice: d.notice })).catch(e => { if (!abort.signal.aborted) setFound({ q: query, items: [], notice: e instanceof Error ? e.message : "" }); }), 350);
    return () => { clearTimeout(t); abort.abort(); };
  }, [query, url]);
  const results = found?.q === query ? found : null, isCep = /^\d{5}(\d{3})?$/.test(query.replace(/[\s.-]/g, ""));
  const allowed = (i: GeoItem) => !special || i.kind === "city" || i.kind === "region" || i.kind === "pin";
  const pick = (i: GeoItem) => { add([i.kind === "pin" ? { ...i, radiusKm: pinRadius(pinRadiusKm, special) } : i]); setQ(""); setFound(null); setNote(""); };
  async function findAddress() {
    setBusy("address"); setError(""); setNote("");
    try {
      const { point } = await get<{ point: Point | null }>(`${url}&view=geocode&q=${encodeURIComponent(query)}`);
      if (!point) { setNote("Endereço não encontrado. Escreva rua, número e cidade, ou clique direto no mapa."); return; }
      pick({ kind: "pin", key: `endereco-${point.lat.toFixed(5)}-${point.lng.toFixed(5)}`, name: point.name || query, region: point.region, radiusKm: pinRadiusKm, lat: point.lat, lng: point.lng });
    } catch (e) { setError(e instanceof Error ? e.message : "Endereço indisponível."); } finally { setBusy(""); }
  }
  const pasted = parseZips(zipText);
  async function addZips() {
    setBusy("zips"); setError(""); setNote("");
    try {
      const { items, unknown: refused } = await get<{ items: GeoItem[]; unknown: string[] }>(`${url}&view=zips&list=${pasted.areas.slice(0, MAX_ZIPS).join(",")}`);
      add(items); setZipText("");
      setNote([`${items.length} área(s) de CEP adicionada(s).`, refused.length ? `A Meta não conhece: ${refused.slice(0, 12).join(", ")}${refused.length > 12 ? " e outros" : ""}.` : ""].filter(Boolean).join(" "));
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível conferir os CEPs."); } finally { setBusy(""); }
  }
  async function readFile(file: File) {
    if (file.size > 500000) { setError("Envie um arquivo de texto ou CSV de até 500 KB."); return; }
    const text = await file.text();
    setZipText(parseZips(text).areas.join(", ")); setError("");
  }
  const zips = value.filter(i => i.kind === "zip"), others = value.filter(i => i.kind !== "zip"), problem = geoProblem(value, special);
  const small = "inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

  return <div className="space-y-3">
    <PanelTabs variant="sub" label="Como escolher os lugares" value={tab} onChange={v => { setTab(v); setNote(""); setError(""); }} items={[{ id: "map", label: "Buscar e marcar no mapa", icon: MapIcon, iconColor: "#2563EB" }, { id: "zips", label: "Lista de CEPs", icon: ListPlus, iconColor: "#059669", hidden: special }]}/>
    {tab === "map" ? <div className="flex flex-wrap items-start gap-2">
      <div className="relative min-w-60 flex-1">
        <Search size={15} className="absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400"/>
        <input aria-label="Buscar lugar" className={`${adInput} pl-9`} placeholder="Cidade, estado, bairro, CEP ou endereço" value={q} onChange={e => { setQ(e.target.value); setNote(""); }}
          onKeyDown={e => { if (e.key !== "Enter") return; e.preventDefault(); const first = results?.items.filter(allowed)[0]; if (first) pick(first); else if (query.length >= 5 && !busy) void findAddress(); }}/>
        {query.length >= 2 && <ul className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
          {!results && <li className="flex items-center gap-2 px-3 py-2 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>Procurando…</li>}
          {results?.items.filter(allowed).map(i => <li key={i.kind + i.key}><button type="button" disabled={value.some(v => same(v, i))} onClick={() => pick(i)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-blue-50 disabled:opacity-40">
            <span className="min-w-0"><span className="block truncate text-slate-900">{i.kind === "zip" ? `Toda a área do CEP ${i.key}` : i.name}</span><span className="block truncate text-xs text-slate-500">{i.kind === "zip" ? [i.name, i.region].filter(Boolean).join(" · ") : i.region}</span></span>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{geoKindLabel[i.kind]}</span></button></li>)}
          {results && !results.items.some(allowed) && <li className="px-3 py-2 text-xs text-slate-500">{results.notice || "Nenhuma cidade, estado ou bairro com esse nome."}</li>}
          {query.length >= 5 && !isCep && <li className="border-t border-slate-100"><button type="button" disabled={Boolean(busy)} onClick={() => void findAddress()} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50">{busy === "address" ? <Loader2 size={14} className="animate-spin"/> : <MapPin size={14}/>}Marcar “{query}” como endereço</button></li>}
        </ul>}
      </div>
      <button type="button" disabled={Boolean(busy)} onClick={() => void companyAddress(false)} className={`${small} mt-1`}>{busy === "company" ? <Loader2 size={14} className="animate-spin"/> : <Building2 size={14}/>}Endereço da empresa</button>
    </div> : <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <label className="block text-xs font-medium text-slate-700">Cole os CEPs, separados por vírgula, espaço ou linha<textarea className={adInput} rows={3} value={zipText} placeholder="88330-786, 88331-000, 88332-100" onChange={e => setZipText(e.target.value)}/></label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!pasted.areas.length || Boolean(busy)} onClick={() => void addZips()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40">{busy === "zips" && <Loader2 size={14} className="animate-spin"/>}Adicionar {pasted.areas.length || ""} área(s) de CEP</button>
        <label className={`${small} cursor-pointer`}>Enviar arquivo (TXT ou CSV)<input type="file" accept=".txt,.csv,text/plain,text/csv" className="sr-only" onChange={e => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }}/></label>
      </div>
      <p className="text-[11px] text-slate-500">A Meta usa os 5 primeiros números do CEP: 88330-786 vale para toda a área 88330. CEPs da mesma área contam uma vez só, até {MAX_ZIPS} áreas.{pasted.invalid.length ? ` Não parecem CEP: ${pasted.invalid.slice(0, 6).join(", ")}.` : ""}</p>
    </div>}

    <div className="relative overflow-hidden rounded-xl border border-slate-200">
      <div ref={box} role="application" aria-label="Mapa: clique para marcar um ponto" className="h-[340px] w-full bg-sky-50 sm:h-[400px]"/>
      {mapState === "loading" && <p className="absolute inset-0 flex items-center justify-center gap-2 bg-sky-50 text-sm text-slate-600"><Loader2 size={16} className="animate-spin"/>Abrindo o mapa…</p>}
      {mapState === "failed" && <p className="absolute inset-0 flex items-center justify-center bg-slate-50 px-6 text-center text-sm text-slate-600">O mapa não abriu neste aparelho. A busca e a lista de CEPs funcionam normalmente.</p>}
      {mapState === "ready" && !value.length && <p className="pointer-events-none absolute left-3 top-3 rounded-lg bg-white/95 px-3 py-2 text-xs font-medium text-slate-700 shadow">Clique no mapa para marcar um ponto</p>}
    </div>

    {note && <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">{note}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    {value.length > 0 && <div className="rounded-xl border border-slate-200">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2"><p className="text-xs font-semibold text-slate-900">Lugares escolhidos ({value.length})</p>
        <button type="button" onClick={() => onChange([])} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"><Eraser size={13}/>Limpar</button></div>
      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
        {others.map(i => { const km = radiusOf(i, special), min = special ? SPECIAL_RADIUS : i.kind === "city" ? CITY_RADIUS.min : PIN_RADIUS.min; return <li key={i.kind + i.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
          <span className="min-w-40 flex-1"><span className="block text-sm font-medium text-slate-900">{i.name}</span><span className="text-[11px] text-slate-500">{[geoKindLabel[i.kind], i.region].filter(Boolean).join(" · ")}</span></span>
          {(i.kind === "pin" || i.kind === "city") && <span className="flex items-center gap-2 text-xs text-slate-600">
            {i.kind === "city" && !special && <button type="button" aria-pressed={km === null} onClick={() => patch(i, { radiusKm: km === null ? CITY_RADIUS.fallback : null })} className={`rounded-full px-2 py-1 text-[11px] ${km === null ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>Só a cidade</button>}
            {km !== null && <><input type="range" aria-label={`Raio de ${i.name}`} min={min} max={80} value={km} onChange={e => patch(i, { radiusKm: Number(e.target.value) })} className="w-28 accent-blue-600"/><b className="w-12 tabular-nums text-slate-900">{km} km</b></>}</span>}
          {!special && <Toggle item={i} onChange={x => patch(i, { exclude: x })}/>}
          <button type="button" aria-label={`Tirar ${i.name}`} onClick={() => onChange(value.filter(v => !same(v, i)))} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={15}/></button>
        </li>; })}
        {zips.length > 0 && <li className="space-y-1.5 px-3 py-2"><p className="text-xs font-medium text-slate-700">Áreas de CEP ({zips.length}) <span className="font-normal text-slate-500">· toque para excluir do público, no X para tirar</span></p>
          <div className="flex flex-wrap gap-1.5">{zips.map(i => <span key={i.key} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ring-1 ${i.exclude ? "bg-rose-50 text-rose-800 ring-rose-200" : "bg-blue-50 text-blue-800 ring-blue-200"}`} title={i.region}>
            <button type="button" onClick={() => patch(i, { exclude: !i.exclude })}>{i.exclude ? "Menos " : ""}{i.key}{i.name ? ` · ${i.name}` : ""}</button>
            <button type="button" aria-label={`Tirar CEP ${i.key}`} onClick={() => onChange(value.filter(v => !same(v, i)))}><X size={12}/></button></span>)}</div></li>}
      </ul>
    </div>}
    {value.length > 0 && problem && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{problem}</p>}
    <p className="text-[11px] text-slate-500">{special ? "Nesta categoria a Meta exige pelo menos 25 km e não aceita CEP, bairro nem exclusões." : "Pode juntar cidades, bairros, CEPs e pontos. Arraste um ponto para mudar de lugar e ajuste o raio na lista."}</p>
  </div>;
}

function Toggle({ item, onChange }: { item: GeoItem; onChange: (exclude: boolean) => void }) {
  const chip = (on: boolean, tone: string) => `rounded-md px-2 py-1 text-[11px] font-medium ${on ? tone : "text-slate-500 hover:text-slate-800"}`;
  return <span role="group" aria-label={`Incluir ou excluir ${item.name}`} className="flex rounded-lg bg-slate-100 p-0.5">
    <button type="button" aria-pressed={!item.exclude} onClick={() => onChange(false)} className={chip(!item.exclude, "bg-white text-blue-700 shadow-sm")}>Incluir</button>
    <button type="button" aria-pressed={Boolean(item.exclude)} onClick={() => onChange(true)} className={chip(Boolean(item.exclude), "bg-white text-rose-700 shadow-sm")}>Excluir</button></span>;
}
