"use client";
import { PlacementPicker, PlacementPreview } from "./meta-placements";
import { useEffect, useState } from "react";
import { ChevronRight, Film, GalleryHorizontal, Image as ImageIcon, Layers, LayoutGrid, Megaphone, Newspaper, Plus, Sparkles, X } from "lucide-react";
import { PostPicker, type PickedPost } from "./meta-post-picker";
import { enhancementChoices, enhancementKeys, type Enhancement } from "@/lib/meta/creative-enhancements";
import type { ExtendedOperation } from "@/lib/meta/expanded-contract";
import { BASE_URL_TAGS, ctaAllowed, ctaOptions, parseExtraUrlTags } from "@/lib/meta/ad-options";
import { GeoPicker } from "./meta-geo-picker";
import { geoProblem, pinRadius, type GeoItem } from "@/lib/meta/geo-targets";
import { DaypartEditor } from "./meta-daypart-editor";
import { FormatIcon } from "./meta-ad-parts";
import {
  AdPhonePreview, AdTextFields, BudgetChips, BudgetTotal, DestinationPicker, MediaGallery, MoneyInput, ProductPicker,
  adDestination, adInput, destinationLink, destinationReady, leadFormFields, destinationTarget, initialDestination,
  type AdProduct, type AdSetup, type AdTexts, type DestinationState, type GalleryMedia, whatsappLink } from "./meta-ad-parts";
import { SpecialCategory } from "./meta-assisted-campaign";
import type { CampaignTemplate } from "@/lib/meta/campaign-templates";
import { VIDEO_VIEWS_GOAL, objectiveChoices, type DayPart } from "@/lib/meta/ad-structure";
import {
  AudienceFields, audienceBody, PublishChoice, ScheduleFields, StructureFields, adsetFields, structureGoal, approvedSpend, campaignFields, fitStructure, initialAudience, initialSchedule, initialStructure, scheduleTimes, spendText,
  type AudienceState, type PublishMode, type ScheduleState, type Structure,
} from "./meta-ad-advanced";

import { AudiencePresets, EstimatePanel } from "./meta-ads-planning";
import { MIN_ROAS, type AudiencePreset } from "@/lib/meta/ads-planning-model";

type Receipt = { id?: string; image_hash?: string; video_id?: string; receipt?: string; text_options_note?: string };
const card = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;
const section = "space-y-3 rounded-xl border border-slate-200 p-4";
const heading = "text-sm font-semibold text-slate-900";

type AdDraft = { name: string; format: "image" | "video" | "carousel" | "post" | "flex"; media: GalleryMedia[]; texts: AdTexts; cardTitles?: string[]; enhancements?: Enhancement[];
  /** Existing post used as the ad; vertical image for stories and reels. */
  post?: PickedPost | null; storyMedia?: GalleryMedia[] };
type SetDraft = { name: string; budget: number; audience: AudienceState; ads: AdDraft[]; dayparts?: DayPart[];
  /** Frequency cap of reach and ThruPlay ad sets: at most `times` impressions per person every `days` days. */
  frequency?: { times: number; days: number } | null;
  /** Spend limits under a campaign budget (0 or absent = none). */
  minSpend?: number; maxSpend?: number };
type Selection = { kind: "campaign" | "set" | "ad"; set: number; ad: number };
const copyAd = (a: AdDraft): AdDraft => ({ ...a, name: a.name ? `${a.name} (cópia)` : "", media: [...a.media], storyMedia: [...(a.storyMedia ?? [])], cardTitles: [...(a.cardTitles ?? [])], enhancements: [...(a.enhancements ?? [])], texts: { ...a.texts, extraMessages: [...(a.texts.extraMessages ?? [])], extraHeadlines: [...(a.texts.extraHeadlines ?? [])] } });
const copySet = (s: SetDraft): SetDraft => ({ ...s, name: s.name ? `${s.name} (cópia)` : "", audience: { ...s.audience, geo: [...s.audience.geo] }, ads: s.ads.map(copyAd) });

/**
 * Manual creation organized like Meta's editor: Campaign › Ad sets › Ads in a sidebar. Each ad set has its own
 * location, audience, placements and (ABO) budget; each ad its own material and texts. One click creates everything.
 */
