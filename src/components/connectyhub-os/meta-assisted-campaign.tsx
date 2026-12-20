"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ClipboardList, Globe2, ImagePlus, MapPin, MessageCircle, Search, ShieldCheck, Sparkles } from "lucide-react";
import type { ExtendedOperation } from "@/lib/meta/expanded-contract";

type Setup = { account: string; page: string; numbers: { phone_number_id: string; display_phone: string }[]; scanned?: { id: string; phone: string; name: string }[] };
const scannedKey = "wi:";
const formatPhone = (p: string) => p.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "+55 $1 $2-$3");
type Receipt = { id?: string; image_hash?: string; video_id?: string; receipt?: string };
type City = { key: string; name: string; region: string };
type Product = { id: string; title: string };
export type AssistedManager = { activity: string | null; activityLabel: string | null; focus: string | null; goal: string | null } | null;

const steps = ["Objetivo", "O que anunciar", "Onde", "Investimento", "Anúncio", "Revisão"] as const;
const input = "mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
const housing = new Set(["imobiliaria", "corretor_imoveis"]);
// Daily budget starting points per kind of business; the owner always decides.
const budgetHint: Record<string, number> = { ecommerce: 50, moda_varejo: 40, imobiliaria: 50, corretor_imoveis: 30, revenda_veiculos: 50, empresa_software: 50, agencia_marketing: 40, educacao_cursos: 40, pizzaria_delivery: 30, restaurante_lanchonete: 25 };

