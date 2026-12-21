"use client";
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { InstagramBrandIcon, FacebookBrandIcon } from "@/components/marketing/brand-icons";

export type PickedPost = { network: "facebook" | "instagram"; id: string; image: string | null; text: string; kind: string };
type Post = PickedPost & { date: string | null; link: string | null; eligible: boolean; reason: string | null };

/** Recent posts of the company's Instagram and Facebook Page that can become an ad ("Usar publicação existente"). */
export function PostPicker({ url, value, onChange }: { url: string; value: PickedPost | null; onChange: (p: PickedPost) => void }) {
  const [network, setNetwork] = useState<"instagram" | "facebook">(value?.network ?? "instagram");
  const [data, setData] = useState<Record<string, { posts: Post[]; notice?: string }>>({}), [error, setError] = useState("");
  const current = data[network];
  useEffect(() => {
    if (current) return;
    const abort = new AbortController();
    fetch(`${url}&view=posts&network=${network}`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível ler as publicações.");
      setData(v => ({ ...v, [network]: { posts: d.posts ?? [], notice: d.notice } })); setError(""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [url, network, current]);
  return <div className="space-y-2">
    <div role="tablist" aria-label="Rede" className="flex border-b border-slate-200">
      {([["instagram", "Instagram", InstagramBrandIcon], ["facebook", "Facebook", FacebookBrandIcon]] as const).map(([id, label, Icon]) =>
        <button key={id} type="button" role="tab" aria-selected={network === id} onClick={() => setNetwork(id)} className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold ${network === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-600"}`}><Icon size={14}/>{label}</button>)}
    </div>
    {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
    {!current && !error && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>Buscando as publicações…</p>}
    {current?.notice && <p className="text-xs text-amber-800">{current.notice}</p>}
    {current && !current.posts.length && !current.notice && <p className="text-xs text-slate-500">Nenhuma publicação recente.</p>}
    <div className="grid max-h-96 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">{current?.posts.map(p => { const on = value?.id === p.id;
      return <button key={p.id} type="button" disabled={!p.eligible} title={p.reason ?? p.text} aria-pressed={on} onClick={() => onChange({ network: p.network, id: p.id, image: p.image, text: p.text, kind: p.kind })}
        className={`relative overflow-hidden rounded-lg border text-left disabled:cursor-not-allowed disabled:opacity-40 ${on ? "border-blue-600 ring-2 ring-blue-200" : "border-slate-200 hover:border-blue-300"}`}>
        {p.image ? <img src={p.image} alt="" className="aspect-square w-full object-cover"/> : <span className="flex aspect-square items-center justify-center bg-slate-100 p-2 text-[10px] text-slate-500">{p.text.slice(0, 80) || "Sem imagem"}</span>}{/* eslint-disable-line @next/next/no-img-element -- Meta CDN */}
        <span className="block truncate px-1.5 py-1 text-[10px] text-slate-600">{p.date ? new Date(p.date).toLocaleDateString("pt-BR") : ""}{p.kind && p.kind !== "post" ? ` · ${p.kind === "reels" ? "Reels" : p.kind === "video" ? "Vídeo" : p.kind === "carousel_album" ? "Carrossel" : "Foto"}` : ""}</span>
        {on && <span className="absolute right-1 top-1 rounded-full bg-blue-600 p-0.5 text-white"><Check size={12}/></span>}
        {!p.eligible && <span className="absolute inset-x-0 bottom-6 bg-white/90 px-1 text-[9px] text-slate-700">Não pode ser anunciada</span>}
      </button>; })}</div>
    <p className="text-[11px] text-slate-500">O anúncio usa a publicação como ela está: texto, imagem, curtidas e comentários continuam. Publicações com música de terceiros ou marcação de parceria podem não ser aceitas pela Meta.</p>
  </div>;
}
