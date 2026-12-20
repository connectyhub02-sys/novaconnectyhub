"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Film, Image as ImageIcon, Images, Loader2, ShieldCheck, Sparkles, Upload, Wand2 } from "lucide-react";
import type { CreativeBrief, CreativeReport } from "@/lib/meta/creative-policy";
import { MetaCampaignLaunch } from "./meta-campaign-launch";
import type { AssistedManager } from "./meta-assisted-campaign";

type Media = { id: string; fileName: string; storageUrl: string; contentType: string };
type Post = { status?: string; media?: { url?: string }[]; mediaUrl?: string | null };
type Job = { id: string; mode: string; status: string; brief: CreativeBrief; result: CreativeReport | null; charge_credits: number | null; error_message: string | null; proposal_approval?: { approvedAt: string } | null };
type Tariff = { feature: string; inputPerThousand: number; outputPerThousand: number; perMedia: number; minimum: number };
type Format = "photo" | "video" | "carousel";
type Source = "library" | "upload" | "ai";

const steps = ["Produto", "Formato e material", "Verba e destino", "Proposta do gestor"] as const;
const input = "mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
const card = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;
const isVideo = (m: Media) => m.contentType.startsWith("video/");

/**
 * "Deixa com o gestor": the company's Meta Ads specialist builds the campaign from the catalog and the
 * company's publications. Credits are shown before any AI step; the campaign is created paused and only
 * the owner activates it (MetaCampaignLaunch asks for an explicit spend approval).
 */
