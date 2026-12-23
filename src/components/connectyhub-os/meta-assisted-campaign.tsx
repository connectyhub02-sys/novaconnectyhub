"use client";
import { PlacementPicker, PlacementPreview, initialPlacements, placementSummary, type PlacementState } from "./meta-placements";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Film, Globe2, Image as ImageIcon, MapPin, ShieldCheck, Sparkles } from "lucide-react";
import type { ExtendedOperation } from "@/lib/meta/expanded-contract";
import { brl, ctaAllowed, type AdDestination } from "@/lib/meta/ad-options";
import { FormatIcon } from "./meta-ad-parts";
import { GeoPicker } from "./meta-geo-picker";
import { describeGeo, geoProblem, type GeoItem } from "@/lib/meta/geo-targets";
import {
  AdPhonePreview, AdTextFields, BudgetChips, BudgetTotal, DestinationPicker, MediaGallery, MoneyInput, ProductPicker,
  adDestination, adInput, destinationLink, destinationReady, leadFormFields, destinationSummary, destinationTarget, initialDestination,
  type AdProduct, type AdSetup, type AdTexts, type DestinationKind, type DestinationState, type GalleryMedia,
} from "./meta-ad-parts";
import { PublishChoice, ScheduleFields, adsetFields, approvedSpend, initialAudience, initialSchedule, initialStructure, scheduleTimes, spendText, type PublishMode, type ScheduleState } from "./meta-ad-advanced";

type Receipt = { id?: string; image_hash?: string; video_id?: string; receipt?: string };
export type AssistedManager = { activity: string | null; activityLabel: string | null; focus: string | null; goal: string | null } | null;

const steps = ["Objetivo", "O que anunciar", "Onde", "Investimento", "Anúncio", "Revisão"] as const;
const housing = new Set(["imobiliaria", "corretor_imoveis"]);
// Daily budget starting points per kind of business; the owner always decides.
const budgetHint: Record<string, number> = { ecommerce: 50, moda_varejo: 40, imobiliaria: 50, corretor_imoveis: 30, revenda_veiculos: 50, empresa_software: 50, agencia_marketing: 40, educacao_cursos: 40, pizzaria_delivery: 30, restaurante_lanchonete: 25 };
const option = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;

