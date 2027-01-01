"use client";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";

/** Small pieces shared by every Google Ads screen. */
export type Workspace = { company: string; niche: string | null; profession: string; url: string; storeUrl: string | null; phone: string; city: string; products: { id: string; title: string; url: string; price: string | null }[] };
export const money = (n: number | null | undefined) => n === null || n === undefined ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const num = (n: number | null | undefined, digits = 0) => n === null || n === undefined ? "—" : n.toLocaleString("pt-BR", { maximumFractionDigits: digits });
/** brand: the network behind the shared screens; without it, Google. */
export type Api = { brand?: "tiktok"; url: string; get: <T>(view: string, params?: Record<string, string>, signal?: AbortSignal) => Promise<T>; post: <T>(action: string, body?: Record<string, unknown>) => Promise<T> };
export const useGoogleAds = (companyId: string) => useAdsApi(companyId);
export function useAdsApi(companyId: string, brand?: "tiktok"): Api {
  return useMemo(() => {
    const url = `/api/dashboard/${brand ? "tiktok-ads" : "google-ads"}?companyId=${encodeURIComponent(companyId)}`, read = async (r: Response) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || "Não foi possível concluir agora."); return d; };
    return { brand, url, get: (view, params = {}, signal) => fetch(`${url}&${new URLSearchParams({ view, ...params })}`, { cache: "no-store", signal }).then(read), post: (action, body = {}) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) }).then(read) };
  }, [companyId, brand]);
}
/** Loads one view and offers "reload". The previous answer stays visible while the new one arrives. */
export function useView<T>(api: Api, view: string, params: Record<string, string> = {}, enabled = true) {
  const key = JSON.stringify([view, params]), [state, setState] = useState<{ key: string; data: T | null; error: string }>({ key: "", data: null, error: "" }), [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!enabled) return; const abort = new AbortController(), [v, p] = JSON.parse(key) as [string, Record<string, string>];
    api.get<T>(v, turn ? { ...p, fresh: "1" } : p, abort.signal).then(data => { if (!abort.signal.aborted) setState({ key: key + turn, data, error: "" }); }).catch(e => { if (!abort.signal.aborted) setState({ key: key + turn, data: null, error: e instanceof Error ? e.message : "Falha ao carregar." }); });
    return () => abort.abort();
  }, [api, key, turn, enabled]);
  return { data: state.data, error: state.key === key + turn ? state.error : "", loading: enabled && state.key !== key + turn, reload: useCallback(() => setTurn(t => t + 1), []) };
}
export const btn = { blue: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50", green: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50", red: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50",
  violet: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50", dark: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-cyan-800 disabled:opacity-50", line: "inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50" };
