"use client";
import { PlacementPicker, PlacementPreview } from "./meta-placements";
import { useEffect, useState } from "react";
import { Film, Image as ImageIcon, Megaphone } from "lucide-react";
import type { ExtendedOperation } from "@/lib/meta/expanded-contract";
import { ctaAllowed } from "@/lib/meta/ad-options";
import { FormatIcon } from "./meta-ad-parts";
import {
  AdPhonePreview, AdTextFields, BudgetChips, BudgetTotal, CityMultiPicker, DestinationPicker, MediaGallery, MoneyInput, ProductPicker,
  adDestination, adInput, destinationLink, destinationReady, leadFormFields, destinationTarget, initialDestination,
  type AdProduct, type AdSetup, type AdTexts, type City, type DestinationState, type GalleryMedia, whatsappLink } from "./meta-ad-parts";
import { SpecialCategory } from "./meta-assisted-campaign";
import type { CampaignTemplate } from "@/lib/meta/campaign-templates";
import { objectiveChoices } from "@/lib/meta/ad-structure";
import {
  AudienceFields, PublishChoice, ScheduleFields, StructureFields, adsetFields, approvedSpend, campaignFields, fitStructure, initialAudience, initialSchedule, initialStructure, scheduleTimes, spendText,
  type AudienceState, type PublishMode, type ScheduleState, type Structure,
} from "./meta-ad-advanced";

type Receipt = { id?: string; image_hash?: string; video_id?: string; receipt?: string };
const card = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;
const section = "space-y-3 rounded-xl border border-slate-200 p-4";
const heading = "text-sm font-semibold text-slate-900";