function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("Não foi possível ler a mídia."));
    reader.readAsDataURL(file);
  });
}
type Destination = "WHATSAPP" | "WEBSITE" | "LEAD_FORM";
const questionLabels = { FULL_NAME: "Nome", PHONE: "Telefone", EMAIL: "E-mail", CITY: "Cidade" } as const;
type Question = keyof typeof questionLabels;
/** Destination the manager's formation recommends for this kind of business, read from its "Objetivo e destino" line. */
export function recommendedDestination(goal: string | null | undefined): Destination | null {
  const text = (goal ?? "").toLowerCase();
  const at = (pattern: RegExp) => { const m = text.search(pattern); return m < 0 ? Infinity : m; };
  const options: [Destination, number][] = [["LEAD_FORM", at(/formul|cadastro|lead/)], ["WHATSAPP", at(/whatsapp|mensage|conversa/)], ["WEBSITE", at(/site|loja|landing|p[aá]gina de venda|checkout/)]];
  const best = options.sort((x, y) => x[1] - y[1])[0];
  return Number.isFinite(best[1]) ? best[0] : null;
}
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Assisted campaign: one simple question per screen, a suggested ad text, and a campaign created PAUSED. */
export function MetaAssistedCampaign({ companyId, manager, currency, pixelProblem, initialDestination, onOpenPixel }: { companyId?: string; manager: AssistedManager; currency?: string | null; pixelProblem?: string | null; initialDestination?: Destination; onOpenPixel?: () => void }) {
  const suffix = companyId ? `companyId=${encodeURIComponent(companyId)}` : "";
  const url = "/api/dashboard/meta-tools?" + suffix;
  const [setup, setSetup] = useState<Setup>();
  const [products, setProducts] = useState<Product[]>([]);
  const [step, setStep] = useState(0);
  const [loadError, setLoadError] = useState("");
  const activity = manager?.activity ?? "";
  const [a, setA] = useState({
    destination: (initialDestination ?? "") as "" | Destination, sender: "", site: "",
    questions: ["FULL_NAME", "PHONE"] as Question[], privacy: typeof window === "undefined" ? "" : window.location.origin + "/privacidade",
    productId: "", subject: "", offer: "",
    where: "city" as "city" | "country", city: null as City | null,
    budget: budgetHint[activity] ?? 20, days: 7,
    category: housing.has(activity) ? "HOUSING" : "NONE", message: "", messageTouched: false,
  });
  const [image, setImage] = useState<File | null>(null), [video, setVideo] = useState<File | null>(null);
  const [cityQuery, setCityQuery] = useState(""), [cities, setCities] = useState<City[]>([]), [citySearching, setCitySearching] = useState(false);
  const [busy, setBusy] = useState(false), [progress, setProgress] = useState(""), [error, setError] = useState(""), [uncertain, setUncertain] = useState(false);
  const [done, setDone] = useState<Record<string, Receipt>>({});

  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=setup", { cache: "no-store", signal: abort.signal }).then(async r => {
      const data = await r.json(); if (!r.ok) throw Error(data.error || "Confira a conexão Meta.");
      setSetup(data);
      setA(v => ({ ...v, destination: v.destination || (data.numbers?.length ? "WHATSAPP" : "LEAD_FORM"), sender: data.numbers?.[0]?.phone_number_id ?? (data.scanned?.[0] ? scannedKey + data.scanned[0].id : "") }));
    }).catch(e => { if (!abort.signal.aborted) setLoadError(e instanceof Error ? e.message : "Confira a conexão Meta."); });
    fetch(`/api/dashboard/meta-creative${suffix ? "?" + suffix : ""}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.products)) setProducts(d.products); }).catch(() => {});
    return () => abort.abort();
  }, [url, suffix]);

  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2 || (a.city && q === a.city.name)) return;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      setCitySearching(true);
      fetch(`${url}&view=cities&q=${encodeURIComponent(q)}`, { cache: "no-store", signal: abort.signal })
        .then(r => r.json()).then(d => setCities(Array.isArray(d.cities) ? d.cities : []))
        .catch(() => {}).finally(() => { if (!abort.signal.aborted) setCitySearching(false); });
    }, 350);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [cityQuery, url, a.city]);

  const product = products.find(p => p.id === a.productId);
  const subject = (product?.title || a.subject).trim();
  const suggestion = useMemo(() => {
    const cta = a.destination === "WHATSAPP" ? "👉 Toque em \"Enviar mensagem\" e fale com a gente pelo WhatsApp." : a.destination === "LEAD_FORM" ? "👉 Toque em \"Cadastre-se\" e deixe seu contato. A gente retorna rapidinho." : "👉 Toque em \"Saiba mais\" e confira.";
    const where = a.where === "city" && a.city ? ` em ${a.city.name}` : "";
    return [subject ? `${subject}${where}` : "", a.offer.trim(), cta].filter(Boolean).join("\n\n");
  }, [subject, a.offer, a.destination, a.where, a.city]);
  const message = a.messageTouched ? a.message : suggestion;
  const name = `${subject || "Campanha"} · ${new Date().toLocaleDateString("pt-BR")}`.slice(0, 150);
  const total = a.budget * a.days;
  const finished = Boolean(done.ad);

  function canGo(i: number) {
    if (i === 0) return a.destination === "WHATSAPP" ? Boolean(a.sender)
      : a.destination === "LEAD_FORM" ? a.questions.length > 0 && /^https:\/\/\S+\.\S+/i.test(a.privacy)
      : a.destination === "WEBSITE" && !pixelProblem && /^https:\/\/\S+\.\S+/i.test(a.site);
    if (i === 1) return Boolean(subject);
    if (i === 2) return a.where === "country" || Boolean(a.city);
    if (i === 3) return a.budget >= 1 && a.budget <= 100000 && a.days >= 1 && a.days <= 90;
    if (i === 4) return Boolean(image) && message.trim().length >= 10;
    return true;
  }

  async function create() {
    if (!setup || busy || uncertain || finished) return;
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
      if (!image || image.size > 8388608 || (video && video.size > 26214400)) throw Error("Use uma imagem de até 8 MB e um vídeo de até 25 MB.");
      let target: Record<string, string> = a.destination === "WHATSAPP"
        ? (a.sender.startsWith(scannedKey) ? { whatsapp_instance_id: a.sender.slice(scannedKey.length) } : { connection_id: a.sender })
        : { link: a.site.trim() };
      if (a.destination === "LEAD_FORM") {
        const form = await run("form", "Criando o formulário de cadastro", "create_lead_form", { name: `Cadastro · ${name}`.slice(0, 150), privacy_url: a.privacy.trim(), questions: a.questions });
        target = { lead_gen_form_id: String(form.id), lead_form_receipt: String(form.receipt) };
      }
      const cover = await run("cover", "Enviando a imagem", "upload_ad_media", { mime_type: image.type, base64: await encode(image) });
      const clip = video ? await run("clip", "Enviando o vídeo", "upload_ad_media", { mime_type: video.type, base64: await encode(video) }) : undefined;
      const campaign = await run("campaign", "Criando a campanha pausada", "create_campaign", { name, country: "BR", category: a.category, destination: a.destination });
      const set = await run("set", "Preparando o público", "create_adset", { name, country: "BR", city_key: a.where === "city" ? a.city?.key : undefined, destination: a.destination,
        ...(a.destination === "WHATSAPP" ? target : {}), campaign_id: campaign.id, daily_budget_brl: Math.round(a.budget * 100) / 100, end_time: new Date(Date.now() + a.days * 86400000).toISOString() });
      await run("creative", "Montando o anúncio", "create_creative", { name, message: message.trim(), destination: a.destination, ...target,
        image_hash: cover.image_hash, image_receipt: cover.receipt, video_id: clip?.video_id, video_receipt: clip?.receipt });
      await run("ad", "Conferindo o anúncio pausado", "create_ad", { name, adset_id: set.id, creative_id: current.creative.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar o anúncio.");
    } finally { setBusy(false); setProgress(""); }
  }

  if (loadError) return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{loadError}</p>;
  if (!setup) return <p role="status" className="p-3 text-sm text-slate-500">Verificando a conta de anúncios…</p>;
  // Campaign creation accepts only ad accounts billed in reais; say so before the owner answers anything.
  if (currency && currency !== "BRL") return <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Esta conta de anúncios cobra em {currency}. A criação pelo painel funciona com contas em reais (BRL). Escolha uma conta em reais no seletor de conta ou crie uma na Meta.</p>;
  const option = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;
  const locked = busy || Object.keys(done).length > 0;
  const recommended = recommendedDestination(manager?.goal);
  const scanned = setup.scanned ?? [];
  const badge = <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 align-middle text-[10px] font-semibold text-blue-700">Recomendado pelo gestor</span>;

  return <div className="space-y-4">
    <ol aria-label="Etapas" className="flex gap-1">
      {steps.map((label, i) => <li key={label} className="flex-1">
        <span className={`block h-1.5 rounded-full ${i <= step ? "bg-blue-600" : "bg-slate-200"}`}/>
        <span className={`mt-1 hidden text-[11px] sm:block ${i === step ? "font-semibold text-blue-700" : "text-slate-400"}`}>{label}</span>
      </li>)}
    </ol>
    {manager?.activityLabel && step < 5 && <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900"><Sparkles size={14} className="mt-0.5 shrink-0"/>
      <span>Dica do seu gestor ({manager.focus ?? manager.activityLabel}): {step === 0 ? manager.goal ?? "escolha onde quer receber os clientes." : step === 1 ? "anuncie o produto ou serviço que mais vende, com uma oferta clara." : step === 2 ? "anuncie só onde você atende; a cidade escolhida inclui 25 km ao redor." : step === 3 ? "comece com verba menor por 7 dias, veja o custo por resultado e depois aumente aos poucos." : "vídeo vertical ou foto real do produto funcionam melhor que imagem de banco."}</span></p>}

    <fieldset disabled={locked} className="space-y-3">
      {step === 0 && <>
        <legend className="text-base font-semibold text-slate-900">O que você quer que as pessoas façam?</legend>
        <button type="button" disabled={!setup.numbers.length && !scanned.length} onClick={() => setA({ ...a, destination: "WHATSAPP", sender: a.sender || (setup.numbers[0]?.phone_number_id ?? (scanned[0] ? scannedKey + scanned[0].id : "")) })} className={option(a.destination === "WHATSAPP")}>
          <MessageCircle className="mt-0.5 text-emerald-600" size={20}/><span><b className="block text-sm">Chamar no WhatsApp{recommended === "WHATSAPP" && badge}</b><span className="text-xs text-slate-500">{setup.numbers.length || scanned.length ? "A conversa chega no WhatsApp da empresa e o seu atendente recebe." : "Conecte um WhatsApp em Atendimento para usar esta opção."}</span></span></button>
        {a.destination === "WHATSAPP" && setup.numbers.length + scanned.length > 1 && <label className="block text-xs font-medium text-slate-600">Número que vai receber<select className={input} value={a.sender} onChange={e => setA({ ...a, sender: e.target.value })}>
          {setup.numbers.map(n => <option key={n.phone_number_id} value={n.phone_number_id}>{n.display_phone} · API oficial</option>)}
          {scanned.map(n => <option key={n.id} value={scannedKey + n.id}>{formatPhone(n.phone)}{n.name ? ` · ${n.name}` : ""} · WhatsApp dos agentes</option>)}</select></label>}
        {a.destination === "WHATSAPP" && a.sender.startsWith(scannedKey) && <LinkScannedNumber url={url} page={setup.page} instance={a.sender.slice(scannedKey.length)} phone={scanned.find(n => scannedKey + n.id === a.sender)?.phone ?? ""}/>}
        <button type="button" onClick={() => setA({ ...a, destination: "WEBSITE" })} className={option(a.destination === "WEBSITE")}>
          <Globe2 className="mt-0.5 text-blue-600" size={20}/><span><b className="block text-sm">Visitar meu site ou loja{recommended === "WEBSITE" && badge}</b><span className="text-xs text-slate-500">Leva a pessoa para uma página sua. Precisa do Pixel medindo de verdade.</span></span></button>
        {a.destination === "WEBSITE" && (pixelProblem
          ? <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{pixelProblem} {onOpenPixel && <button type="button" className="font-semibold underline" onClick={onOpenPixel}>Abrir Medição e pixel</button>}</p>
          : <label className="block text-xs font-medium text-slate-600">Endereço da página (começa com https://)<input className={input} type="url" placeholder="https://" value={a.site} onChange={e => setA({ ...a, site: e.target.value })}/></label>)}
        <button type="button" onClick={() => setA({ ...a, destination: "LEAD_FORM" })} className={option(a.destination === "LEAD_FORM")}>
          <ClipboardList className="mt-0.5 text-violet-600" size={20}/><span><b className="block text-sm">Deixar o contato num formulário{recommended === "LEAD_FORM" && badge}</b><span className="text-xs text-slate-500">A pessoa preenche sem sair do Facebook ou do Instagram, e o cadastro chega no CRM.</span></span></button>
        {a.destination === "LEAD_FORM" && <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/50 p-3">
          <p className="text-xs font-medium text-slate-600">O que perguntar</p>
          <div className="flex flex-wrap gap-1.5">{(Object.keys(questionLabels) as Question[]).map(q => <button key={q} type="button" aria-pressed={a.questions.includes(q)} onClick={() => setA({ ...a, questions: a.questions.includes(q) ? a.questions.filter(x => x !== q) : [...a.questions, q] })} className={`rounded-full px-3 py-1 text-xs ${a.questions.includes(q) ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{questionLabels[q]}</button>)}</div>
          <label className="block text-xs font-medium text-slate-600">Link da política de privacidade da empresa<input className={input} type="url" value={a.privacy} onChange={e => setA({ ...a, privacy: e.target.value })}/>
            <span className="mt-1 block font-normal text-slate-400">A Meta exige esse link no formulário. Troque pelo da sua empresa, se tiver um.</span></label>
        </div>}
      </>}

      {step === 1 && <>
        <legend className="text-base font-semibold text-slate-900">O que você quer anunciar?</legend>
        {products.length > 0 && <label className="block text-xs font-medium text-slate-600">Escolha do seu catálogo<select className={input} value={a.productId} onChange={e => setA({ ...a, productId: e.target.value })}>
          <option value="">Outro produto ou serviço</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>}
        {!a.productId && <label className="block text-xs font-medium text-slate-600">Produto ou serviço<input className={input} maxLength={90} placeholder="Ex.: Apartamento 2 quartos no Centro" value={a.subject} onChange={e => setA({ ...a, subject: e.target.value })}/></label>}
        <label className="block text-xs font-medium text-slate-600">Qual a oferta ou o diferencial? (opcional)<textarea className={input} rows={2} maxLength={400} placeholder="Ex.: Entrada facilitada e visita no mesmo dia." value={a.offer} onChange={e => setA({ ...a, offer: e.target.value })}/></label>
      </>}

      {step === 2 && <>
        <legend className="text-base font-semibold text-slate-900">Onde estão os seus clientes?</legend>
        <button type="button" onClick={() => setA({ ...a, where: "city" })} className={option(a.where === "city")}><MapPin className="mt-0.5 text-rose-500" size={20}/><span><b className="block text-sm">Na minha cidade e região</b><span className="text-xs text-slate-500">A cidade escolhida e até 25 km ao redor.</span></span></button>
        {a.where === "city" && <div className="relative">
          <label className="block text-xs font-medium text-slate-600">Cidade<span className="relative block"><Search size={14} className="absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400"/><input className={`${input} pl-8`} placeholder="Digite o nome da cidade" value={cityQuery} onChange={e => { setCityQuery(e.target.value); setA({ ...a, city: null }); if (e.target.value.trim().length < 2) setCities([]); }}/></span></label>
          {a.city && <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700"><Check size={13}/>{a.city.name}{a.city.region ? ` · ${a.city.region}` : ""}</p>}
          {!a.city && (cities.length > 0 || citySearching) && <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-slate-200 bg-white shadow-lg">
            {citySearching && !cities.length ? <li className="px-3 py-2 text-xs text-slate-500">Procurando…</li> : cities.map(c => <li key={c.key}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-blue-50" onClick={() => { setA({ ...a, city: c }); setCityQuery(c.name); setCities([]); }}>{c.name}<span className="text-xs text-slate-400">{c.region ? ` · ${c.region}` : ""}</span></button></li>)}
          </ul>}
        </div>}
        <button type="button" onClick={() => setA({ ...a, where: "country" })} className={option(a.where === "country")}><Globe2 className="mt-0.5 text-blue-600" size={20}/><span><b className="block text-sm">No Brasil inteiro</b><span className="text-xs text-slate-500">Para quem vende online ou atende todo o país.</span></span></button>
      </>}

      {step === 3 && <>
        <legend className="text-base font-semibold text-slate-900">Quanto você quer investir?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-slate-600">Por dia (R$)<input className={input} type="number" min={1} max={100000} step="0.01" value={a.budget} onChange={e => setA({ ...a, budget: Number(e.target.value) })}/></label>
          <label className="block text-xs font-medium text-slate-600">Por quantos dias<input className={input} type="number" min={1} max={90} value={a.days} onChange={e => setA({ ...a, days: Math.round(Number(e.target.value)) })}/></label>
        </div>
        <div className="flex flex-wrap gap-1.5">{[10, 20, 30, 50, 100].map(v => <button key={v} type="button" onClick={() => setA({ ...a, budget: v })} className={`rounded-full px-3 py-1 text-xs ${a.budget === v ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>{brl(v)}/dia</button>)}</div>
        <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">Total máximo: <b>{brl(total)}</b> em {a.days} dia(s). A Meta cobra no pagamento da conta de anúncios, e só depois que você ativar.</p>
      </>}

      {step === 4 && <>
        <legend className="text-base font-semibold text-slate-900">Monte o seu anúncio</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center text-xs ${image ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-500 hover:border-blue-400"}`}>
            <ImagePlus size={22}/>{image ? image.name : "Foto ou capa (JPG ou PNG, até 8 MB)"}<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={e => setImage(e.target.files?.[0] ?? null)}/></label>
          <label className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed p-4 text-center text-xs ${video ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-300 text-slate-500 hover:border-blue-400"}`}>
            <ImagePlus size={22}/>{video ? video.name : "Vídeo opcional (MP4, até 25 MB)"}<input type="file" accept="video/mp4" className="sr-only" onChange={e => setVideo(e.target.files?.[0] ?? null)}/></label>
        </div>
        <label className="block text-xs font-medium text-slate-600">Texto do anúncio {!a.messageTouched && <span className="font-normal text-blue-600">· sugerido pelo gestor, pode editar</span>}
          <textarea className={input} rows={5} maxLength={2200} value={message} onChange={e => setA({ ...a, message: e.target.value, messageTouched: true })}/></label>
        <label className="block text-xs font-medium text-slate-600">O anúncio fala de imóveis, vagas de emprego ou crédito?
          <select className={input} value={a.category} onChange={e => setA({ ...a, category: e.target.value })}>
            <option value="NONE">Não</option><option value="HOUSING">Sim, de imóveis</option><option value="EMPLOYMENT">Sim, de vagas de emprego</option><option value="CREDIT">Sim, de crédito ou financiamento</option></select>
          <span className="mt-1 block font-normal text-slate-400">A Meta exige essa informação; nesses casos ela limita idade e gênero do público.</span></label>
      </>}

      {step === 5 && <>
        <legend className="text-base font-semibold text-slate-900">Confira antes de criar</legend>
        <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
          {[["Objetivo", a.destination === "WHATSAPP" ? `Conversas no WhatsApp (${setup.numbers.find(n => n.phone_number_id === a.sender)?.display_phone ?? formatPhone(scanned.find(n => scannedKey + n.id === a.sender)?.phone ?? "")})` : a.destination === "LEAD_FORM" ? `Cadastros no formulário (${a.questions.map(q => questionLabels[q]).join(", ")}), direto para o CRM` : `Visitas em ${a.site}`],
            ["Anúncio de", subject], ["Onde", a.where === "city" && a.city ? `${a.city.name} e 25 km ao redor` : "Brasil inteiro"],
            ["Investimento", `${brl(a.budget)} por dia, ${a.days} dia(s), até ${brl(total)}`],
            ["Mídia", [image?.name, video?.name].filter(Boolean).join(" + ")], ["Texto", message]].map(([k, v]) =>
            <div key={k} className="grid grid-cols-[110px_1fr] gap-2 px-3 py-2"><dt className="text-slate-500">{k}</dt><dd className="whitespace-pre-wrap break-words text-slate-900">{v}</dd></div>)}
        </dl>
        <p className="flex items-start gap-2 text-xs text-emerald-700"><ShieldCheck size={15} className="shrink-0"/>A campanha nasce pausada e não gasta nada. Você ativa quando quiser. Criar não usa créditos de IA.</p>
      </>}
    </fieldset>

    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {finished ? <div role="status" className="space-y-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
      <p className="font-semibold">Campanha criada e pausada.</p>
      <p className="text-xs">Campanha {done.campaign?.id} · Anúncio {done.ad?.id}{done.form ? ` · Formulário ${done.form.id}` : ""}. Ela já aparece na aba Campanhas. Para começar a rodar, ligue o botão azul da campanha na tabela.</p>
    </div> : <div className="flex items-center justify-between gap-2">
      <button type="button" disabled={step === 0 || locked} onClick={() => setStep(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-40"><ArrowLeft size={15}/>Voltar</button>
      {step < 5 ? <button type="button" disabled={!canGo(step)} onClick={() => setStep(step + 1)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Continuar<ArrowRight size={15}/></button>
        : <button type="button" disabled={busy || uncertain} onClick={create} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{busy ? progress : Object.keys(done).length ? "Retomar criação" : "Criar campanha pausada"}</button>}
    </div>}
  </div>;
}

/** Scanned WhatsApp (not the official API): Meta needs it linked to the Page. Shows the steps and the code Meta sends to it. */
function LinkScannedNumber({ url, page, instance, phone }: { url: string; page: string; instance: string; phone: string }) {
  const [watching, setWatching] = useState(false), [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    if (!watching) return;
    const abort = new AbortController();
    const read = () => fetch(`${url}&view=whatsapp_code&instance=${encodeURIComponent(instance)}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.json()).then(d => { if (typeof d.code === "string") setCode(d.code); }).catch(() => {});
    void read();
    const timer = setInterval(read, 5000);
    const stop = setTimeout(() => setWatching(false), 15 * 60000);
    return () => { abort.abort(); clearInterval(timer); clearTimeout(stop); };
  }, [watching, url, instance]);
  return <div className="space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-slate-700">
    <p><b>WhatsApp dos agentes (sem API oficial).</b> Para receber anúncios, a Meta pede que este número esteja vinculado à sua Página do Facebook. Se já estiver, é só continuar.</p>
    <ol className="list-decimal space-y-0.5 pl-4">
      <li>Abra a sua Página na Meta → <b>Configurações</b> → <b>Contas vinculadas</b> → <b>WhatsApp</b>.</li>
      <li>Digite o número <b>{formatPhone(phone)}</b> e peça o código.</li>
      <li>O código chega neste WhatsApp e aparece aqui embaixo. Copie e confirme na Meta.</li>
    </ol>
    <div className="flex flex-wrap items-center gap-2">
      <a href={`https://www.facebook.com/${page}`} target="_blank" rel="noopener noreferrer" onClick={() => setWatching(true)} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">Vincular na Meta ↗</a>
      {!watching && !code && <button type="button" className="rounded-lg border border-emerald-300 px-3 py-1.5" onClick={() => setWatching(true)}>Mostrar o código aqui</button>}
      {watching && !code && <span className="text-slate-500">Esperando o código chegar no WhatsApp…</span>}
      {code && <span className="rounded-lg bg-white px-3 py-1.5 font-mono text-base font-bold tracking-widest text-emerald-800 ring-1 ring-emerald-200">{code}</span>}
    </div>
    <p className="text-[11px] text-slate-500">Sem a API oficial, a Meta conta as conversas iniciadas, mas não recebe as vendas de volta para otimizar a campanha.</p>
  </div>;
}