export function MetaManagerCampaign({ companyId, organizationId, admin, manager, currency }: { companyId?: string; organizationId: string; admin: boolean; manager: AssistedManager; currency?: string | null }) {
  const suffix = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
  const [step, setStep] = useState(0);
  const [products, setProducts] = useState<{ id: string; title: string }[]>([]);
  const [media, setMedia] = useState<Media[]>([]), [published, setPublished] = useState<Set<string>>(new Set());
  const [tariffs, setTariffs] = useState<Tariff[]>([]), [jobs, setJobs] = useState<Job[]>([]);
  const [productId, setProductId] = useState(""), [goal, setGoal] = useState("");
  const [format, setFormat] = useState<Format>("photo"), [source, setSource] = useState<Source>("library"), [picked, setPicked] = useState<string[]>([]);
  const [aiPrompt, setAiPrompt] = useState(""), [aiQuote, setAiQuote] = useState<{ fingerprint: string; reservation: number; model: string } | null>(null);
  const [budget, setBudget] = useState(30), [destination, setDestination] = useState("");
  const [jobId, setJobId] = useState<string | null>(null), [approveCheck, setApproveCheck] = useState(false);
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [loadError, setLoadError] = useState("");
  const proposalCurrency = currency && ["BRL", "USD", "EUR"].includes(currency) ? currency : "BRL";

  const load = useCallback(async () => {
    const [r, m] = await Promise.all([fetch(`/api/dashboard/meta-creative${suffix}`, { cache: "no-store" }), fetch(`/api/dashboard/meta-organic${suffix}`, { cache: "no-store" })]);
    const data = await r.json(); if (!r.ok) throw Error(data.error || "O gestor não conseguiu abrir o estúdio desta empresa.");
    setJobs(data.jobs ?? []); setTariffs(data.tariffs ?? []); setProducts(data.products ?? []);
    if (m.ok) {
      const o = (await m.json()).overview ?? {};
      setMedia(Array.isArray(o.media) ? o.media : []);
      // Media already used in published posts: the publications the specialist prefers to reuse.
      const urls = (Array.isArray(o.items) ? o.items as Post[] : []).filter(p => p.status === "published")
        .flatMap(p => [p.mediaUrl, ...(p.media ?? []).map(x => x.url)]).filter((u): u is string => Boolean(u));
      setPublished(new Set(urls));
    }
  }, [suffix]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial dos dados ao abrir a tela.
  useEffect(() => { load().catch(e => setLoadError(e instanceof Error ? e.message : "Estúdio indisponível.")); }, [load]);

  const product = products.find(p => p.id === productId);
  const library = useMemo(() => media.filter(m => format === "video" ? isVideo(m) : !isVideo(m))
    .sort((a, b) => Number(published.has(b.storageUrl)) - Number(published.has(a.storageUrl))), [media, format, published]);
  const max = format === "carousel" ? 10 : 1;
  const job = jobs.find(j => j.id === jobId);
  const report = job?.result;
  const tariff = tariffs.find(t => t.feature === "ai_traffic_manager");
  // Typical proposal: ~8k input and ~3k output tokens plus the media analysed. The real total is charged once.
  const estimate = tariff ? Math.max(tariff.minimum, Math.ceil(8 * tariff.inputPerThousand + 3 * tariff.outputPerThousand + tariff.perMedia * Math.max(1, picked.length))) : null;

  function toggle(id: string) {
    setPicked(p => p.includes(id) ? p.filter(x => x !== id) : max === 1 ? [id] : p.length >= max ? p : [...p, id]);
  }
  async function uploadFile(file: File) {
    const form = new FormData(); form.set("file", file);
    const r = await fetch(`/api/dashboard/meta-organic/media${suffix}`, { method: "POST", body: form });
    const d = await r.json(); if (!r.ok) throw Error(d.error || "Envio falhou.");
    setMedia(d.overview.media); return String(d.media.id);
  }
  async function uploadFiles(files: File[]) {
    if (!files.length) return;
    if (format === "video" ? files.length > 1 || !files[0].type.startsWith("video/") : files.some(f => !f.type.startsWith("image/"))) { setError(format === "video" ? "Envie um vídeo MP4." : "Envie imagens JPG ou PNG."); return; }
    setBusy("Enviando…"); setError("");
    try { const ids: string[] = []; for (const f of files.slice(0, max)) ids.push(await uploadFile(f)); setPicked(p => max === 1 ? ids.slice(0, 1) : [...p, ...ids].slice(0, max)); setSource("library"); }
    catch (e) { setError(e instanceof Error ? e.message : "Envio falhou."); } finally { setBusy(""); }
  }
  const studioUrl = `/api/dashboard/office/image?shell=${admin ? "admin" : "client"}&companyId=${encodeURIComponent(organizationId)}`;
  const studioBody = () => ({ prompt: [product?.title, aiPrompt].filter(Boolean).join(". ").slice(0, 900), format: format === "carousel" ? "carousel" : "post" });
  async function quoteImage() {
    setBusy("Calculando créditos…"); setError(""); setAiQuote(null);
    try { const r = await fetch(studioUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...studioBody(), action: "quote" }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Criação de imagem indisponível para esta empresa."); setAiQuote(d); }
    catch (e) { setError(e instanceof Error ? e.message : "Criação de imagem indisponível."); } finally { setBusy(""); }
  }
  async function createImage() {
    if (!aiQuote) return;
    setBusy("O gestor está criando a imagem…"); setError("");
    try {
      const r = await fetch(studioUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...studioBody(), action: "generate", id: crypto.randomUUID(), fingerprint: aiQuote.fingerprint, reservation: aiQuote.reservation }) });
      const d = await r.json(); if (!r.ok || !d.image) throw Error(d.error || "A IA não devolveu a imagem. Confira o histórico de IA antes de repetir.");
      const bytes = Uint8Array.from(atob(d.image.data), c => c.charCodeAt(0));
      const ext = d.image.type === "image/png" ? "png" : d.image.type === "image/webp" ? "webp" : "jpg";
      const id = await uploadFile(new File([bytes], `criado-pelo-gestor.${ext}`, { type: d.image.type }));
      setPicked(p => max === 1 ? [id] : [...p, id].slice(0, max)); setAiQuote(null); setSource("library");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar a imagem."); } finally { setBusy(""); }
  }
  async function propose() {
    const id = crypto.randomUUID(); setJobId(id); setBusy("O gestor está montando a campanha…"); setError(""); setApproveCheck(false);
    try {
      const r = await fetch(`/api/dashboard/meta-creative${suffix}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        requestId: id, mode: "campaign", assistance: "automatic", mediaId: picked[0], mediaIds: picked, productId: productId || null, sourceAnalysisId: null,
        prompt: "", goal: goal || manager?.goal || "", audience: "", destination, budgetMode: "CBO", dailyBudget: budget, currency: proposalCurrency, adCount: 3, analyze: true }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Proposta indisponível."); setJobs(d.jobs ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Confira o histórico antes de repetir."); await load().catch(() => undefined); } finally { setBusy(""); }
  }
  async function approve() {
    if (!job || !approveCheck) return;
    setBusy("Registrando aprovação…"); setError("");
    try { const r = await fetch(`/api/dashboard/meta-creative${suffix}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve_proposal", requestId: job.id }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível aprovar."); setJobs(d.jobs ?? []); }
    catch (e) { setError(e instanceof Error ? e.message : "Confira a aprovação."); } finally { setBusy(""); }
  }

  function canGo(i: number) {
    if (i === 0) return Boolean(productId || goal.trim().length >= 5);
    if (i === 1) return format === "carousel" ? picked.length >= 2 : picked.length === 1;
    if (i === 2) return budget >= 1 && budget <= 100000 && /^https:\/\/\S+\.\S+/i.test(destination);
    return true;
  }
  if (loadError) return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{loadError}</p>;
  const locked = Boolean(busy) || Boolean(jobId);

  return <div className="space-y-4">
    <ol aria-label="Etapas" className="flex gap-1">{steps.map((label, i) => <li key={label} className="flex-1"><span className={`block h-1.5 rounded-full ${i <= step ? "bg-blue-600" : "bg-slate-200"}`}/><span className={`mt-1 hidden text-[11px] sm:block ${i === step ? "font-semibold text-blue-700" : "text-slate-400"}`}>{label}</span></li>)}</ol>

    {step === 0 && <fieldset disabled={locked} className="space-y-3">
      <legend className="text-base font-semibold text-slate-900">O que o gestor vai anunciar?</legend>
      {products.length > 0 ? <label className="block text-xs font-medium text-slate-600">Produto do seu catálogo<select className={input} value={productId} onChange={e => setProductId(e.target.value)}><option value="">Nenhum produto específico</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
        : <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Seu catálogo está vazio. Cadastre produtos em Catálogo e pedidos para o gestor usar preços e descrições reais, ou descreva abaixo.</p>}
      <label className="block text-xs font-medium text-slate-600">O que você quer alcançar? {productId ? "(opcional)" : ""}<textarea className={input} rows={2} maxLength={500} placeholder={manager?.goal ?? "Ex.: vender mais pizzas no fim de semana"} value={goal} onChange={e => setGoal(e.target.value)}/></label>
    </fieldset>}

    {step === 1 && <fieldset disabled={Boolean(busy)} className="space-y-3">
      <legend className="text-base font-semibold text-slate-900">Qual formato de anúncio?</legend>
      <div className="grid gap-2 sm:grid-cols-3">{([["photo", ImageIcon, "Foto", "Uma imagem"], ["video", Film, "Vídeo", "Um vídeo MP4"], ["carousel", Images, "Carrossel", "De 2 a 10 imagens"]] as const).map(([id, Icon, label, hint]) =>
        <button key={id} type="button" onClick={() => { setFormat(id); setPicked([]); if (id === "video" && source === "ai") setSource("library"); }} className={card(format === id)}><Icon size={18} className="mt-0.5 text-blue-600"/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
      <div role="group" aria-label="Origem do material" className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-xs">
        {([["library", "Minhas publicações e biblioteca"], ["upload", "Enviar agora"], ...(format === "video" ? [] : [["ai", "Criar com IA"]])] as [Source, string][]).map(([id, label]) =>
          <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)} className={`flex-1 rounded-md px-2 py-1.5 font-medium ${source === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"}`}>{label}</button>)}
      </div>
      {source === "library" && (library.length ? <div className="grid max-h-72 grid-cols-3 gap-2 overflow-auto sm:grid-cols-5">{library.map(m => { const on = picked.includes(m.id); return <button key={m.id} type="button" onClick={() => toggle(m.id)} className={`relative aspect-square overflow-hidden rounded-lg border-2 ${on ? "border-blue-600" : "border-transparent"}`} title={m.fileName}>
          <Thumb media={m}/>
          {published.has(m.storageUrl) && <span className="absolute left-1 top-1 rounded bg-emerald-600 px-1 text-[9px] font-semibold text-white">Publicado</span>}
          {on && <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-blue-600 text-white"><Check size={12}/></span>}</button>; })}</div>
        : <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Ainda não há {format === "video" ? "vídeos" : "imagens"} nas suas publicações. Envie agora{format === "video" ? "" : " ou peça ao gestor para criar com IA"}.</p>)}
      {source === "upload" && <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 p-5 text-center text-xs text-slate-500 hover:border-blue-400"><Upload size={22}/>{format === "video" ? "Vídeo MP4" : format === "carousel" ? "Até 10 imagens JPG ou PNG" : "Uma imagem JPG ou PNG"}
        <input type="file" className="sr-only" multiple={format === "carousel"} accept={format === "video" ? "video/mp4" : "image/jpeg,image/png"} onChange={e => { void uploadFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}/></label>}
      {source === "ai" && <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3">
        <label className="block text-xs font-medium text-slate-600">Descreva a imagem que o gestor deve criar<textarea className={input} rows={2} maxLength={800} placeholder="Ex.: pizza de calabresa saindo do forno, fundo escuro, luz quente" value={aiPrompt} onChange={e => { setAiPrompt(e.target.value); setAiQuote(null); }}/></label>
        {!aiQuote ? <button type="button" disabled={(aiPrompt + (product?.title ?? "")).trim().length < 8} onClick={quoteImage} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 disabled:opacity-40"><Wand2 size={14}/>Ver quantos créditos custa</button>
          : <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-white px-2 py-1 ring-1 ring-violet-200">Reserva de <b>{aiQuote.reservation}</b> créditos · {aiQuote.model}</span>
            <button type="button" onClick={createImage} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white"><Sparkles size={14}/>Criar imagem</button></div>}
        <p className="text-[11px] text-slate-500">A imagem criada vai para a sua biblioteca e já fica selecionada. Cobramos o consumo real uma única vez.</p>
      </div>}
      <p className="text-xs text-slate-500">{format === "carousel" ? `${picked.length} de até 10 imagens selecionadas (mínimo 2).` : picked.length ? "Material selecionado." : "Selecione o material."}</p>
    </fieldset>}

    {step === 2 && <fieldset disabled={locked} className="space-y-3">
      <legend className="text-base font-semibold text-slate-900">Verba e destino</legend>
      <label className="block text-xs font-medium text-slate-600">Quanto quer investir por dia ({proposalCurrency})<input className={input} type="number" min={1} max={100000} step="0.01" value={budget} onChange={e => setBudget(Number(e.target.value))}/></label>
      <div className="flex flex-wrap gap-1.5">{[20, 30, 50, 100].map(v => <button key={v} type="button" onClick={() => setBudget(v)} className={`rounded-full px-3 py-1 text-xs ${budget === v ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{v}/dia</button>)}</div>
      <label className="block text-xs font-medium text-slate-600">Para onde levar as pessoas (site ou loja, começa com https://)<input className={input} type="url" placeholder="https://" value={destination} onChange={e => setDestination(e.target.value)}/></label>
      <p className="text-xs text-slate-500">O gestor decide a estrutura (CBO ou ABO), o público e os textos de acordo com a formação do seu ramo. Você revisa tudo antes.</p>
    </fieldset>}

    {step === 3 && <div className="space-y-3">
      {!jobId && <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-sm">
        <p className="font-semibold text-slate-900">Pronto para o gestor montar a campanha</p>
        <p className="text-xs text-slate-600">{product?.title ?? goal} · {format === "video" ? "vídeo" : format === "carousel" ? `carrossel de ${picked.length} imagens` : "foto"} · {budget} {proposalCurrency}/dia</p>
        <p className="text-xs text-slate-700">Custo estimado: <b>{estimate !== null ? `cerca de ${estimate} créditos` : "conforme a tabela do seu plano"}</b>. Reservamos antes e cobramos o consumo real uma única vez. Nada é publicado nem gasto na Meta nesta etapa.</p>
        <button type="button" disabled={Boolean(busy)} onClick={propose} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Sparkles size={15}/>Gestor, monte a campanha</button>
      </div>}
      {jobId && !report && <p role="status" className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">{busy ? <Loader2 size={15} className="animate-spin"/> : null}{job?.error_message || busy || "Proposta em preparação. Atualize em instantes."}
        {!busy && <button type="button" className="ml-auto text-xs underline" onClick={() => load().catch(() => undefined)}>Atualizar</button>}</p>}
      {report?.campaign && job && <article className="space-y-3 rounded-xl border border-slate-200 p-3 text-sm">
        <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] uppercase tracking-wide text-blue-600">Proposta do gestor</p><h3 className="font-semibold text-slate-900">{report.campaign.name}</h3></div>{report.score !== null && <span className="text-lg font-bold text-blue-600">{report.score}<small className="text-xs">/100</small></span>}</div>
        <p className="text-slate-700">{report.campaign.objective}</p>
        <div className="flex flex-wrap gap-1.5 text-[11px]"><span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">{report.campaign.budgetMode}</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{report.campaign.adSets.length} conjunto(s)</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{report.campaign.ads.length} anúncio(s)</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{report.campaign.dailyBudget ?? budget} {report.campaign.currency ?? proposalCurrency}/dia</span></div>
        <p className="text-xs text-slate-600"><b>Público:</b> {report.campaign.audience}</p>
        <div className="grid gap-2 sm:grid-cols-2">{report.campaign.ads.map((ad, i) => <div key={i} className="rounded-lg bg-slate-50 p-2"><p className="text-xs font-semibold text-slate-900">{ad.headline || ad.name}</p><p className="mt-1 line-clamp-4 whitespace-pre-wrap text-xs text-slate-600">{ad.primaryText}</p><p className="mt-1 text-[11px] text-blue-700">{ad.cta}</p></div>)}</div>
        <p className="text-[11px] text-slate-500">Créditos usados: {job.charge_credits ?? "em conferência"}.</p>
        {job.proposal_approval ? <MetaCampaignLaunch key={job.id} companyId={companyId} proposalId={job.id} brief={job.brief}/> : <div className="space-y-2 rounded-lg border border-blue-200 p-2">
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={approveCheck} onChange={e => setApproveCheck(e.target.checked)}/>Revisei o material, os textos, o público e a verba desta proposta.</label>
          <button type="button" disabled={!approveCheck || Boolean(busy)} onClick={approve} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"><Check size={14}/>Aprovar proposta</button>
          <p className="text-[11px] text-slate-500">Depois de aprovar, você confere a campanha final e o gestor cria tudo pausado. Ativar e gastar exige outra confirmação sua.</p>
        </div>}
      </article>}
      {report && !report.campaign && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">O gestor não conseguiu montar a campanha com este material. Tente outro material ou veja o histórico no estúdio completo.</p>}
    </div>}

    {busy && step < 3 && <p role="status" className="flex items-center gap-2 text-xs text-blue-800"><Loader2 size={14} className="animate-spin"/>{busy}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    <div className="flex items-center justify-between gap-2">
      <button type="button" disabled={step === 0 || locked} onClick={() => setStep(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"><ArrowLeft size={15}/>Voltar</button>
      {step < 3 && <button type="button" disabled={!canGo(step) || Boolean(busy)} onClick={() => setStep(step + 1)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Continuar<ArrowRight size={15}/></button>}
    </div>
    <p className="flex items-start gap-2 text-[11px] text-emerald-700"><ShieldCheck size={14} className="shrink-0"/>O gestor cria tudo pausado. Ativar e mudar verba sempre dependem do seu clique.</p>
  </div>;
}
function Thumb({ media }: { media: Media }) {
  if (isVideo(media)) return <video src={media.storageUrl} muted preload="metadata" className="size-full object-cover"/>;
  // eslint-disable-next-line @next/next/no-img-element -- company media served from storage with signed URLs
  return <img src={media.storageUrl} alt={media.fileName} loading="lazy" className="size-full object-cover"/>;
}