/** Destination the niche knowledge recommends for this kind of business, read from its "Objetivo e destino" line. */
export function recommendedDestination(goal: string | null | undefined): AdDestination | null {
  const text = (goal ?? "").toLowerCase();
  const at = (pattern: RegExp) => { const m = text.search(pattern); return m < 0 ? Infinity : m; };
  const options: [AdDestination, number][] = [["LEAD_FORM", at(/formul|cadastro|lead/)], ["WHATSAPP", at(/whatsapp|mensage|conversa/)], ["WEBSITE", at(/site|loja|landing|p[aá]gina de venda|checkout/)]];
  const best = options.sort((x, y) => x[1] - y[1])[0];
  return Number.isFinite(best[1]) ? best[0] : null;
}
/** Special ad categories, explained: Meta requires the answer; only these subjects have their own rules. */
export function SpecialCategory({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <label className="block text-xs font-medium text-slate-600">Categoria especial da Meta
    <select className={adInput} value={value} onChange={e => onChange(e.target.value)}>
      <option value="NONE">Nenhuma</option><option value="HOUSING">Imóveis (venda ou aluguel)</option><option value="EMPLOYMENT">Vagas de emprego</option><option value="CREDIT">Crédito, empréstimo ou financiamento</option></select>
    <span className="mt-1 block font-normal text-slate-400"><b className="text-slate-700">Mantenha &quot;Nenhuma&quot; para a maioria dos negócios.</b> Só mude se o anúncio for de imóveis, vaga de emprego ou crédito. Nesses casos a Meta não deixa escolher idade, gênero nem raio menor que 25 km.</span></label>;
}

/** Assisted campaign: one simple question per screen, a suggested ad, a live phone preview and a campaign created PAUSED. */
export function MetaAssistedCampaign({ companyId, manager, currency, pixelProblem, initialDestination: startAt, onOpenPixel }: { companyId?: string; manager: AssistedManager; currency?: string | null; pixelProblem?: string | null; initialDestination?: DestinationKind; onOpenPixel?: () => void }) {
  const suffix = companyId ? `companyId=${encodeURIComponent(companyId)}` : "";
  const url = "/api/dashboard/meta-tools?" + suffix;
  const [setup, setSetup] = useState<AdSetup>();
  const [products, setProducts] = useState<AdProduct[]>([]);
  const [step, setStep] = useState(0);
  const [placements, setPlacements] = useState<PlacementState>(initialPlacements);
  const [loadError, setLoadError] = useState("");
  const activity = manager?.activity ?? "";
  const [dest, setDest] = useState<DestinationState>({ kind: "", sender: "", site: "", questions: ["FULL_NAME", "PHONE"], privacy: "" });
  const [a, setA] = useState({
    productId: "", subject: "", offer: "", where: "places" as "places" | "country", geo: [] as GeoItem[],
    budget: budgetHint[activity] ?? 20, days: 7, category: housing.has(activity) ? "HOUSING" : "NONE",
  });
  const [format, setFormat] = useState<"image" | "video">("image"), [media, setMedia] = useState<GalleryMedia[]>([]);
  const [texts, setTexts] = useState<AdTexts>({ message: "", headline: "", description: "", cta: "" }), [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(""), [error, setError] = useState(""), [uncertain, setUncertain] = useState(false);
  const [done, setDone] = useState<Record<string, Receipt & { message?: string }>>({});
  const [schedule, setSchedule] = useState<ScheduleState>(initialSchedule), [mode, setMode] = useState<PublishMode>("draft");

  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=setup", { cache: "no-store", signal: abort.signal }).then(async r => {
      const data = await r.json(); if (!r.ok) throw Error(data.error || "Confira a conexão Meta.");
      setSetup(data); setDest(initialDestination(data, startAt));
    }).catch(e => { if (!abort.signal.aborted) setLoadError(e instanceof Error ? e.message : "Confira a conexão Meta."); });
    fetch(`/api/dashboard/meta-creative${suffix ? "?" + suffix : ""}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.products)) setProducts(d.products); }).catch(() => {});
    return () => abort.abort();
  }, [url, suffix, startAt]);

  const product = products.find(p => p.id === a.productId);
  const subject = (product?.title || a.subject).trim();
  const destination = adDestination(dest.kind);
  const suggestion = useMemo<AdTexts>(() => {
    const cta = destination === "WHATSAPP" ? "👉 Toque em \"Enviar mensagem\" e fale com a gente pelo WhatsApp." : destination === "LEAD_FORM" ? "👉 Toque em \"Cadastre-se\" e deixe seu contato. A gente retorna rapidinho." : "👉 Toque no botão e confira.";
    const where = a.where === "places" && a.geo.length === 1 && a.geo[0].kind === "city" ? ` em ${a.geo[0].name}` : "";
    return {
      message: [subject ? `${subject}${where}` : "", a.offer.trim(), cta].filter(Boolean).join("\n\n"),
      headline: subject.slice(0, 40), description: product?.price ? `R$ ${product.price}` : "",
      cta: destination === "WHATSAPP" ? "WHATSAPP_MESSAGE" : destination === "LEAD_FORM" ? "SIGN_UP" : dest.kind === "STORE" && product ? "SHOP_NOW" : "LEARN_MORE",
    };
  }, [subject, a.offer, destination, dest.kind, a.where, a.geo, product]);
  const ad = touched ? texts : suggestion;
  const name = `${subject || "Campanha"} · ${new Date().toLocaleDateString("pt-BR")}`.slice(0, 150);
  const finished = Boolean(done.published) || (Boolean(done.ad) && mode === "draft");
  const structure = initialStructure(destination);
  const link = setup ? destinationLink(dest, setup, product) : "";

  // The special category is chosen after the places and may forbid some of them.
  const placeProblem = a.where === "places" && a.geo.length ? geoProblem(a.geo, a.category !== "NONE") : "";
  function canGo(i: number) {
    if (!setup) return false;
    if (i === 0) return destinationReady(dest, setup, pixelProblem);
    if (i === 1) return Boolean(subject);
    if (i === 2) return a.where === "country" || !geoProblem(a.geo, a.category !== "NONE");
    if (i === 3) return a.budget >= 1 && (schedule.startMode === "now" || Boolean(schedule.startAt));
    if (i === 4) return media.length === 1 && ad.message.trim().length >= 10 && !placeProblem;
    return true;
  }

  async function create(chosen: PublishMode = mode) {
    if (!setup || busy || uncertain || finished || !media[0]) return;
    setMode(chosen);
    const current = { ...done };
    async function run(key: string, label: string, action: ExtendedOperation, body: Record<string, unknown>) {
      if (current[key]) return current[key];
      setProgress(label);
      let response: Response, result;
      try {
        response = await fetch(url + "&action=" + action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, account: setup?.account, page: setup?.page }) });
        result = await response.json();
      } catch {
        setUncertain(true);
        throw Error("Sem confirmação da Meta. Confira a conta de anúncios antes de tentar de novo.");
      }
      if (!response.ok) { if (result.uncertain) setUncertain(true); throw Error(result.error || "Não foi possível concluir."); }
      current[key] = result; setDone({ ...current });
      return result as Receipt;
    }
    setBusy(true); setError("");
    try {
      let target = destinationTarget(dest, setup, product);
      if (destination === "LEAD_FORM") {
        const form = await run("form", "Criando o formulário de cadastro", "create_lead_form", { name: `Cadastro · ${name}`.slice(0, 150), privacy_url: dest.privacy.trim(), ...leadFormFields(dest) });
        target = { lead_gen_form_id: String(form.id), lead_form_receipt: String(form.receipt) };
      }
      const video = media[0].contentType.startsWith("video/");
      const file = await run("media", video ? "Enviando o vídeo para a Meta" : "Enviando a imagem para a Meta", "upload_ad_media", { media_id: media[0].id });
      const campaign = await run("campaign", "Criando a campanha", "create_campaign", { name, country: "BR", category: a.category, destination });
      const set = await run("set", "Preparando o público", "create_adset", { name, country: "BR", destination,
        ...(destination === "WHATSAPP" ? target : {}), campaign_id: campaign.id, ...adsetFields(destination, structure, Math.round(a.budget * 100) / 100, schedule, { ...initialAudience, placements, where: a.where, geo: a.geo }, a.category !== "NONE") });
      await run("creative", "Montando o anúncio", "create_creative", { name, message: ad.message.trim(), headline: ad.headline.trim(), description: ad.description.trim(), call_to_action: ctaAllowed(destination, ad.cta) ? ad.cta : undefined, destination, ...target,
        ...(video ? { video_id: file.video_id, video_receipt: file.receipt } : { image_hash: file.image_hash, image_receipt: file.receipt }) });
      await run("ad", "Conferindo o anúncio", "create_ad", { name, adset_id: set.id, creative_id: current.creative.id });
      if (chosen !== "draft") await run("published", chosen === "schedule" ? "Agendando" : "Publicando", "publish_campaign", { campaign_id: campaign.id, confirmed: true, ...approvedSpend(structure, Math.round(a.budget * 100) / 100) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar o anúncio.");
    } finally { setBusy(false); setProgress(""); }
  }

  if (loadError) return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{loadError}</p>;
  if (!setup) return <p role="status" className="p-3 text-sm text-slate-500">Verificando a conta de anúncios…</p>;
  // Campaign creation accepts only ad accounts billed in reais; say so before the owner answers anything.
  if (currency && currency !== "BRL") return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Esta conta de anúncios cobra em {currency}. A criação pelo painel funciona com contas em reais (BRL). Escolha uma conta em reais no seletor de conta ou crie uma na Meta.</p>;
  const locked = busy || Object.keys(done).length > 0;
  const tip = step === 0 ? manager?.goal ?? "escolha onde quer receber os clientes." : step === 1 ? "anuncie o produto ou serviço que mais vende, com uma oferta clara." : step === 2 ? "anuncie só onde você atende ou entrega; ajuste o raio no mapa." : step === 3 ? "comece com verba menor por 7 dias, veja o custo por resultado e depois aumente aos poucos." : "vídeo vertical ou foto real do produto funcionam melhor que imagem de banco.";

  return <div className="space-y-4">
    <ol aria-label="Etapas" className="flex gap-1">
      {steps.map((label, i) => <li key={label} className="flex-1">
        <span className={`block h-1.5 rounded-full ${i <= step ? "bg-blue-600" : "bg-slate-200"}`}/>
        <span className={`mt-1 hidden text-[11px] sm:block ${i === step ? "font-semibold text-blue-700" : "text-slate-400"}`}>{label}</span>
      </li>)}
    </ol>
    {manager?.activityLabel && step < 5 && <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900"><Sparkles size={14} className="mt-0.5 shrink-0"/><span>Dica para o seu ramo ({manager.focus ?? manager.activityLabel}): {tip}</span></p>}

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        <fieldset disabled={locked} className="space-y-3">
          {step === 0 && <>
            <legend className="text-base font-semibold text-slate-900">O que você quer que as pessoas façam?</legend>
            <DestinationPicker setup={setup} value={dest} onChange={setDest} url={url} pixelProblem={pixelProblem} onOpenPixel={onOpenPixel} recommended={recommendedDestination(manager?.goal)} product={product}/>
          </>}

          {step === 1 && <>
            <legend className="text-base font-semibold text-slate-900">O que você quer anunciar?</legend>
            {products.length > 0 && <ProductPicker products={products} value={a.productId} onChange={productId => setA({ ...a, productId })}/>}
            {!a.productId && <label className="block text-xs font-medium text-slate-600">Produto ou serviço<input className={adInput} maxLength={90} placeholder="Ex.: Apartamento 2 quartos no Centro" value={a.subject} onChange={e => setA({ ...a, subject: e.target.value })}/></label>}
            <label className="block text-xs font-medium text-slate-600">Qual a oferta ou o diferencial? (opcional)<textarea className={adInput} rows={2} maxLength={400} placeholder="Ex.: Entrada facilitada e visita no mesmo dia." value={a.offer} onChange={e => setA({ ...a, offer: e.target.value })}/></label>
            {dest.kind === "STORE" && product?.url && <p className="text-xs text-slate-500">O anúncio vai levar direto à página deste produto na sua loja.</p>}
          </>}

          {step === 2 && <>
            <legend className="text-base font-semibold text-slate-900">Onde estão os seus clientes?</legend>
            <button type="button" onClick={() => setA({ ...a, where: "places" })} className={option(a.where === "places")}><MapPin className="mt-0.5 text-rose-500" size={20}/><span><b className="block text-sm">Nos lugares que eu escolher</b><span className="text-xs text-slate-500">Marque no mapa: cidades, bairros, CEPs ou o seu endereço com o raio que quiser.</span></span></button>
            {a.where === "places" && <GeoPicker url={url} value={a.geo} special={a.category !== "NONE"} startAtCompany onChange={geo => setA(v => ({ ...v, geo }))}/>}
            <button type="button" onClick={() => setA({ ...a, where: "country" })} className={option(a.where === "country")}><Globe2 className="mt-0.5 text-blue-600" size={20}/><span><b className="block text-sm">No Brasil inteiro</b><span className="text-xs text-slate-500">Para quem vende online ou atende todo o país.</span></span></button>
            <p className="pt-2 text-sm font-semibold text-slate-900">Onde o anúncio aparece</p>
            <PlacementPicker value={placements} onChange={setPlacements}/>
          </>}

          {step === 3 && <>
            <legend className="text-base font-semibold text-slate-900">Quanto você quer investir?</legend>
            <MoneyInput label="Valor por dia" value={a.budget} onChange={budget => setA({ ...a, budget })} hint="Quanto a Meta pode gastar a cada dia, no máximo R$ 100.000,00."/>
            <BudgetChips value={a.budget} onChange={budget => setA({ ...a, budget })}/>
            <ScheduleFields value={schedule} onChange={v => { setSchedule(v); setA({ ...a, days: v.days }); }}/>
            <BudgetTotal daily={a.budget} days={a.days}/>
          </>}

          {step === 4 && <>
            <legend className="text-base font-semibold text-slate-900">Monte o seu anúncio</legend>
            <div className="grid grid-cols-2 gap-2">{([["image", ImageIcon, "Foto", "Uma imagem"], ["video", Film, "Vídeo", "Um vídeo MP4"]] as const).map(([id, Icon, label, hint]) =>
              <button key={id} type="button" onClick={() => { setFormat(id); setMedia([]); }} className={option(format === id)}><FormatIcon id={id} icon={Icon}/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
            <MediaGallery companyId={companyId} mode={format} picked={media} onChange={setMedia}/>
            <AdTextFields value={ad} onChange={v => { setTexts(v); setTouched(true); }} destination={destination} suggested={!touched}/>
            <SpecialCategory value={a.category} onChange={category => setA({ ...a, category })}/>
            {placeProblem && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{placeProblem} Volte à etapa Onde para ajustar.</p>}
          </>}

          {step === 5 && <>
            <legend className="text-base font-semibold text-slate-900">Confira antes de criar</legend>
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {[["Objetivo", destinationSummary(dest, setup, product)], ["Anúncio de", subject],
                ["Onde", a.where === "places" ? describeGeo(a.geo, a.category !== "NONE", 8) : "Brasil inteiro"],
                ["Posicionamentos", placements.automatic ? "Advantage+ (a Meta escolhe)" : placementSummary(placements)],
                ["Investimento", `${brl(a.budget)} por dia, ${a.days} dia(s), até ${brl(a.budget * a.days)}`],
                ["Início", schedule.startMode === "later" && schedule.startAt ? "Agendado" : "Assim que publicar"],
                ["Material", media.map(m => m.fileName).join(", ")], ["Título", ad.headline || "—"], ["Texto", ad.message]].map(([k, v]) =>
                <div key={k} className="grid grid-cols-[110px_1fr] gap-2 px-3 py-2"><dt className="text-slate-500">{k}</dt><dd className="whitespace-pre-wrap break-words text-slate-900">{v}</dd></div>)}
            </dl>
            <p className="flex items-start gap-2 text-xs text-emerald-700"><ShieldCheck size={15} className="shrink-0"/>Escolha abaixo: publicar agora, agendar ou salvar como rascunho (pausada, sem gastar). Criar não usa créditos de IA.</p>
          </>}
        </fieldset>

        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {finished ? <div role="status" className="space-y-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          <p className="font-semibold">{done.published ? done.published.message ?? "Campanha publicada." : "Rascunho salvo: campanha pausada, sem gastar."}</p>
          <p className="text-xs">Campanha {done.campaign?.id} · Anúncio {done.ad?.id}{done.form ? ` · Formulário ${done.form.id}` : ""}. Ela já aparece na aba Campanhas{done.published ? "" : ", onde você publica quando quiser"}.</p>
        </div> : step < 5 || busy || Object.keys(done).length ? <div className="flex items-center justify-between gap-2">
          <button type="button" disabled={step === 0 || locked} onClick={() => setStep(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"><ArrowLeft size={15}/>Voltar</button>
          {step < 5 ? <button type="button" disabled={!canGo(step)} onClick={() => setStep(step + 1)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Continuar<ArrowRight size={15}/></button>
            : <button type="button" disabled={busy || uncertain} onClick={() => create()} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{busy ? progress : "Retomar"}</button>}
        </div> : <div className="space-y-2">
          <button type="button" onClick={() => setStep(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"><ArrowLeft size={15}/>Voltar</button>
          <PublishChoice ready={!uncertain} busy={busy} spend={spendText(a.budget, "daily", a.days)} startIso={scheduleTimes(schedule).start} onChoose={m => create(m)}/>
        </div>}
      </div>
      <aside className="lg:sticky lg:top-4 lg:self-start">
        <PlacementPreview companyId={companyId} placements={placements} content={{ media, message: ad.message, headline: ad.headline, description: ad.description, cta: ad.cta, destination, link }}
          fallback={<AdPhonePreview brand={setup.pageName} brandImage={setup.pagePicture} text={ad.message} media={media} headline={ad.headline} description={ad.description} destination={destination} cta={ad.cta} productImage={product?.image} productTitle={subject} link={link}/>}/>
      </aside>
    </div>
  </div>;
}
