"use client";
import { PlacementPreview, initialPlacements } from "./meta-placements";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Film, Image as ImageIcon, Images, Loader2, ShieldCheck, Sparkles, Wand2 } from "lucide-react";
import type { CreativeBrief, CreativeReport } from "@/lib/meta/creative-policy";
import { brl } from "@/lib/meta/ad-options";
import { MetaCampaignLaunch, type LaunchTarget } from "./meta-campaign-launch";
import { recommendedDestination, type AssistedManager } from "./meta-assisted-campaign";
import { FormatIcon } from "./meta-ad-parts";
import {
  AdPhonePreview, BudgetChips, DestinationPicker, MediaGallery, MoneyInput, ProductPicker, adDestination, destinationLink, destinationReady,
  destinationSummary, initialDestination, scannedKey, type AdProduct, type AdSetup, type DestinationState, type GalleryMedia, type GalleryMode,
} from "./meta-ad-parts";

type Job = { id: string; mode: string; status: string; brief: CreativeBrief; result: CreativeReport | null; charge_credits: number | null; error_message: string | null; proposal_approval?: { approvedAt: string } | null };
type Tariff = { feature: string; inputPerThousand: number; outputPerThousand: number; perMedia: number; minimum: number };
type Format = "photo" | "video" | "carousel";

const steps = ["Produto", "Formato e material", "Verba e destino", "Proposta do gestor"] as const;
const input = "mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
const card = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;

/**
 * "Deixa com o gestor": the company's Meta Ads specialist builds the campaign from the catalog and the
 * company's publications. Credits are shown before any AI step; the campaign is created paused and only
 * the owner activates it (MetaCampaignLaunch asks for an explicit spend approval).
 */