export const small = "!px-2.5 !py-1.5 !text-xs";
export const card = "rounded-xl border border-slate-200 bg-white shadow-sm";
export function Busy({ children = "Carregando…" }: { children?: ReactNode }) { return <p role="status" className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900"><Loader2 size={15} className="animate-spin"/>{children}</p>; }
export function Problem({ children }: { children: ReactNode }) { return children ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">{children}</p> : null; }
export function Done({ children }: { children: ReactNode }) { return children ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{children}</p> : null; }
export function Pill({ tone, children }: { tone: "good" | "wait" | "bad" | "off" | "info"; children: ReactNode }) {
  const c = { good: "bg-emerald-50 text-emerald-800", wait: "bg-amber-50 text-amber-900", bad: "bg-rose-50 text-rose-800", off: "bg-slate-100 text-slate-700", info: "bg-blue-50 text-blue-800" }[tone];
  return <span className={`inline-flex max-w-full shrink-0 items-center self-start rounded-full px-2 py-0.5 text-xs font-medium ${c}`}>{children}</span>;
}
export function Dialog({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key); }, [onClose]);
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-3" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-xl ${wide ? "max-w-3xl" : "max-w-lg"}`}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3"><h2 className="text-base font-semibold text-slate-900">{title}</h2><button type="button" aria-label="Fechar" onClick={onClose} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"><X size={18}/></button></div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 text-sm text-slate-700">{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
    </div></div>;
}
/** The search ad as people see it on Google. */
export function SearchPreview({ url, headlines, descriptions, path1, path2, company, sitelinks = [], callouts = [] }: { url: string; headlines: string[]; descriptions: string[]; path1?: string; path2?: string; company: string; sitelinks?: string[]; callouts?: string[] }) {
  let host = "suapagina.com.br"; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keeps the example */ }
  const h = headlines.filter(Boolean).slice(0, 3), d = descriptions.filter(Boolean).slice(0, 2);
  return <div className="rounded-xl border border-slate-200 bg-white p-4">
    <p className="text-xs font-semibold text-slate-900">Patrocinado</p>
    <div className="mt-2 flex items-center gap-2"><span className="flex size-7 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{(company || host).slice(0, 1).toUpperCase()}</span><span className="min-w-0 leading-tight"><b className="block truncate text-sm font-normal text-slate-900">{company || host}</b><span className="block truncate text-xs text-slate-600">{[host, path1, path2].filter(Boolean).join(" › ")}</span></span></div>
    <p className="mt-2 break-words text-lg leading-6 text-[#1a0dab]">{h.length ? h.join(" | ") : "O título do seu anúncio aparece aqui"}</p>
    <p className="mt-1 break-words text-sm leading-5 text-slate-700">{d.length ? d.join(" ") : "A descrição aparece aqui."}{callouts.length ? ` ${callouts.slice(0, 4).join(" · ")}` : ""}</p>
    {sitelinks.length > 0 && <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#1a0dab]">{sitelinks.slice(0, 4).map(s => <span key={s}>{s}</span>)}</p>}
  </div>;
}
/** Lines of text with a letter counter; one per line, always as many fields as needed. */
export function TextLines({ label, hint, value, max, limit, min, onChange, placeholder }: { label: string; hint?: string; value: string[]; max: number; limit: number; min: number; onChange: (v: string[]) => void; placeholder?: string }) {
  const rows = value.length < min ? [...value, ...Array.from({ length: min - value.length }, () => "")] : value;
  return <fieldset className="space-y-1.5"><legend className="text-sm font-semibold text-slate-900">{label} <span className="font-normal text-slate-600">({value.filter(Boolean).length} de {limit})</span></legend>{hint && <p className="text-xs text-slate-600">{hint}</p>}
    {rows.map((t, i) => <div key={i} className="flex items-center gap-2"><input aria-label={`${label} ${i + 1}`} className={`min-h-10 w-full min-w-0 rounded-lg border px-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-100 ${t.length > max ? "border-rose-400" : "border-slate-200 focus:border-blue-400"}`} value={t} placeholder={placeholder} onChange={e => onChange(rows.map((x, j) => j === i ? e.target.value : x))}/>
      <span className={`w-12 shrink-0 text-right text-xs tabular-nums ${t.length > max ? "font-semibold text-rose-700" : "text-slate-600"}`}>{t.length}/{max}</span>
      <button type="button" aria-label={`Tirar ${label} ${i + 1}`} disabled={rows.length <= min && !t} onClick={() => onChange(rows.filter((_, j) => j !== i))} className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><X size={15}/></button></div>)}
    {rows.length < limit && <button type="button" className={`${btn.line} ${small}`} onClick={() => onChange([...rows, ""])}>Adicionar {label.toLowerCase()}</button>}</fieldset>;
}
export function WordList({ label, hint, value, onChange, placeholder }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [text, setText] = useState(""), add = () => { const words = text.split(/[,;\n]/).map(t => t.trim().toLowerCase()).filter(Boolean); if (words.length) onChange([...new Set([...value, ...words])]); setText(""); };
  return <div><p className="text-sm font-semibold text-slate-900">{label}</p>{hint && <p className="text-xs text-slate-600">{hint}</p>}
    <div className="mt-1.5 flex gap-2"><input aria-label={label} className="min-h-10 w-full min-w-0 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-400" value={text} placeholder={placeholder ?? "Separe por vírgula"} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); add(); } }}/><button type="button" className={btn.blue} onClick={add}>Incluir</button></div>
    {value.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{value.map(w => <span key={w} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-2.5 pr-1 text-xs text-slate-800">{w}<button type="button" aria-label={`Tirar ${w}`} className="rounded-full p-0.5 hover:bg-slate-200" onClick={() => onChange(value.filter(x => x !== w))}><X size={12}/></button></span>)}</div>}</div>;
}