/** Manual creation: every choice on one page, the creative is mandatory and the phone preview follows each change. */
export function MetaAdBuilder({ companyId, currency, pixelProblem, onOpenPixel, preset }: { companyId?: string; currency?: string | null; pixelProblem?: string | null; onOpenPixel?: () => void; preset?: CampaignTemplate | null }) {
  const url = "/api/dashboard/meta-tools?" + new URLSearchParams(companyId ? { companyId } : {});
  const [setup, setSetup] = useState<AdSetup>();
  const [products, setProducts] = useState<AdProduct[]>([]);
  const [dest, setDest] = useState<DestinationState>({ kind: "", sender: "", site: "", questions: ["FULL_NAME", "PHONE"], privacy: "" });
  const [name, setName] = useState(preset?.name ?? ""), [productId, setProductId] = useState(""), [category, setCategory] = useState<string>(preset?.category ?? "NONE");
  const [where, setWhere] = useState<"country" | "cities">("country"), [cities, setCities] = useState<City[]>([]);
  const [budget, setBudget] = useState(preset?.budget ?? 20);
  const presetDestination = preset ? (preset.destination === "STORE" ? "WEBSITE" : preset.destination) : "WEBSITE";
  const [structure, setStructure] = useState<Structure>(() => preset ? { ...initialStructure(presetDestination), objective: objectiveChoices[presetDestination].some(c => c.objective === preset.objective) ? preset.objective : objectiveChoices[presetDestination][0].objective, goalIndex: preset.goalIndex ?? 0, budgetMode: preset.budgetMode ?? "ADSET" } : initialStructure("WEBSITE"));
  const [audience, setAudience] = useState<AudienceState>({ ...initialAudience, ...(preset?.ageMin ? { ageMin: preset.ageMin } : {}), ...(preset?.ageMax ? { ageMax: preset.ageMax } : {}) });
  const [schedule, setSchedule] = useState<ScheduleState>({ ...initialSchedule, ...(preset ? { days: preset.days } : {}) });
  const [mode, setMode] = useState<PublishMode>("draft");
  const [format, setFormat] = useState<"image" | "video">("image"), [media, setMedia] = useState<GalleryMedia[]>([]);
  const [texts, setTexts] = useState<AdTexts>({ message: preset?.message ?? "", headline: preset?.headline ?? "", description: preset?.description ?? "", cta: preset?.cta ?? "" });
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [uncertain, setUncertain] = useState(false), [progress, setProgress] = useState("");
  const [done, setDone] = useState<Record<string, Receipt>>({});
  const started = Object.keys(done).length > 0;

  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=setup", { cache: "no-store", signal: abort.signal }).then(async r => {
      const data = await r.json(); if (!r.ok) throw Error(data.error || "Confira a conexão Meta.");
      const start = initialDestination(data, preset?.destination);
      setSetup(data); setDest(preset ? { ...start, questions: preset.questions ?? start.questions, custom: preset.custom, higherIntent: preset.higherIntent,
        after: preset.afterAction ?? "team", afterUrl: preset.afterAction === "whatsapp" ? whatsappLink(data) : data.store?.url ?? "" } : start);
    }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Confira a conexão Meta."); });
    const companyQuery = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
    fetch(`/api/dashboard/meta-creative${companyQuery}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.products)) setProducts(d.products); }).catch(() => {});
    return () => abort.abort();
  }, [url, companyId, preset]);

  const product = products.find(p => p.id === productId);
  const destination = adDestination(dest.kind);
  const shape = fitStructure(destination, structure), days = schedule.days, special = category !== "NONE";
  const ready = Boolean(setup) && name.trim().length > 0 && destinationReady(dest, setup!, pixelProblem) && (where === "country" || cities.length > 0) &&
    budget >= 1 && (shape.bid === "LOWEST_COST_WITHOUT_CAP" || shape.bidAmount > 0) && (schedule.startMode === "now" || Boolean(schedule.startAt)) &&
    media.length === 1 && texts.message.trim().length >= 10;

  async function submit(chosen: PublishMode = mode) {
    if (!setup || busy || uncertain || done.published || !ready) return;
    setMode(chosen);
    const current = { ...done };
    async function step(key: string, label: string, action: ExtendedOperation, body: Record<string, unknown>) {
      if (current[key]) return current[key];
      setProgress(label);
      let response: Response, result;
      try {
        response = await fetch(url + "&action=" + action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, account: setup?.account, page: setup?.page }) });
        result = await response.json();
      } catch {
        setUncertain(true);
        throw Error("Sem confirmação da Meta. Confira os objetos na conta de anúncios antes de continuar.");
      }
      if (!response.ok) { if (result.uncertain) setUncertain(true); throw Error(result.error || "Não foi possível concluir."); }
      current[key] = result; setDone({ ...current });
      return result as Receipt;
    }
    setBusy(true); setError("");
    try {
      const title = name.trim().slice(0, 150);
      let target = destinationTarget(dest, setup, product);
      if (destination === "LEAD_FORM") {
        const form = await step("form", "Criando o formulário de cadastro", "create_lead_form", { name: `Cadastro · ${title}`.slice(0, 150), privacy_url: dest.privacy.trim(), ...leadFormFields(dest) });
        target = { lead_gen_form_id: String(form.id), lead_form_receipt: String(form.receipt) };
      }
      const video = media[0].contentType.startsWith("video/");
      const file = await step("media", video ? "Enviando o vídeo" : "Enviando a imagem", "upload_ad_media", { media_id: media[0].id });
      const campaign = await step("campaign", "Criando a campanha", "create_campaign", { name: title, country: "BR", category, destination, ...campaignFields(shape, budget) });
      const set = await step("set", "Preparando o público", "create_adset", { name: title, country: "BR", city_keys: where === "cities" ? cities.map(c => c.key) : undefined, destination,
        ...(destination === "WHATSAPP" ? target : {}), campaign_id: campaign.id, ...adsetFields(destination, shape, budget, schedule, audience, special) });
      await step("creative", "Montando o criativo", "create_creative", { name: title, message: texts.message.trim(), headline: texts.headline.trim(), description: texts.description.trim(), call_to_action: ctaAllowed(destination, texts.cta) ? texts.cta : undefined, destination, ...target,
        ...(video ? { video_id: file.video_id, video_receipt: file.receipt } : { image_hash: file.image_hash, image_receipt: file.receipt }) });
      await step("ad", "Conferindo o anúncio", "create_ad", { name: title, adset_id: set.id, creative_id: current.creative.id });
      if (chosen !== "draft") await step("published", chosen === "schedule" ? "Agendando" : "Publicando", "publish_campaign", { campaign_id: campaign.id, confirmed: true, ...approvedSpend(shape, budget) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar o anúncio.");
    } finally { setBusy(false); setProgress(""); }
  }

  // Creation works only on ad accounts billed in reais; say so before the form is filled in.
  if (currency && currency !== "BRL") return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-amber-900"><p className="rounded-lg bg-amber-50 p-3">Esta conta de anúncios cobra em {currency}. A criação pelo painel funciona com contas em reais (BRL). Escolha uma conta em reais no seletor de conta ou crie uma na Meta.</p></section>;
  const locked = busy || started;
  return <section className="rounded-2xl border border-slate-200 bg-white text-slate-900">
    <h2 className="flex items-center gap-2 p-5 font-semibold"><Megaphone className="text-blue-600" size={18}/>Criar campanha manual</h2>
    <div className="border-t border-slate-100 p-5">
      {!setup && !error && <p role="status" className="text-sm">Verificando conta…</p>}
      {setup && <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          {preset && <p className="rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">Modelo &quot;{preset.name}&quot; aplicado. {preset.why} Revise tudo antes de publicar.{preset.audienceHint ? ` ${preset.audienceHint}` : ""}</p>}
          <p className="text-sm text-slate-600">Você escolhe tudo, como no Gerenciador da Meta. No fim: publicar agora, agendar ou salvar como rascunho (pausada, sem gastar).</p>
          <fieldset disabled={locked} className="space-y-4">
            <div className={section}><p className={heading}>1. Campanha</p>
              <label className="block text-xs font-medium text-slate-600">Nome da campanha<input className={adInput} maxLength={150} placeholder="Ex.: Matrículas de janeiro" value={name} onChange={e => setName(e.target.value)}/></label>
              {products.length > 0 && <ProductPicker products={products} value={productId} onChange={setProductId} emptyLabel="Nenhum produto específico"/>}
              <SpecialCategory value={category} onChange={setCategory}/>
            </div>
            <div className={section}><p className={heading}>2. Para onde levar as pessoas</p>
              <DestinationPicker setup={setup} value={dest} onChange={setDest} url={url} pixelProblem={pixelProblem} onOpenPixel={onOpenPixel} product={product}/>
            </div>
            <div className={section}><p className={heading}>3. Onde mostrar</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setWhere("country")} className={card(where === "country")}><span><b className="block text-sm">Brasil inteiro</b><span className="text-xs text-slate-500">Todo o país.</span></span></button>
                <button type="button" onClick={() => setWhere("cities")} className={card(where === "cities")}><span><b className="block text-sm">Cidades escolhidas</b><span className="text-xs text-slate-500">Até 25 cidades, 25 km ao redor de cada.</span></span></button>
              </div>
              {where === "cities" && <CityMultiPicker url={url} value={cities} onChange={setCities}/>}
            </div>
            <div className={section}><p className={heading}>4. Objetivo, verba e duração</p>
              <StructureFields destination={destination} value={shape} onChange={setStructure} pixelReady={!pixelProblem}/>
              <MoneyInput label={shape.budgetType === "daily" ? "Valor por dia" : "Valor total do período"} value={budget} onChange={setBudget} hint={shape.budgetType === "daily" ? "No máximo R$ 100.000,00 por dia." : undefined}/>
              {shape.budgetType === "daily" && <BudgetChips value={budget} onChange={setBudget}/>}
              <ScheduleFields value={schedule} onChange={setSchedule}/>
              {shape.budgetType === "daily" ? <BudgetTotal daily={budget} days={days}/> : <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">Verba: <b>{spendText(budget, "total", days)}</b>.</p>}
            </div>
            <div className={section}><p className={heading}>Público</p>
              <AudienceFields url={url} value={audience} onChange={setAudience} special={special}/>
            </div>
            <div className={section}><p className={heading}>Posicionamentos</p>
              <PlacementPicker value={audience.placements} onChange={placements => setAudience({ ...audience, placements })}/>
            </div>
            <div className={section}><p className={heading}>5. Criativo (obrigatório)</p>
              <div className="grid grid-cols-2 gap-2">{([["image", ImageIcon, "Foto", "Uma imagem"], ["video", Film, "Vídeo", "Um vídeo MP4; a capa sai do próprio vídeo"]] as const).map(([id, Icon, label, hint]) =>
                <button key={id} type="button" onClick={() => { setFormat(id); setMedia([]); }} className={card(format === id)}><FormatIcon id={id} icon={Icon}/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
              <MediaGallery companyId={companyId} mode={format} picked={media} onChange={setMedia}/>
            </div>
            <div className={section}><p className={heading}>6. Textos e botão</p>
              <AdTextFields value={texts} onChange={setTexts} destination={destination}/>
            </div>
          </fieldset>
          {started && <p className="text-xs text-slate-600">Etapas concluídas ficam guardadas nesta tela. {done.campaign && "Campanha " + done.campaign.id}{done.set && " · Conjunto " + done.set.id}</p>}
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {done.published || (done.ad && mode === "draft") ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              {done.published ? String((done.published as { message?: string }).message ?? "Publicada.") : `Rascunho salvo: anúncio ${done.ad.id} pausado, sem gastar. Publique quando quiser na aba Campanhas.`}</p>
            : busy ? <p role="status" className="text-sm text-blue-800">{progress}…</p>
            : started ? <button type="button" onClick={() => submit()} disabled={!ready || uncertain} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Retomar</button>
            : <PublishChoice ready={ready && !uncertain} busy={busy} spend={spendText(budget, shape.budgetType, days)} startIso={scheduleTimes(schedule).start} onChoose={m => submit(m)}
              hint={ready ? undefined : "Preencha nome, destino, onde mostrar, verba, criativo e texto (mínimo 10 letras)."}/>}
          {!busy && (started || uncertain) && <button type="button" className="text-sm text-blue-700" onClick={() => { setDone({}); setUncertain(false); setError(""); setMedia([]); setName(""); }}>Começar outra (o que já foi criado continua na Meta)</button>}
        </div>
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <PlacementPreview companyId={companyId} placements={audience.placements} content={{ media, message: texts.message, headline: texts.headline, description: texts.description, cta: texts.cta, destination, link: destinationLink(dest, setup, product) }}
            fallback={<AdPhonePreview brand={setup.pageName} brandImage={setup.pagePicture} text={texts.message} media={media} headline={texts.headline} description={texts.description} destination={destination} cta={texts.cta} productImage={product?.image} productTitle={product?.title} link={destinationLink(dest, setup, product)}/>}/>
        </aside>
      </div>}
      {error && !setup && <p className="text-sm text-rose-700" role="alert">{error}</p>}
    </div>
  </section>;
}