export function MetaManagerCampaign({ companyId, organizationId, admin, manager, currency, pixelProblem, onOpenPixel }: { companyId?: string; organizationId: string; admin: boolean; manager: AssistedManager; currency?: string | null; pixelProblem?: string | null; onOpenPixel?: () => void }) {
  const suffix = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
  const toolsUrl = "/api/dashboard/meta-tools?" + new URLSearchParams(companyId ? { companyId } : {});
  const [step, setStep] = useState(0);
  const [setup, setSetup] = useState<AdSetup>();
  const [products, setProducts] = useState<AdProduct[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]), [jobs, setJobs] = useState<Job[]>([]);
  const [productId, setProductId] = useState(""), [goal, setGoal] = useState("");
  const [format, setFormat] = useState<Format>("photo"), [source, setSource] = useState<"gallery" | "ai">("gallery"), [picked, setPicked] = useState<GalleryMedia[]>([]);
  const [aiPrompt, setAiPrompt] = useState(""), [aiQuote, setAiQuote] = useState<{ fingerprint: string; reservation: number; model: string } | null>(null);
  const [budget, setBudget] = useState(30);
  const [dest, setDest] = useState<DestinationState>({ kind: "", sender: "", site: "", questions: ["FULL_NAME", "PHONE"], privacy: "" });
  const [jobId, setJobId] = useState<string | null>(null), [approveCheck, setApproveCheck] = useState(false);
  const [busy, setBusy] = useState(""), [error, setError] = useState(""), [loadError, setLoadError] = useState("");
  const proposalCurrency = currency && ["BRL", "USD", "EUR"].includes(currency) ? currency : "BRL";

  const load = useCallback(async () => {
    const r = await fetch(`/api/dashboard/meta-creative${suffix}`, { cache: "no-store" });
    const data = await r.json(); if (!r.ok) throw Error(data.error || "O gestor não conseguiu abrir o estúdio desta empresa.");
    setJobs(data.jobs ?? []); setTariffs(data.tariffs ?? []); setProducts(data.products ?? []);
  }, [suffix]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial dos dados ao abrir a tela.
  useEffect(() => { load().catch(e => setLoadError(e instanceof Error ? e.message : "Estúdio indisponível.")); }, [load]);
  useEffect(() => {
    const abort = new AbortController();
    fetch(toolsUrl + "&view=setup", { cache: "no-store", signal: abort.signal }).then(async r => {
      const data = await r.json(); if (!r.ok) throw Error(data.error || "Confira a conexão Meta.");
      setSetup(data); setDest(initialDestination(data));
    }).catch(e => { if (!abort.signal.aborted) setLoadError(e instanceof Error ? e.message : "Confira a conexão Meta."); });
    return () => abort.abort();
  }, [toolsUrl]);

  const product = products.find(p => p.id === productId);
  const max = format === "carousel" ? 10 : 1;
  const job = jobs.find(j => j.id === jobId);
  const report = job?.result;
  const tariff = tariffs.find(t => t.feature === "ai_traffic_manager");
  // Typical proposal: ~8k input and ~3k output tokens plus the media analysed. The real total is charged once.
  const estimate = tariff ? Math.max(tariff.minimum, Math.ceil(8 * tariff.inputPerThousand + 3 * tariff.outputPerThousand + tariff.perMedia * Math.max(1, picked.length))) : null;
  // The gestor offers only site, WhatsApp and form (the picker here is not "extended").
  const destinationType = adDestination(dest.kind) as LaunchTarget["destinationType"];
  const link = setup ? destinationLink(dest, setup, product) : "";
  const target: LaunchTarget | undefined = setup && dest.kind ? {
    destinationType, summary: destinationSummary(dest, setup, product),
    ...(destinationType === "WEBSITE" ? { destination: link } : destinationType === "WHATSAPP"
      ? (dest.sender.startsWith(scannedKey) ? { instanceId: dest.sender.slice(scannedKey.length) } : { connectionId: dest.sender })
      : { questions: dest.questions, privacyUrl: dest.privacy.trim() }),
  } : undefined;

  async function uploadFile(file: File) {
    const form = new FormData(); form.set("file", file);
    const r = await fetch(`/api/dashboard/meta-organic/media${suffix}`, { method: "POST", body: form });
    const d = await r.json(); if (!r.ok) throw Error(d.error || "Envio falhou.");
    return { id: String(d.media.id), fileName: d.media.fileName, contentType: d.media.contentType, storageUrl: d.media.storageUrl } as GalleryMedia;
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
      const media = await uploadFile(new File([bytes], `criado-pelo-gestor.${ext}`, { type: d.image.type }));
      setPicked(p => max === 1 ? [media] : [...p, media].slice(0, max)); setAiQuote(null); setSource("gallery");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar a imagem."); } finally { setBusy(""); }
  }
  async function propose() {
    const id = crypto.randomUUID(); setJobId(id); setBusy("O gestor está montando a campanha…"); setError(""); setApproveCheck(false);
    try {
      const r = await fetch(`/api/dashboard/meta-creative${suffix}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        requestId: id, mode: "campaign", assistance: "automatic", mediaId: picked[0]?.id, mediaIds: picked.map(m => m.id), productId: productId || null, sourceAnalysisId: null,
        prompt: "", goal: goal || manager?.goal || "", audience: "", destination: destinationType === "WEBSITE" ? link : "", destinationType,
        budgetMode: "CBO", dailyBudget: budget, currency: proposalCurrency, adCount: 3, analyze: true }) });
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
    if (i === 0) return Boolean(productId || goal.trim().length >= 5 || (!products.length && (manager?.goal ?? "").length >= 5));
    if (i === 1) return format === "carousel" ? picked.length >= 2 : picked.length === 1;
    if (i === 2) return budget >= 1 && Boolean(setup) && destinationReady(dest, setup!, pixelProblem);
    return true;
  }
  if (loadError) return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{loadError}</p>;
  const locked = Boolean(busy) || Boolean(jobId);
  const firstAd = report?.campaign?.ads[0];
  const galleryMode: GalleryMode = format === "video" ? "video" : format === "carousel" ? "carousel" : "image";

  return <div className="space-y-4">
    <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-slate-700">
      <p className="mb-1 font-semibold text-slate-900">Como o gestor trabalha</p>
      <ol className="grid gap-1 sm:grid-cols-4">
        <li><b>1.</b> Você escolhe o produto, o material, a verba e para onde levar as pessoas.</li>
        <li><b>2.</b> O gestor{manager?.activityLabel ? `, formado em ${manager.focus ?? manager.activityLabel},` : ""} monta a estrutura (CBO ou ABO), o público e 3 textos. Usa créditos de IA, e o valor aparece antes.</li>
        <li><b>3.</b> Você confere a proposta e aprova.</li>
        <li><b>4.</b> Ele cria tudo na Meta, pausado. Ativar a verba depende do seu clique.</li>
      </ol>
    </div>
    <ol aria-label="Etapas" className="flex gap-1">{steps.map((label, i) => <li key={label} className="flex-1"><span className={`block h-1.5 rounded-full ${i <= step ? "bg-blue-600" : "bg-slate-200"}`}/><span className={`mt-1 hidden text-[11px] sm:block ${i === step ? "font-semibold text-blue-700" : "text-slate-400"}`}>{label}</span></li>)}</ol>

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        {step === 0 && <fieldset disabled={locked} className="space-y-3">
          <legend className="text-base font-semibold text-slate-900">O que o gestor vai anunciar?</legend>
          {products.length > 0 ? <ProductPicker products={products} value={productId} onChange={setProductId} emptyLabel="Nenhum produto específico"/>
            : <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-900"><b className="block text-sm">O gestor anuncia a sua empresa</b>
                Sem produtos no catálogo (serviço, consultoria ou o próprio sistema), o anúncio fala da empresa e do que ela entrega. Escreva abaixo o que quer alcançar{manager?.goal ? " ou siga com a sugestão do gestor" : ""}.</div>}
          <label className="block text-xs font-medium text-slate-600">O que você quer alcançar? {productId ? "(opcional)" : ""}<textarea className={input} rows={2} maxLength={500} placeholder={manager?.goal ?? "Ex.: vender mais pizzas no fim de semana"} value={goal} onChange={e => setGoal(e.target.value)}/></label>
        </fieldset>}

        {step === 1 && <fieldset disabled={Boolean(busy)} className="space-y-3">
          <legend className="text-base font-semibold text-slate-900">Qual formato de anúncio?</legend>
          <div className="grid gap-2 sm:grid-cols-3">{([["photo", ImageIcon, "Foto", "Uma imagem"], ["video", Film, "Vídeo", "Um vídeo MP4"], ["carousel", Images, "Carrossel", "De 2 a 10 imagens"]] as const).map(([id, Icon, label, hint]) =>
            <button key={id} type="button" onClick={() => { setFormat(id); setPicked([]); if (id === "video") setSource("gallery"); }} className={card(format === id)}><FormatIcon id={id} icon={Icon}/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
          {format !== "video" && <div role="group" aria-label="Origem do material" className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs">
            {([["gallery", "Minhas mídias e publicações"], ["ai", "Criar com IA"]] as const).map(([id, label]) =>
              <button key={id} type="button" aria-pressed={source === id} onClick={() => setSource(id)} className={`flex-1 rounded-md px-2 py-1.5 font-medium ${source === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"}`}>{label}</button>)}
          </div>}
          {source === "gallery" && <MediaGallery companyId={companyId} mode={galleryMode} picked={picked} onChange={setPicked}/>}
          {source === "ai" && <div className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/50 p-3">
            <label className="block text-xs font-medium text-slate-600">Descreva a imagem que o gestor deve criar<textarea className={input} rows={2} maxLength={800} placeholder="Ex.: pizza de calabresa saindo do forno, fundo escuro, luz quente" value={aiPrompt} onChange={e => { setAiPrompt(e.target.value); setAiQuote(null); }}/></label>
            {!aiQuote ? <button type="button" disabled={(aiPrompt + (product?.title ?? "")).trim().length < 8} onClick={quoteImage} className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 disabled:opacity-40"><Wand2 size={14}/>Ver quantos créditos custa</button>
              : <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-white px-2 py-1 ring-1 ring-violet-200">Reserva de <b>{aiQuote.reservation}</b> créditos · {aiQuote.model}</span>
                <button type="button" onClick={createImage} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white"><Sparkles size={14}/>Criar imagem</button></div>}
            <p className="text-[11px] text-slate-500">A imagem criada vai para a sua biblioteca e já fica escolhida. Cobramos o consumo real uma única vez.</p>
          </div>}
          <p className="text-[11px] text-slate-500">Quer ideias de conteúdo? Veja <a className="font-semibold text-blue-700 underline" href={admin ? "/admin/criativos" : "/dashboard/criativos"}>Tendências no Estúdio de criativos</a>.</p>
        </fieldset>}

        {step === 2 && setup && <fieldset disabled={locked} className="space-y-3">
          <legend className="text-base font-semibold text-slate-900">Verba e destino</legend>
          <MoneyInput label={`Quanto quer investir por dia (${proposalCurrency})`} value={budget} onChange={setBudget} hint="Quanto a Meta pode gastar a cada dia. A duração você escolhe na revisão final."/>
          <BudgetChips value={budget} onChange={setBudget}/>
          <p className="pt-1 text-sm font-semibold text-slate-900">Para onde levar as pessoas</p>
          <DestinationPicker setup={setup} value={dest} onChange={setDest} url={toolsUrl} pixelProblem={pixelProblem} onOpenPixel={onOpenPixel} recommended={recommendedDestination(manager?.goal)} product={product}/>
        </fieldset>}

        {step === 3 && <div className="space-y-3">
          {!jobId && <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-sm">
            <p className="font-semibold text-slate-900">Pronto para o gestor montar a campanha</p>
            <p className="text-xs text-slate-600">{product?.title ?? goal} · {format === "video" ? "vídeo" : format === "carousel" ? `carrossel de ${picked.length} imagens` : "foto"} · {brl(budget)} por dia · {setup ? destinationSummary(dest, setup, product) : ""}</p>
            <p className="text-xs text-slate-700">Custo estimado: <b>{estimate !== null ? `cerca de ${estimate} créditos` : "conforme a tabela do seu plano"}</b>. Reservamos antes e cobramos o consumo real uma única vez. Nada é publicado nem gasto na Meta nesta etapa.</p>
            <button type="button" disabled={Boolean(busy)} onClick={propose} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"><Sparkles size={15}/>Gestor, monte a campanha</button>
          </div>}
          {jobId && !report && <p role="status" className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900">{busy ? <Loader2 size={15} className="animate-spin"/> : null}{job?.error_message || busy || "Proposta em preparação. Atualize em instantes."}
            {!busy && <button type="button" className="ml-auto text-xs underline" onClick={() => load().catch(() => undefined)}>Atualizar</button>}</p>}
          {report?.campaign && job && <article className="space-y-3 rounded-xl border border-slate-200 p-3 text-sm">
            <div className="flex items-start justify-between gap-2"><div><p className="text-[11px] uppercase tracking-wide text-blue-600">Proposta do gestor</p><h3 className="font-semibold text-slate-900">{report.campaign.name}</h3></div>{report.score !== null && <span className="text-lg font-bold text-blue-600">{report.score}<small className="text-xs">/100</small></span>}</div>
            <p className="text-slate-700">{report.campaign.objective}</p>
            <div className="flex flex-wrap gap-1.5 text-[11px]"><span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">{report.campaign.budgetMode}</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{report.campaign.adSets.length} conjunto(s)</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{report.campaign.ads.length} anúncio(s)</span><span className="rounded-full bg-slate-100 px-2 py-0.5">{brl(report.campaign.dailyBudget ?? budget)} por dia</span></div>
            <p className="text-xs text-slate-600"><b>Público:</b> {report.campaign.audience}</p>
            <div className="grid gap-2 sm:grid-cols-2">{report.campaign.ads.map((ad, i) => <div key={i} className="rounded-lg bg-slate-50 p-2"><p className="text-xs font-semibold text-slate-900">{ad.headline || ad.name}</p><p className="mt-1 line-clamp-4 whitespace-pre-wrap text-xs text-slate-600">{ad.primaryText}</p><p className="mt-1 text-[11px] text-blue-700">{ad.cta}</p></div>)}</div>
            <p className="text-[11px] text-slate-500">Créditos usados: {job.charge_credits ?? "em conferência"}.</p>
            {job.proposal_approval ? <MetaCampaignLaunch key={job.id} companyId={companyId} proposalId={job.id} brief={job.brief} target={target}/> : <div className="space-y-2 rounded-lg border border-blue-200 p-2">
              <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" checked={approveCheck} onChange={e => setApproveCheck(e.target.checked)}/>Revisei o material, os textos, o público e a verba desta proposta.</label>
              <button type="button" disabled={!approveCheck || Boolean(busy)} onClick={approve} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"><Check size={14}/>Aprovar proposta</button>
              <p className="text-[11px] text-slate-500">Depois de aprovar, você confere a campanha final e o gestor cria tudo pausado. Ativar e gastar exige outra confirmação sua.</p>
            </div>}
          </article>}
          {report && !report.campaign && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">O gestor não conseguiu montar a campanha com este material. Tente outro material.</p>}
        </div>}

        {busy && step < 3 && <p role="status" className="flex items-center gap-2 text-xs text-blue-800"><Loader2 size={14} className="animate-spin"/>{busy}</p>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={step === 0 || locked} onClick={() => setStep(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"><ArrowLeft size={15}/>Voltar</button>
          {step < 3 && <button type="button" disabled={!canGo(step) || Boolean(busy)} onClick={() => setStep(step + 1)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Continuar<ArrowRight size={15}/></button>}
        </div>
        <p className="flex items-start gap-2 text-[11px] text-emerald-700"><ShieldCheck size={14} className="shrink-0"/>O gestor cria tudo pausado. Ativar e mudar verba sempre dependem do seu clique.</p>
      </div>
      <aside className="lg:sticky lg:top-4 lg:self-start">
        {(() => { const phone = <AdPhonePreview brand={setup?.pageName} brandImage={setup?.pagePicture} text={firstAd?.primaryText ?? "O gestor escreve os textos na proposta."} media={picked} headline={firstAd?.headline} destination={destinationType} productImage={product?.image} productTitle={product?.title} link={link}/>;
          // Real Meta preview once the manager wrote the texts; before that, the drawing with the chosen material.
          return firstAd ? <PlacementPreview companyId={companyId} placements={initialPlacements} content={{ media: picked, message: firstAd.primaryText, headline: firstAd.headline, destination: destinationType, link }} fallback={phone}/> : phone; })()}
      </aside>
    </div>
  </div>;
}
