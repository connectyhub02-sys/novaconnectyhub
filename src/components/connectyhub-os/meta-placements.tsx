"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2, Maximize2, Monitor, Smartphone, X } from "lucide-react";
import { defaultPositions, placementSpots, platformLabels, previewSpots, sectionLabels, type Devices, type MobileOs, type Placements, type Platform, type PlacementSection, type PlacementSpot } from "@/lib/meta/placements";
import type { GalleryMedia } from "./meta-ad-parts";

export type PlacementState = { automatic: boolean; positions: Partial<Record<Platform, string[]>>; devices: Devices; os: MobileOs };
export const initialPlacements: PlacementState = { automatic: true, positions: defaultPositions, devices: "all", os: "all" };
export const toPlacements = (p: PlacementState): Placements => p.automatic ? { automatic: true } : { automatic: false, positions: p.positions, devices: p.devices, os: p.os };
/** Short text for reviews: "12 lugares · só celular · Android". */
export function placementSummary(p: PlacementState) {
  if (p.automatic) return "Advantage+ (a Meta escolhe)";
  const n = placementSpots.filter(s => (p.positions[s.platform] ?? []).includes(s.position)).length;
  return [`${n} posicionamento${n === 1 ? "" : "s"}`, p.devices === "mobile" ? "só celular" : p.devices === "desktop" ? "só computador" : "",
    p.os === "android" ? "Android" : p.os === "ios" ? "iPhone" : ""].filter(Boolean).join(" · ");
}
const sections = Object.keys(sectionLabels) as PlacementSection[];
const platforms = Object.keys(platformLabels) as Platform[];
const spotKey = (s: PlacementSpot) => `${s.platform}:${s.position}`;
const field = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";

