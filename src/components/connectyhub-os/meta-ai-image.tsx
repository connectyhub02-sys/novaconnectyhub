"use client";
import { useEffect, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, PenLine, Sparkles, Store, X } from "lucide-react";
import { adInput, type AdProduct, type GalleryMedia } from "./meta-ad-parts";
import { CreditNote } from "./meta-ai-templates";
import { PanelTabs } from "./panel-tabs";

const formats = [["feed", "Feed (4:5)"], ["square", "Quadrado (1:1)"], ["story", "Stories e Reels (9:16)"]] as const, maxImages = 4;
type Upload = { name: string; data: string };

/** Makes the picture smaller in the browser and returns its base64, so sending is quick on a phone. */
async function shrink(file: File): Promise<Upload> {
  const bitmap = await createImageBitmap(file).catch(() => { throw Error(`Não consegui abrir ${file.name}. Use JPG, PNG ou WEBP.`); });
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const paper = canvas.getContext("2d")!;
  paper.fillStyle = "#fff"; paper.fillRect(0, 0, canvas.width, canvas.height); paper.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  return { name: file.name, data: canvas.toDataURL("image/jpeg", 0.88).split(",")[1] };
}

/** Ad picture made by the AI from the store's products, from photos the person sends, or only from a description. */
export function AiAdImage({ companyId, onCreated }: { companyId?: string; onCreated: (m: GalleryMedia) => void }) {
  const endpoint = `/api/dashboard/meta-ad-image${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [products, setProducts] = useState<AdProduct[] | null>(null), [from, setFrom] = useState<"store" | "own">("store");
  const [productIds, setProductIds] = useState<string[]>([]), [uploads, setUploads] = useState<Upload[]>([]), [prompt, setPrompt] = useState(""), [phrase, setPhrase] = useState("");
  const [format, setFormat] = useState<typeof formats[number][0]>("feed"), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [quote, setQuote] = useState<{ key: string; estimate: number; reservation: number; internal: boolean } | null>(null);
  const request = useRef({ id: "", brief: "" });
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); return d.products as AdProduct[]; })
      .then(list => { setProducts(list); if (!list.length) setFrom("own"); }).catch(() => { if (!abort.signal.aborted) { setProducts([]); setFrom("own"); } });
    return () => abort.abort();
  }, [endpoint]);
  const used = from === "store" ? productIds : [], total = used.length + uploads.length, ready = prompt.trim().length >= 8 || total > 0, quoteKey = `${total}`;
  // Only the number of pictures changes the price, so the text can be typed without asking again.
  useEffect(() => {
    if (!ready) return;
    const abort = new AbortController();
    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, signal: abort.signal, body: JSON.stringify({ action: "quote", prompt: "Imagem de anúncio", uploads: Array.from({ length: Number(quoteKey) }, () => "AAAA") }) })
      .then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setQuote({ ...d, key: quoteKey }); setError(""); }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error && e.message ? e.message : "Não foi possível calcular os créditos."); });
    return () => abort.abort();
  }, [endpoint, ready, quoteKey]);
  const price = quote?.key === quoteKey ? quote : null;
  async function send(files: File[]) {
    setError("");
    const free = maxImages - total;
    if (files.length > free) setError(`Use até ${maxImages} imagens ao todo.`);
    try { const added = await Promise.all(files.slice(0, Math.max(0, free)).map(shrink)); setUploads(v => [...v, ...added]); } catch (e) { setError(e instanceof Error ? e.message : "Não consegui abrir a imagem."); }
  }
  async function create() {
    const brief = JSON.stringify({ prompt: prompt.trim(), phrase: phrase.trim(), format, productIds: used, uploads: uploads.map(u => u.data) });
    // Trying the same request again recovers the picture already paid for instead of making another one.
    if (!request.current.id || request.current.brief !== brief) request.current = { id: crypto.randomUUID(), brief };
    setBusy(true); setError("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...JSON.parse(brief), action: "generate", requestId: request.current.id }) }), d = await r.json();
      if (!r.ok) throw Error(d.error || "Não foi possível criar a imagem."); onCreated(d.media);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar a imagem."); } finally { setBusy(false); }
  }
  const label = "block text-xs font-medium text-slate-600", chip = (on: boolean) => `rounded-full px-3 py-1.5 text-xs font-medium ${on ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"}`;
  if (!products) return <p role="status" className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin"/>Abrindo a sua loja…</p>;
  return <fieldset disabled={busy} className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
    <PanelTabs variant="sub" label="Como criar a imagem" value={from} onChange={setFrom} items={[{ id: "store", label: "Gerar com os conteúdos da minha loja", icon: Store, iconColor: "#EA580C", hidden: !products.length }, { id: "own", label: "Descrever ou enviar imagens", icon: PenLine, iconColor: "#7C3AED" }]}/>
    {from === "store" && products.length > 0 && <div className="space-y-1.5"><p className={label}>Escolha até {maxImages} produtos. A IA usa a foto de cada um.</p>
      <div className="grid max-h-60 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">{products.map(p => { const on = productIds.includes(p.id); return <button key={p.id} type="button" aria-pressed={on} title={p.title} disabled={!on && total >= maxImages} onClick={() => setProductIds(v => on ? v.filter(x => x !== p.id) : [...v, p.id])}
        className={`relative aspect-square overflow-hidden rounded-lg border-2 bg-slate-100 disabled:opacity-40 ${on ? "border-violet-600" : "border-transparent hover:border-violet-200"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- product photo from the company's store */}
        <img src={p.image ?? ""} alt="" loading="lazy" className="size-full object-cover"/><span className="absolute inset-x-0 bottom-0 truncate bg-slate-900/70 px-1 py-0.5 text-[10px] text-white">{p.title}</span>
        {on && <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-violet-600 text-white"><Check size={12}/></span>}</button>; })}</div></div>}
    <div className="space-y-1.5"><p className={label}>Suas imagens (opcional): logotipo, foto do prato, do produto ou do lugar</p>
      <div className="flex flex-wrap items-center gap-2">{uploads.map((u, i) => <span key={u.name + i} className="relative size-16 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the picture being sent */}
        <img src={`data:image/jpeg;base64,${u.data}`} alt={u.name} className="size-full object-cover"/><button type="button" aria-label={`Tirar ${u.name}`} onClick={() => setUploads(v => v.filter((_, x) => x !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/70 p-0.5 text-white"><X size={11}/></button></span>)}
        {total < maxImages && <label className="flex h-16 cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-violet-300 bg-white px-3 text-xs font-semibold text-violet-700 hover:bg-violet-50"><ImagePlus size={15}/>Enviar imagens<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void send(files); }}/></label>}</div></div>
    <label className={label}>{total ? "Como você quer a imagem? (opcional)" : "Descreva a imagem"}<textarea className={adInput} rows={2} maxLength={800} placeholder="Ex.: pizza saindo do forno a lenha, mesa de madeira, luz quente, o meu logotipo no canto" value={prompt} onChange={e => setPrompt(e.target.value)}/></label>
    <label className={label}>Frase escrita na imagem (opcional)<input className={adInput} maxLength={60} placeholder="Ex.: Peça pelo WhatsApp" value={phrase} onChange={e => setPhrase(e.target.value)}/></label>
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Formato da imagem">{formats.map(([id, name]) => <button key={id} type="button" aria-pressed={format === id} onClick={() => setFormat(id)} className={chip(format === id)}>{name}</button>)}</div>
    {ready && !error && <CreditNote quote={price} loading={!price}/>}
    {error && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{error}</p>}
    <button type="button" disabled={!ready || !price} onClick={() => void create()} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? <><Loader2 size={16} className="animate-spin"/>Criando a imagem… pode levar 1 minuto</> : <><Sparkles size={16}/>Criar imagem</>}</button>
    <p className="text-[11px] text-slate-500">A imagem entra na sua biblioteca e já fica escolhida. Confira o produto e os textos antes de publicar.</p>
  </fieldset>;
}