export function MetaAdBuilder({ companyId, currency, pixelProblem, onOpenPixel, preset }: { companyId?: string; currency?: string | null; pixelProblem?: string | null; onOpenPixel?: () => void; preset?: CampaignTemplate | null }) {
  const url = "/api/dashboard/meta-tools?" + new URLSearchParams(companyId ? { companyId } : {});
  const [setup, setSetup] = useState<AdSetup>();
  const [products, setProducts] = useState<AdProduct[]>([]);
  const [dest, setDest] = useState<DestinationState>({ kind: "", sender: "", site: "", questions: ["FULL_NAME", "PHONE"], privacy: "" });
  const [name, setName] = useState(preset?.name ?? ""), [productId, setProductId] = useState(""), [category, setCategory] = useState<string>(preset?.category ?? "NONE");
  const [budget, setBudget] = useState(preset?.budget ?? 20);
  const presetDestination = preset ? (preset.destination === "STORE" ? "WEBSITE" : preset.destination) : "WEBSITE";
  const [structure, setStructure] = useState<Structure>(() => preset ? { ...initialStructure(presetDestination), objective: objectiveChoices[presetDestination].some(c => c.objective === preset.objective) ? preset.objective : objectiveChoices[presetDestination][0].objective, goalIndex: preset.goalIndex ?? 0, budgetMode: preset.budgetMode ?? "ADSET" } : initialStructure("WEBSITE"));
  const [schedule, setSchedule] = useState<ScheduleState>({ ...initialSchedule, ...(preset ? { days: preset.days } : {}) });
  const [sets, setSets] = useState<SetDraft[]>(() => [{ name: "", budget: preset?.budget ?? 20,
    audience: { ...initialAudience, ...(preset?.scope === "local" ? { where: "places" as const } : {}), ...(preset?.ageMin ? { ageMin: preset.ageMin } : {}), ...(preset?.ageMax ? { ageMax: preset.ageMax } : {}) },
    ads: [{ name: "", format: preset?.format ?? "image", media: [], enhancements: [], texts: { message: preset?.message ?? "", headline: preset?.headline ?? "", description: preset?.description ?? "", cta: preset?.cta ?? "" } }] }]);
  const [sel, setSel] = useState<Selection>({ kind: "campaign", set: 0, ad: 0 });
  const [advantagePlus, setAdvantagePlus] = useState(false), [urlTags, setUrlTags] = useState("");
  const [mode, setMode] = useState<PublishMode>("draft");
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
    // A template for local businesses starts around the company's own address.
    if (preset?.scope === "local") fetch(url + "&view=company_pin", { cache: "no-store", signal: abort.signal }).then(r => r.ok ? r.json() : null).then((d: { pin?: GeoItem | null } | null) => {
      const pin = d?.pin; if (pin) setSets(v => v.map(s => s.audience.where === "places" && !s.audience.geo.length ? { ...s, audience: { ...s.audience, geo: [{ ...pin, radiusKm: pinRadius(preset.radiusKm ?? null, preset.category === "HOUSING") }] } } : s));
    }).catch(() => {});
    const companyQuery = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
    fetch(`/api/dashboard/meta-creative${companyQuery}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.products)) setProducts(d.products); }).catch(() => {});
    return () => abort.abort();
  }, [url, companyId, preset]);

  const product = products.find(p => p.id === productId);
  const destination = adDestination(dest.kind);
  const shape = fitStructure(destination, structure), days = schedule.days, special = category !== "NONE", cbo = shape.budgetMode === "CAMPAIGN";
  const cur = sets[Math.min(sel.set, sets.length - 1)], curAd = cur.ads[Math.min(sel.ad, cur.ads.length - 1)];
  const patchSet = (p: Partial<SetDraft>) => setSets(v => v.map((s, i) => i === sel.set ? { ...s, ...p } : s));
  const patchAd = (p: Partial<AdDraft>) => setSets(v => v.map((s, i) => i === sel.set ? { ...s, ads: s.ads.map((a, j) => j === sel.ad ? { ...a, ...p } : a) } : s));
  // Advantage+ sales: website sales with the budget in the campaign; audience and placements become automatic.
  const salesPlus = advantagePlus && destination === "WEBSITE" && shape.objective === "OUTCOME_SALES";
  const videoViews = structureGoal(destination, shape).value === VIDEO_VIEWS_GOAL;
  let tagProblem = "";
  try { if (destination === "WEBSITE") parseExtraUrlTags(urlTags); } catch (e) { tagProblem = e instanceof Error ? e.message : "Parâmetros inválidos."; }
  const partsOk = (s: SetDraft) => shape.budgetType === "total" || !(s.dayparts?.length);
  const limitsOk = (s: SetDraft) => !cbo || ((!s.minSpend || s.minSpend >= 1) && (!s.maxSpend || s.maxSpend >= 1) && (s.minSpend ?? 0) <= budget && (!s.maxSpend || (s.minSpend ?? 0) <= s.maxSpend));
  const setOk = (s: SetDraft) => limitsOk(s) && (s.audience.where === "country" || !geoProblem(s.audience.geo, special)) && (cbo || s.budget >= 1) && partsOk(s) && (s.dayparts ?? []).every(p => p.days.length > 0 && p.endHour - p.startHour >= 1);
  const postOk = destination !== "LEAD_FORM" && destination !== "PHONE_CALL";
  const flexOk = destination === "WEBSITE";
  const capOk = ["REACH", "THRUPLAY"].includes(structureGoal(destination, shape).value);
  const adOk = (a: AdDraft) => a.format === "flex" ? flexOk && !videoViews && a.media.length >= 2 && a.media.length <= 10 && a.texts.message.trim().length >= 10 : a.format === "post" ? Boolean(a.post) && postOk && (!videoViews || /video|reels/.test(a.post?.kind ?? ""))
    : (a.format === "carousel" ? a.media.length >= 2 && a.media.length <= 10 : a.media.length === 1) && a.texts.message.trim().length >= 10 && (!videoViews || a.format === "video");
  const campaignOk = Boolean(setup) && name.trim().length > 0 && destinationReady(dest, setup!, pixelProblem) && (!cbo || budget >= 1) && !tagProblem && (!salesPlus || cbo) &&
    (shape.bid === "LOWEST_COST_WITHOUT_CAP" || (shape.bid === MIN_ROAS ? Boolean(shape.minRoas && shape.minRoas >= 0.01 && shape.minRoas <= 1000) : shape.bidAmount > 0)) && (schedule.startMode === "now" || Boolean(schedule.startAt));
  const ready = campaignOk && sets.every(s => setOk(s) && s.ads.every(adOk));
  const total = cbo ? budget : sets.reduce((n, s) => n + s.budget, 0);
  const missing = [!campaignOk && "campanha (nome, destino, verba, início)", ...sets.flatMap((s, i) => [!setOk(s) && `conjunto ${i + 1} (lugares, verba ou limites)`, ...s.ads.map((a, j) => !adOk(a) && `anúncio ${i + 1}.${j + 1} (material e texto)`)])].filter(Boolean);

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
      const campaign = await step("campaign", "Criando a campanha", "create_campaign", { name: title, country: "BR", category, destination, ...campaignFields(shape, budget) });
      for (const [i, s] of sets.entries()) {
        const setName = (s.name.trim() || (sets.length > 1 ? `${title} · Conjunto ${i + 1}` : title)).slice(0, 150);
        const set = await step(`set:${i}`, `Criando o conjunto ${i + 1}`, "create_adset", { name: setName, country: "BR", destination,
          ...(destination === "WHATSAPP" ? target : {}), campaign_id: campaign.id, ...adsetFields(destination, shape, s.budget, schedule, s.audience, special),
          ...(cbo && s.minSpend ? { min_spend_brl: s.minSpend } : {}), ...(cbo && s.maxSpend ? { max_spend_brl: s.maxSpend } : {}),
          ...(salesPlus ? { advantage_plus: true } : {}), ...(shape.budgetType === "total" && s.dayparts?.length ? { dayparts: s.dayparts } : {}),
          ...(capOk && s.frequency ? { frequency_cap: { interval_days: s.frequency.days, max_frequency: s.frequency.times } } : {}) });
        for (const [j, a] of s.ads.entries()) {
          const adName = (a.name.trim() || (s.ads.length > 1 || sets.length > 1 ? `${setName} · Anúncio ${j + 1}` : title)).slice(0, 150);
          if (a.format === "post" && a.post) {
            const creative = await step(`creative:${i}:${j}`, `Montando o anúncio ${i + 1}.${j + 1} com a publicação`, "create_creative", { name: adName, destination, ...target,
              existing_post: { network: a.post.network, id: a.post.id }, call_to_action: ctaAllowed(destination, a.texts.cta) ? a.texts.cta : undefined,
              ...(destination === "WEBSITE" && urlTags.trim() ? { url_tags_extra: urlTags.trim() } : {}) });
            await step(`ad:${i}:${j}`, `Conferindo o anúncio ${i + 1}.${j + 1}`, "create_ad", { name: adName, adset_id: set.id, creative_id: creative.id });
            continue;
          }
          if (a.format === "flex") {
            const files: Receipt[] = [];
            for (const [k, m] of a.media.entries()) files.push(await step(`media:${i}:${j}:${k}`, `Enviando ${m.contentType.startsWith("video/") ? "o vídeo" : "a foto"} ${k + 1} do anúncio ${i + 1}.${j + 1}`, "upload_ad_media", { media_id: m.id }));
            const creative = await step(`creative:${i}:${j}`, `Montando o anúncio flexível ${i + 1}.${j + 1}`, "create_creative", { name: adName, message: a.texts.message.trim(), headline: a.texts.headline.trim(), description: a.texts.description.trim(),
              call_to_action: ctaAllowed(destination, a.texts.cta) ? a.texts.cta : undefined, destination, ...target, ...(urlTags.trim() ? { url_tags_extra: urlTags.trim() } : {}),
              flexible: files.map(x => x.video_id ? { video_id: x.video_id, video_receipt: x.receipt } : { image_hash: x.image_hash, image_receipt: x.receipt }) });
            await step(`ad:${i}:${j}`, `Conferindo o anúncio ${i + 1}.${j + 1}`, "create_ad", { name: adName, adset_id: set.id, creative_id: creative.id });
            continue;
          }
          const carousel = a.format === "carousel", video = !carousel && a.media[0].contentType.startsWith("video/");
          const files: Receipt[] = [];
          for (const [k, m] of (carousel ? a.media : a.media.slice(0, 1)).entries())
            files.push(await step(carousel ? `media:${i}:${j}:${k}` : `media:${i}:${j}`, carousel ? `Enviando a imagem ${k + 1} do carrossel ${i + 1}.${j + 1}` : video ? `Enviando o vídeo do anúncio ${i + 1}.${j + 1}` : `Enviando a imagem do anúncio ${i + 1}.${j + 1}`, "upload_ad_media", { media_id: m.id }));
          const file = files[0];
          const story = !carousel && !video && destination === "WEBSITE" && a.storyMedia?.[0]
            ? await step(`media:${i}:${j}:story`, `Enviando a imagem vertical do anúncio ${i + 1}.${j + 1}`, "upload_ad_media", { media_id: a.storyMedia[0].id }) : null;
          const creative = await step(`creative:${i}:${j}`, `Montando o anúncio ${i + 1}.${j + 1}`, "create_creative", { name: adName, message: a.texts.message.trim(), headline: a.texts.headline.trim(), description: a.texts.description.trim(),
            call_to_action: ctaAllowed(destination, a.texts.cta) ? a.texts.cta : undefined, destination, ...target, ...(destination === "WEBSITE" && urlTags.trim() ? { url_tags_extra: urlTags.trim() } : {}),
            extra_messages: (a.texts.extraMessages ?? []).map(t => t.trim()).filter(Boolean), extra_headlines: (a.texts.extraHeadlines ?? []).map(t => t.trim()).filter(Boolean),
            ...(a.enhancements ? { enhancements: a.enhancements } : {}),
            ...(carousel ? { carousel: files.map((x, k) => ({ image_hash: x.image_hash, image_receipt: x.receipt, headline: (a.cardTitles?.[k] ?? "").trim() || undefined })) }
              : video ? { video_id: file.video_id, video_receipt: file.receipt } : { image_hash: file.image_hash, image_receipt: file.receipt }),
            ...(story ? { story_image_hash: story.image_hash, story_image_receipt: story.receipt } : {}) });
          await step(`ad:${i}:${j}`, `Conferindo o anúncio ${i + 1}.${j + 1}`, "create_ad", { name: adName, adset_id: set.id, creative_id: creative.id });
        }
      }
      if (chosen !== "draft") await step("published", chosen === "schedule" ? "Agendando" : "Publicando", "publish_campaign", { campaign_id: campaign.id, confirmed: true, ...approvedSpend(shape, total) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar o anúncio.");
    } finally { setBusy(false); setProgress(""); }
  }

  // Creation works only on ad accounts billed in reais; say so before the form is filled in.
  if (currency && currency !== "BRL") return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-amber-900"><p className="rounded-lg bg-amber-50 p-3">Esta conta de anúncios cobra em {currency}. A criação pelo painel funciona com contas em reais (BRL). Escolha uma conta em reais no seletor de conta ou crie uma na Meta.</p></section>;
  const locked = busy || started;
  const adCount = sets.reduce((n, s) => n + s.ads.length, 0);
  const treeItem = (active: boolean, ok: boolean) => `flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${active ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"} ${!ok && !active ? "font-semibold" : ""}`;
  const dot = (ok: boolean, active: boolean) => <span className={`size-2 shrink-0 rounded-full ${ok ? (active ? "bg-white" : "bg-emerald-500") : "bg-amber-400"}`}/>;
  const addSet = () => { setSets(v => [...v, copySet(cur)]); setSel({ kind: "set", set: sets.length, ad: 0 }); };
  const addAd = () => { setSets(v => v.map((s, i) => i === sel.set ? { ...s, ads: [...s.ads, copyAd(curAd)] } : s)); setSel({ kind: "ad", set: sel.set, ad: cur.ads.length }); };
  const removeSet = (i: number) => { setSets(v => v.filter((_, k) => k !== i)); setSel({ kind: "campaign", set: 0, ad: 0 }); };
  const removeAd = (i: number, j: number) => { setSets(v => v.map((s, k) => k === i ? { ...s, ads: s.ads.filter((_, l) => l !== j) } : s)); setSel({ kind: "set", set: i, ad: 0 }); };
  const next = (label: string, to: Selection) => <button type="button" onClick={() => setSel(to)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50">{label}<ChevronRight size={14}/></button>;
  return <section className="rounded-2xl border border-slate-200 bg-white text-slate-900">
    <h2 className="flex items-center gap-2 p-5 font-semibold"><Megaphone className="text-blue-600" size={18}/>Criar campanha manual</h2>
    <div className="border-t border-slate-100 p-5">
      {!setup && !error && <p role="status" className="text-sm">Verificando conta…</p>}
      {setup && <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)_300px]">
        <nav aria-label="Estrutura da campanha" className="space-y-1 lg:sticky lg:top-4 lg:self-start">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Estrutura</p>
          <button type="button" onClick={() => setSel({ ...sel, kind: "campaign" })} className={treeItem(sel.kind === "campaign", campaignOk)}>{dot(campaignOk, sel.kind === "campaign")}<Megaphone size={13}/><span className="truncate">{name.trim() || "Nova campanha"}</span></button>
          {sets.map((s, i) => <div key={i} className="space-y-1 pl-3">
            <div className="flex items-center gap-1"><button type="button" onClick={() => setSel({ kind: "set", set: i, ad: 0 })} className={treeItem(sel.kind === "set" && sel.set === i, setOk(s))}>{dot(setOk(s), sel.kind === "set" && sel.set === i)}<Layers size={13}/><span className="truncate">{s.name.trim() || `Conjunto ${i + 1}`}</span></button>
              {sets.length > 1 && !locked && <button type="button" aria-label={`Tirar conjunto ${i + 1}`} onClick={() => removeSet(i)} className="rounded p-0.5 text-slate-400 hover:text-rose-600"><X size={12}/></button>}</div>
            {s.ads.map((a, j) => <div key={j} className="flex items-center gap-1 pl-3"><button type="button" onClick={() => setSel({ kind: "ad", set: i, ad: j })} className={treeItem(sel.kind === "ad" && sel.set === i && sel.ad === j, adOk(a))}>{dot(adOk(a), sel.kind === "ad" && sel.set === i && sel.ad === j)}<ImageIcon size={13}/><span className="truncate">{a.name.trim() || `Anúncio ${j + 1}`}</span></button>
              {s.ads.length > 1 && !locked && <button type="button" aria-label={`Tirar anúncio ${j + 1}`} onClick={() => removeAd(i, j)} className="rounded p-0.5 text-slate-400 hover:text-rose-600"><X size={12}/></button>}</div>)}
          </div>)}
          {!locked && <div className="space-y-1 border-t border-slate-100 pt-2">
            <button type="button" onClick={addSet} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-violet-700 hover:bg-violet-50"><Plus size={13}/>Novo conjunto (cópia do atual)</button>
            <button type="button" onClick={addAd} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-pink-700 hover:bg-pink-50"><Plus size={13}/>Novo anúncio neste conjunto</button>
          </div>}
          <p className="px-2 pt-1 text-[11px] text-slate-500">{sets.length} conjunto(s) · {adCount} anúncio(s)</p>
        </nav>
        <div className="min-w-0 space-y-4">
          {preset && <p className="rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">Modelo &quot;{preset.name}&quot; aplicado. {preset.why} Revise tudo antes de publicar.{preset.audienceHint ? ` ${preset.audienceHint}` : ""}{preset.offer ? " O texto traz uma oferta de exemplo: troque pelo que a sua empresa realmente oferece." : ""}</p>}
          <fieldset disabled={locked} className="min-w-0 space-y-4">
            {sel.kind === "campaign" && <>
              <p className="text-sm text-slate-600">Como no Gerenciador da Meta: a campanha define o objetivo; cada conjunto, o público e a verba; cada anúncio, o material e os textos. Use a barra ao lado para criar vários conjuntos e anúncios.</p>
              <div className={section}><p className={heading}>Campanha</p>
                <label className="block text-xs font-medium text-slate-600">Nome da campanha<input className={adInput} maxLength={150} placeholder="Ex.: Matrículas de janeiro" value={name} onChange={e => setName(e.target.value)}/></label>
                {products.length > 0 && <ProductPicker products={products} value={productId} onChange={setProductId} emptyLabel="Nenhum produto específico"/>}
                <SpecialCategory value={category} onChange={setCategory}/>
              </div>
              <div className={section}><p className={heading}>Para onde levar as pessoas</p>
                <DestinationPicker setup={setup} value={dest} onChange={setDest} url={url} pixelProblem={pixelProblem} onOpenPixel={onOpenPixel} product={product} extended/>
              </div>
              <div className={section}><p className={heading}>Objetivo, verba e duração</p>
                <StructureFields destination={destination} value={shape} onChange={setStructure} pixelReady={!pixelProblem}/>
                {destination === "WEBSITE" && shape.objective === "OUTCOME_SALES" && <label className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${advantagePlus ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}>
                  <input type="checkbox" className="mt-0.5" checked={advantagePlus} disabled={special} onChange={e => { setAdvantagePlus(e.target.checked); if (e.target.checked) setStructure({ ...shape, budgetMode: "CAMPAIGN", bid: "LOWEST_COST_WITHOUT_CAP", bidAmount: 0 }); }}/>
                  <span><b className="block text-sm text-slate-900">Campanha Advantage+ de vendas</b><span className="text-slate-600">A Meta automatiza público, posicionamentos e a divisão da verba para achar quem compra. A verba fica na campanha. {special ? "Não vale para categoria especial." : "Bom quando o Pixel já registra compras."}</span></span></label>}
                {salesPlus && !cbo && <p className="text-xs text-amber-800">Para Advantage+ de vendas, deixe a verba na campanha.</p>}
                {videoViews && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Visualizações do vídeo: cada anúncio precisa ser em vídeo. A Meta mostra para quem costuma assistir até 15 segundos ou até o fim.</p>}
                {cbo ? <>
                  <MoneyInput label={shape.budgetType === "daily" ? "Verba da campanha por dia" : "Verba total da campanha"} value={budget} onChange={setBudget} hint={shape.budgetType === "daily" ? "No máximo R$ 100.000,00 por dia." : undefined}/>
                  {shape.budgetType === "daily" && <BudgetChips value={budget} onChange={setBudget}/>}
                </> : <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">Verba no público (ABO): cada conjunto tem a sua verba, definida no próprio conjunto.</p>}
                <ScheduleFields value={schedule} onChange={setSchedule}/>
                {shape.budgetType === "daily" ? <BudgetTotal daily={total} days={days}/> : <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">Verba: <b>{spendText(total, "total", days)}</b>.</p>}
              </div>
              {destination === "WEBSITE" && <div className={section}><p className={heading}>Parâmetros de URL (opcional)</p>
                <p className="text-xs text-slate-500">Sempre vão: <span className="font-mono">{BASE_URL_TAGS}</span>. Eles mostram de qual campanha e anúncio veio cada visita.</p>
                <input className={`${adInput} font-mono`} value={urlTags} placeholder="utm_term=verao&cupom=PROMO10" onChange={e => setUrlTags(e.target.value)}/>
                {tagProblem && <p className="text-xs text-rose-700">{tagProblem}</p>}
              </div>}
              {next("Continuar para o conjunto de anúncios", { kind: "set", set: 0, ad: 0 })}
            </>}
            {sel.kind === "set" && <>
              <div className={section}><p className={heading}>Conjunto de anúncios {sel.set + 1}</p>
                <label className="block text-xs font-medium text-slate-600">Nome do conjunto (opcional)<input className={adInput} maxLength={150} placeholder={`${name.trim() || "Campanha"} · Conjunto ${sel.set + 1}`} value={cur.name} onChange={e => patchSet({ name: e.target.value })}/></label>
                {!cbo && <>
                  <MoneyInput label={shape.budgetType === "daily" ? "Verba deste conjunto por dia" : "Verba total deste conjunto"} value={cur.budget} onChange={v => patchSet({ budget: v })} hint={shape.budgetType === "daily" ? "No máximo R$ 100.000,00 por dia." : undefined}/>
                  {shape.budgetType === "daily" && <BudgetChips value={cur.budget} onChange={v => patchSet({ budget: v })}/>}
                </>}
                {cbo && <div className="space-y-1"><div className="grid gap-2 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-600">Gasto mínimo {shape.budgetType === "daily" ? "por dia" : "no total"} (opcional)<input type="number" min={1} step="0.01" className={adInput} placeholder="Sem mínimo" value={cur.minSpend || ""} onChange={e => patchSet({ minSpend: Number(e.target.value) || 0 })}/></label>
                  <label className="block text-xs font-medium text-slate-600">Gasto máximo {shape.budgetType === "daily" ? "por dia" : "no total"} (opcional)<input type="number" min={1} step="0.01" className={adInput} placeholder="Sem máximo" value={cur.maxSpend || ""} onChange={e => patchSet({ maxSpend: Number(e.target.value) || 0 })}/></label></div>
                  <p className="text-[11px] text-slate-500">A verba está na campanha ({spendText(budget, shape.budgetType, days)}). Use os limites para um conjunto não ficar sem verba nem gastar tudo sozinho. A Meta tenta cumprir o mínimo, sem garantir.</p>
                  {!limitsOk(cur) && <p className="text-xs text-rose-700">Confira os limites: a partir de R$ 1, mínimo até a verba da campanha e não maior que o máximo.</p>}</div>}
              </div>
              <div className={section}><p className={heading}>Públicos prontos</p>
                <AudiencePresets companyId={companyId} current={{ audience: cur.audience } as AudiencePreset} onApply={p => patchSet({ audience: { ...p.audience } })}/>
              </div>
              <div className={section}><p className={heading}>Localização</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button type="button" onClick={() => patchSet({ audience: { ...cur.audience, where: "country" } })} className={card(cur.audience.where === "country")}><span><b className="block text-sm">Brasil inteiro</b><span className="text-xs text-slate-500">Todo o país.</span></span></button>
                  <button type="button" onClick={() => patchSet({ audience: { ...cur.audience, where: "places" } })} className={card(cur.audience.where === "places")}><span><b className="block text-sm">Lugares que eu escolher</b><span className="text-xs text-slate-500">Cidades, bairros, CEPs ou pontos no mapa com raio.</span></span></button>
                </div>
                {cur.audience.where === "places" && <GeoPicker key={sel.set} url={url} value={cur.audience.geo} special={special} pinRadiusKm={preset?.radiusKm}
                  onChange={geo => patchSet({ audience: { ...cur.audience, geo } })}/>}
              </div>
              {capOk && <div className={section}><p className={heading}>Limite de frequência (opcional)</p>
                <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={Boolean(cur.frequency)} onChange={e => patchSet({ frequency: e.target.checked ? { times: 2, days: 7 } : null })}/>Limitar quantas vezes a mesma pessoa vê o anúncio</label>
                {cur.frequency && <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700">Até <input type="number" min={1} max={90} value={cur.frequency.times} onChange={e => patchSet({ frequency: { ...cur.frequency!, times: Math.max(1, Math.min(90, Math.round(Number(e.target.value)) || 1)) } })} className="w-16 rounded border border-slate-300 px-2 py-1"/> vez(es) a cada
                  <input type="number" min={1} max={90} value={cur.frequency.days} onChange={e => patchSet({ frequency: { ...cur.frequency!, days: Math.max(1, Math.min(90, Math.round(Number(e.target.value)) || 1)) } })} className="w-16 rounded border border-slate-300 px-2 py-1"/> dia(s)</p>}
              </div>}
              <div className={section}><p className={heading}>Dias e horários (opcional)</p>
                {shape.budgetType === "total" ? <DaypartEditor value={cur.dayparts ?? []} onChange={dayparts => patchSet({ dayparts })}/>
                  : <p className="text-xs text-slate-600">Para escolher dias e horários, use a verba total do período (na campanha). Com verba diária, a Meta anuncia o dia todo.</p>}
              </div>
              {salesPlus ? <p className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs text-violet-900">Advantage+ de vendas: a Meta escolhe o público e os posicionamentos sozinha. O público que você colocar abaixo serve de sugestão para a Meta.</p> : null}
              <div className={section}><p className={heading}>Público</p>
                <AudienceFields url={url} value={cur.audience} onChange={audience => patchSet({ audience })} special={special}/>
              </div>
              {!salesPlus && <div className={section}><p className={heading}>Posicionamentos</p>
                <PlacementPicker value={cur.audience.placements} onChange={placements => patchSet({ audience: { ...cur.audience, placements } })}/>
              </div>}
              {next("Continuar para o anúncio", { kind: "ad", set: sel.set, ad: 0 })}
            </>}
            {sel.kind === "ad" && <>
              <div className={section}><p className={heading}>Anúncio {sel.set + 1}.{sel.ad + 1}</p>
                <label className="block text-xs font-medium text-slate-600">Nome do anúncio (opcional)<input className={adInput} maxLength={150} value={curAd.name} placeholder={`Anúncio ${sel.ad + 1}`} onChange={e => patchAd({ name: e.target.value })}/></label>
              </div>
              <div className={section}><p className={heading}>Material (obrigatório)</p>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">{([["image", ImageIcon, "Foto", "Uma imagem"], ["video", Film, "Vídeo", "Um vídeo MP4; a capa sai do próprio vídeo"], ["carousel", GalleryHorizontal, "Carrossel", "De 2 a 10 fotos que a pessoa desliza"], ["flex", LayoutGrid, "Formato flexível", "De 2 a 10 fotos e vídeos; a Meta escolhe o formato para cada pessoa"], ["post", Newspaper, "Publicação existente", "Um post ou reels que já está no seu perfil"]] as const).map(([id, Icon, label, hint]) =>
                  <button key={id} type="button" disabled={(id === "post" && !postOk) || (id === "flex" && (!flexOk || videoViews))} title={id === "post" && !postOk ? "Não vale para formulário ou ligação" : id === "flex" && !flexOk ? "Vale para anúncios que levam ao site" : undefined} onClick={() => patchAd({ format: id, media: [], cardTitles: [], post: null, storyMedia: [] })} className={`${card(curAd.format === id)} disabled:opacity-40`}><FormatIcon id={id} icon={Icon}/><span><b className="block text-sm">{label}</b><span className="text-xs text-slate-500">{hint}</span></span></button>)}</div>
                {videoViews && curAd.format !== "video" && <p className="text-xs text-amber-800">O objetivo é visualizações do vídeo: escolha o formato Vídeo.</p>}
                {curAd.format === "post" ? <PostPicker url={url} value={curAd.post ?? null} onChange={post => patchAd({ post })}/>
                  : <MediaGallery key={`${sel.set}:${sel.ad}:${curAd.format}`} companyId={companyId} mode={curAd.format === "flex" ? "mixed" : curAd.format} picked={curAd.media} onChange={media => patchAd({ media })}/>}
                {curAd.format === "image" && destination === "WEBSITE" && curAd.media.length === 1 && <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">Imagem vertical para stories e reels (opcional)</p>
                  <p className="text-[11px] text-slate-500">Use uma imagem em pé (9:16). Ela aparece nos stories e reels; a imagem principal fica nos feeds. Sem ela, a Meta adapta a principal.</p>
                  <MediaGallery key={`story:${sel.set}:${sel.ad}`} companyId={companyId} mode="image" picked={curAd.storyMedia ?? []} onChange={storyMedia => patchAd({ storyMedia })}/>
                </div>}
                {curAd.format === "carousel" && curAd.media.length > 0 && <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-700">Título de cada cartão (opcional; vazio usa o título do anúncio)</p>
                  {curAd.media.length < 2 && <p className="text-xs text-amber-800">Escolha pelo menos mais uma foto.</p>}
                  {curAd.media.map((m, k) => <label key={m.id} className="flex items-center gap-2 text-xs text-slate-600"><span className="w-16 shrink-0">Cartão {k + 1}</span>
                    <input className={adInput} maxLength={255} placeholder={curAd.texts.headline || "Título do cartão"} value={curAd.cardTitles?.[k] ?? ""} onChange={e => patchAd({ cardTitles: curAd.media.map((_, x) => x === k ? e.target.value : curAd.cardTitles?.[x] ?? "") })}/></label>)}
                </div>}
              </div>
              {curAd.format === "post" ? <div className={section}><p className={heading}>Botão</p>
                <p className="text-xs text-slate-500">O texto é o da própria publicação. No Instagram, a Meta acrescenta o botão abaixo; no Facebook, o post vai como está.</p>
                <select className={adInput} value={ctaAllowed(destination, curAd.texts.cta) ? curAd.texts.cta : ""} onChange={e => patchAd({ texts: { ...curAd.texts, cta: e.target.value } })}>
                  <option value="">Padrão do destino</option>{ctaOptions[destination].map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
              </div> : <div className={section}><p className={heading}>Textos e botão</p>
                <AdTextFields value={curAd.texts} onChange={texts => patchAd({ texts })} destination={destination} options={curAd.format !== "carousel" && curAd.format !== "flex"}/>
              </div>}
              {curAd.format !== "post" && <div className={section}><p className={`${heading} flex items-center gap-1.5`}><Sparkles size={15} className="text-violet-600"/>Melhorias automáticas da Meta (Advantage+)</p>
                <p className="text-xs text-slate-500">Desligadas, o anúncio sai exatamente como você montou. Ligue só o que quiser que a Meta ajuste sozinha.</p>
                <div className="grid gap-2 sm:grid-cols-2">{enhancementKeys.filter(k => curAd.format !== "post" && curAd.format !== "flex" && enhancementChoices[k].formats.includes(curAd.format)).map(k => { const on = curAd.enhancements?.includes(k) ?? false;
                  return <label key={k} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs ${on ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}>
                    <input type="checkbox" className="mt-0.5" checked={on} onChange={() => patchAd({ enhancements: on ? (curAd.enhancements ?? []).filter(x => x !== k) : [...(curAd.enhancements ?? []), k] })}/>
                    <span><b className="block text-slate-800">{enhancementChoices[k].label}</b><span className="text-slate-500">{enhancementChoices[k].hint}</span></span></label>; })}</div>
              </div>}
            </>}
          </fieldset>
          {started && <p className="text-xs text-slate-600">Etapas concluídas ficam guardadas nesta tela. {done.campaign && "Campanha " + done.campaign.id}</p>}
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {[...new Set(Object.values(done).map(r => r.text_options_note).filter(Boolean))].map(note => <p key={note} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{note}</p>)}
          {done.published || (done[`ad:${sets.length - 1}:${sets[sets.length - 1].ads.length - 1}`] && mode === "draft") ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              {done.published ? String((done.published as { message?: string }).message ?? "Publicada.") : `Rascunho salvo: ${sets.length} conjunto(s) e ${adCount} anúncio(s) pausados, sem gastar. Publique quando quiser na aba Campanhas.`}</p>
            : busy ? <p role="status" className="text-sm text-blue-800">{progress}…</p>
            : started ? <button type="button" onClick={() => submit()} disabled={!ready || uncertain} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Retomar</button>
            : <PublishChoice ready={ready && !uncertain} busy={busy} spend={spendText(total, shape.budgetType, days)} startIso={scheduleTimes(schedule).start} onChoose={m => submit(m)}
              hint={ready ? undefined : `Falta completar: ${missing.join(", ")}.`}/>}
          {!busy && (started || uncertain) && <button type="button" className="text-sm text-blue-700" onClick={() => { setDone({}); setUncertain(false); setError(""); setSets(v => v.slice(0, 1).map(s => ({ ...s, ads: s.ads.slice(0, 1).map(a => ({ ...a, media: [] })) }))); setSel({ kind: "campaign", set: 0, ad: 0 }); setName(""); }}>Começar outra (o que já foi criado continua na Meta)</button>}
        </div>
        <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          {sel.kind !== "ad" && <EstimatePanel companyId={companyId} audience={{ ...audienceBody(cur.audience, special), ...(salesPlus ? { advantageAudience: true, placements: { automatic: true } } : {}) }} missing={cur.audience.where === "places" ? geoProblem(cur.audience.geo, special) : ""}
            special={special} objective={shape.objective} goal={structureGoal(destination, shape).value} pixelEvent={structureGoal(destination, shape).pixelEvent} daily={(cbo ? budget : cur.budget) / (shape.budgetType === "total" ? Math.max(1, days) : 1)} sharedBudget={cbo && sets.length > 1}/>}
          <p className="mb-1 text-[11px] text-slate-500">Anúncio {sel.set + 1}.{Math.min(sel.ad, cur.ads.length - 1) + 1}</p>
          {curAd.format === "post" ? <div className="overflow-hidden rounded-xl border border-slate-200">
            {curAd.post?.image ? <img src={curAd.post.image} alt="" className="w-full object-cover"/> : <p className="p-4 text-xs text-slate-500">Escolha uma publicação.</p>}{/* eslint-disable-line @next/next/no-img-element -- Meta CDN */}
            {curAd.post?.text && <p className="line-clamp-4 p-3 text-xs text-slate-700">{curAd.post.text}</p>}
            <p className="border-t border-slate-100 p-2 text-[11px] text-slate-500">A prévia final aparece no gerenciador depois de salvar.</p>
          </div> : <PlacementPreview companyId={companyId} placements={cur.audience.placements} content={{ media: curAd.media, message: curAd.texts.message, headline: curAd.texts.headline, description: curAd.texts.description, cta: curAd.texts.cta, destination, link: destinationLink(dest, setup, product) }}
            fallback={<AdPhonePreview brand={setup.pageName} brandImage={setup.pagePicture} text={curAd.texts.message} media={curAd.media} headline={curAd.texts.headline} description={curAd.texts.description} destination={destination} cta={curAd.texts.cta} productImage={product?.image} productTitle={product?.title} link={destinationLink(dest, setup, product)}/>}/>}
        </aside>
      </div>}
      {error && !setup && <p className="text-sm text-rose-700" role="alert">{error}</p>}
    </div>
  </section>;
}