/** Placements as in Meta's Ads Manager: Advantage+ or manual, devices, operating system, platforms and each position. */
export function PlacementPicker({ value, onChange }: { value: PlacementState; onChange: (v: PlacementState) => void }) {
  const has = (s: PlacementSpot) => (value.positions[s.platform] ?? []).includes(s.position);
  const setSpots = (list: PlacementSpot[], on: boolean) => {
    const positions = { ...value.positions };
    for (const s of list) {
      const current = positions[s.platform] ?? [];
      positions[s.platform] = on ? [...new Set([...current, s.position])] : current.filter(p => p !== s.position);
    }
    onChange({ ...value, positions });
  };
  const count = placementSpots.filter(has).length;
  const card = (on: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left ${on ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-slate-300"}`;
  return <div className="space-y-3">
    <div className="grid gap-2 sm:grid-cols-2">
      <button type="button" aria-pressed={value.automatic} onClick={() => onChange({ ...value, automatic: true })} className={card(value.automatic)}>
        <span className={`mt-0.5 size-4 shrink-0 rounded-full border-2 ${value.automatic ? "border-blue-600 bg-blue-600 ring-2 ring-inset ring-white" : "border-slate-300"}`}/>
        <span><b className="block text-sm text-slate-900">Posicionamentos Advantage+ (recomendado)</b><span className="text-xs text-slate-600">A Meta mostra o anúncio onde ele tem mais chance de resultado, em todas as redes.</span></span>
      </button>
      <button type="button" aria-pressed={!value.automatic} onClick={() => onChange({ ...value, automatic: false })} className={card(!value.automatic)}>
        <span className={`mt-0.5 size-4 shrink-0 rounded-full border-2 ${!value.automatic ? "border-blue-600 bg-blue-600 ring-2 ring-inset ring-white" : "border-slate-300"}`}/>
        <span><b className="block text-sm text-slate-900">Posicionamentos manuais</b><span className="text-xs text-slate-600">Você escolhe as redes, os lugares e os aparelhos.</span></span>
      </button>
    </div>
    {!value.automatic && <div className="space-y-3 rounded-xl border border-slate-200 p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-700">Aparelhos<select className={field} value={value.devices} onChange={e => { const devices = e.target.value as Devices; onChange({ ...value, devices, os: devices === "mobile" ? value.os : "all" }); }}>
          <option value="all">Todos os aparelhos</option><option value="mobile">Somente celular</option><option value="desktop">Somente computador</option></select></label>
        <label className="text-xs font-medium text-slate-700">Sistema do celular<select className={field} disabled={value.devices !== "mobile"} value={value.os} onChange={e => onChange({ ...value, os: e.target.value as MobileOs })}>
          <option value="all">Android e iPhone</option><option value="android">Somente Android</option><option value="ios">Somente iPhone e iPad (iOS)</option></select>
          {value.devices !== "mobile" && <span className="mt-0.5 block font-normal text-slate-500">Escolha &quot;Somente celular&quot; para separar Android e iPhone.</span>}</label>
      </div>
      <div><p className="text-xs font-medium text-slate-700">Plataformas</p>
        <div className="mt-1 flex flex-wrap gap-3">{platforms.map(p => { const spots = placementSpots.filter(s => s.platform === p), on = spots.some(has); return <label key={p} className="flex items-center gap-2 text-sm text-slate-800">
          <input type="checkbox" className="size-4 accent-blue-600" checked={on} onChange={() => setSpots(spots.filter(s => on || (defaultPositions[p] ?? []).includes(s.position)), !on)}/>{platformLabels[p]}</label>; })}</div></div>
      <div className="space-y-2"><p className="text-xs font-medium text-slate-700">Posicionamentos <span className="font-normal text-slate-500">· {count} escolhidos</span></p>
        {sections.map(sec => { const spots = placementSpots.filter(s => s.section === sec), all = spots.every(has), some = spots.some(has); return <fieldset key={sec} className="rounded-lg border border-slate-200">
          <legend className="sr-only">{sectionLabels[sec]}</legend>
          <label className="flex items-center gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900">
            <input type="checkbox" className="size-4 accent-blue-600" checked={all} ref={el => { if (el) el.indeterminate = some && !all; }} onChange={() => setSpots(spots, !all)}/>{sectionLabels[sec]}</label>
          <div className="grid gap-x-4 gap-y-1 px-3 py-2 sm:grid-cols-2">{spots.map(s => <label key={spotKey(s)} className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" className="accent-blue-600" checked={has(s)} onChange={() => setSpots([s], !has(s))}/>{s.label}</label>)}</div>
        </fieldset>; })}
      </div>
    </div>}
  </div>;
}

type Result = { src?: string; width?: number; height?: number; approximateButton?: boolean; error?: string; processing?: boolean; message?: string };
export type PreviewContent = { media: GalleryMedia[]; message: string; headline?: string; description?: string; cta?: string | null; destination: string; link?: string };

/** One placement rendered by Meta itself, scaled to the space available. */
function MetaFrame({ result, width }: { result: Result | undefined; width: number }) {
  if (!result) return <div className="flex h-72 items-center justify-center gap-2 rounded-xl bg-slate-50 text-xs text-slate-500"><Loader2 size={16} className="animate-spin"/>A Meta está gerando a prévia…</div>;
  if (result.processing) return <div className="flex h-72 flex-col items-center justify-center gap-2 rounded-xl bg-slate-50 px-4 text-center text-xs text-slate-500"><Loader2 size={16} className="animate-spin"/>{result.message ?? "A Meta está preparando o vídeo…"}</div>;
  if (result.error || !result.src) return <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{result.error ?? "Prévia indisponível."}</p>;
  const w = result.width ?? 320, h = result.height ?? 560, scale = Math.min(1, width / w);
  return <div className="mx-auto overflow-hidden" style={{ width: w * scale, height: h * scale }}>
    <iframe title="Prévia do anúncio na Meta" src={result.src} width={w} height={h} sandbox="allow-scripts allow-same-origin allow-popups" style={{ border: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}/>
  </div>;
}

/** Hook: asks Meta for the preview of each requested format, with a short wait while the person types. */
function usePreviews(companyId: string | undefined, content: PreviewContent, formats: string[]) {
  const [results, setResults] = useState<Record<string, Result>>({});
  const base = JSON.stringify({ mediaIds: content.media.map(m => m.id), message: content.message, headline: content.headline ?? "", description: content.description ?? "", cta: content.cta ?? "", destination: content.destination, link: content.link ?? "" });
  const wanted = formats.join(",");
  useEffect(() => {
    const missing = wanted.split(",").filter(f => f && !results[`${base}|${f}`]);
    if (!missing.length || !content.media.length) return;
    const abort = new AbortController();
    const timer = setTimeout(() => { for (const format of missing) {
      fetch(`/api/dashboard/meta-ad-preview${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`, { method: "POST", headers: { "Content-Type": "application/json" }, signal: abort.signal, body: JSON.stringify({ ...JSON.parse(base), format }) })
        .then(async r => { const d = await r.json(); const key = `${base}|${format}`;
          setResults(v => ({ ...v, [key]: r.ok ? d : { error: d.error || "Prévia indisponível." } }));
          // Video still processing at Meta: ask again in a few seconds.
          if (r.ok && d.processing) setTimeout(() => setResults(v => { const next = { ...v }; delete next[key]; return next; }), 8000); })
        .catch(() => { if (!abort.signal.aborted) setResults(v => ({ ...v, [`${base}|${format}`]: { error: "Prévia indisponível agora." } })); });
    } }, 700);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [base, wanted, companyId, results, content.media.length]);
  return (format: string) => results[`${base}|${format}`];
}

/** Preview of the ad in every chosen placement, rendered by Meta (the same preview the Ads Manager shows). */
export function PlacementPreview({ companyId, content, placements, fallback }: { companyId?: string; content: PreviewContent; placements: PlacementState; fallback: ReactNode }) {
  const spots = useMemo(() => previewSpots(toPlacements(placements)).filter(s => s.format || s.desktopFormat), [placements]);
  const [chosen, setChosen] = useState(""), [device, setDevice] = useState<"mobile" | "desktop">("mobile"), [all, setAll] = useState(false);
  const spot = spots.find(s => spotKey(s) === chosen) ?? spots[0];
  const formatOf = (s: PlacementSpot) => (device === "desktop" && s.desktopFormat) || s.format || s.desktopFormat || "";
  const usable = content.media.length > 0 && Boolean(spot);
  const formats = usable ? (all ? spots.map(formatOf) : [formatOf(spot!)]) : [];
  const preview = usePreviews(companyId, content, formats);
  if (!usable) return <div className="space-y-2">{fallback}
    <p className="text-center text-[11px] text-slate-500">{!spots.length ? "Escolha ao menos um posicionamento." : "Escolha a foto ou o vídeo para ver a prévia real da Meta em cada posicionamento."}</p></div>;
  const approx = preview(formatOf(spot!))?.approximateButton;
  const picker = <select aria-label="Posicionamento da prévia" className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900" value={spotKey(spot!)} onChange={e => setChosen(e.target.value)}>
    {sections.map(sec => { const list = spots.filter(s => s.section === sec); return list.length ? <optgroup key={sec} label={sectionLabels[sec]}>{list.map(s => <option key={spotKey(s)} value={spotKey(s)}>{s.label}</option>)}</optgroup> : null; })}
  </select>;
  const devices = spot!.format && spot!.desktopFormat ? <div className="flex rounded-lg border border-slate-300 p-0.5">{(["mobile", "desktop"] as const).map(d => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${device === d ? "bg-slate-900 text-white" : "text-slate-600"}`}>{d === "mobile" ? <><Smartphone size={12}/>Celular</> : <><Monitor size={12}/>Computador</>}</button>)}</div> : null;
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-slate-700">Prévia real da Meta</p>
      <button type="button" onClick={() => setAll(true)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"><Maximize2 size={12}/>Ver todos ({spots.length})</button></div>
    {picker}{devices}
    <MetaFrame result={preview(formatOf(spot!))} width={290}/>
    {approx && <p className="text-[11px] text-slate-500">Nesta prévia o botão aparece como &quot;Saiba mais&quot;. No anúncio publicado, aparece o botão escolhido.</p>}
    {all && <div role="dialog" aria-modal="true" aria-label="Prévia em todos os posicionamentos" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3" onClick={() => setAll(false)}>
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3"><div><h3 className="text-lg font-semibold text-slate-900">Prévia em todos os posicionamentos</h3><p className="text-xs text-slate-500">Geradas pela própria Meta, como no Gerenciador de Anúncios.</p></div>
          <div className="flex items-center gap-2">{<div className="flex rounded-lg border border-slate-300 p-0.5">{(["mobile", "desktop"] as const).map(d => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${device === d ? "bg-slate-900 text-white" : "text-slate-600"}`}>{d === "mobile" ? <><Smartphone size={13}/>Celular</> : <><Monitor size={13}/>Computador</>}</button>)}</div>}
            <button type="button" aria-label="Fechar" onClick={() => setAll(false)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div></header>
        <div className="space-y-6 overflow-y-auto p-5">{sections.map(sec => { const list = spots.filter(s => s.section === sec); return list.length ? <section key={sec}>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">{sectionLabels[sec]}</h4>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{list.map(s => <figure key={spotKey(s)} className="space-y-2"><figcaption className="text-xs font-medium text-slate-700">{s.label}{device === "desktop" && !s.desktopFormat ? " · só celular" : ""}</figcaption><MetaFrame result={preview(formatOf(s))} width={300}/></figure>)}</div>
        </section> : null; })}</div>
      </div>
    </div>}
  </div>;
}
