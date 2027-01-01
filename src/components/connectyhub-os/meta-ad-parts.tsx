"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, ClipboardList, ExternalLink, Smartphone, Sparkles, Film, FolderOpen, Globe2, ImagePlus, Images, Loader2, MessageCircle, MessagesSquare, Phone, Plus, Search, Store, Upload, X, type LucideIcon } from "lucide-react";
import { FacebookBrandIcon, InstagramBrandIcon } from "@/components/marketing/brand-icons";
import { MAX_TEXT_OPTIONS, brl, ctaLabel, ctaOptions, moneyFromDigits, normalizeHttps, phoneE164, type AdDestination } from "@/lib/meta/ad-options";
import { PanelTabs } from "./panel-tabs";
import { AiAdImage } from "./meta-ai-image";

/* Pieces shared by "Criar campanha com IA", "Campanha assistida" and "Criar manual". */

export const adInput = "mt-1 block min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
const option = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;

export type AdSetup = {
  account: string; page: string; pageName?: string; pagePicture?: string;
  numbers: { phone_number_id: string; display_phone: string }[];
  scanned?: { id: string; phone: string; name: string }[];
  store?: { url: string; available: boolean };
  /** Whether the company's Instagram is connected (needed for Direct ads). */
  instagram?: boolean;
};
export type AdProduct = { id: string; title: string; image?: string | null; price?: string | null; url?: string };
export const scannedKey = "wi:";
export const formatPhone = (p: string) => p.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "+55 $1 $2-$3");

/* ---------- Money ---------- */

/** Daily budget typed like a cash register (R$ 30,00), never above the daily limit. */
export function MoneyInput({ label, value, onChange, hint }: { label: string; value: number; onChange: (v: number) => void; hint?: string }) {
  return <label className="block text-xs font-medium text-slate-600">{label}
    <input className={adInput} inputMode="numeric" value={brl(value)} onChange={e => onChange(moneyFromDigits(e.target.value))} onFocus={e => e.currentTarget.select()}/>
    {hint && <span className="mt-1 block font-normal text-slate-400">{hint}</span>}
  </label>;
}
/** Quick picks written in full ("R$ 30 por dia") so nobody reads "30 dias". */
export function BudgetChips({ value, onChange, options = [20, 30, 50, 100] }: { value: number; onChange: (v: number) => void; options?: number[] }) {
  return <div className="flex flex-wrap items-center gap-1.5"><span className="text-[11px] text-slate-500">Sugestões:</span>
    {options.map(v => <button key={v} type="button" onClick={() => onChange(v)} className={`rounded-full px-3 py-1 text-xs ${value === v ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>R$ {v} por dia</button>)}
  </div>;
}
export function BudgetTotal({ daily, days }: { daily: number; days: number }) {
  return <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{brl(daily)} por dia × {days} {days === 1 ? "dia" : "dias"} = <b>até {brl(daily * days)}</b> no total. A Meta cobra na forma de pagamento da conta de anúncios, só enquanto a campanha estiver ativa.</p>;
}

/* ---------- Address ---------- */

/** Accepts "minhaloja.com.br" and completes the https:// by itself. */
export function UrlInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const normalized = normalizeHttps(value);
  return <label className="block text-xs font-medium text-slate-600">{label}
    <input className={adInput} inputMode="url" placeholder="minhaloja.com.br" value={value} onChange={e => onChange(e.target.value)} onBlur={() => { if (normalized) onChange(normalized); }}/>
    <span className={`mt-1 block font-normal ${value && !normalized ? "text-rose-600" : "text-slate-400"}`}>{value && !normalized ? "Confira o endereço. Exemplo: minhaloja.com.br" : "Pode digitar só o endereço; o https:// entra sozinho."}</span>
  </label>;
}

/* ---------- Destination ---------- */

export type DestinationKind = "STORE" | "WHATSAPP" | "LEAD_FORM" | "EXTERNAL" | "MESSENGER" | "INSTAGRAM_DIRECT" | "PHONE_CALL" | "INSTANT_EXPERIENCE";
export const questionLabels = { FULL_NAME: "Nome", PHONE: "Telefone", EMAIL: "E-mail", CITY: "Cidade" } as const;
export type Question = keyof typeof questionLabels;
export type CustomQuestion = { label: string; options: string[] };
export type FormAfter = "whatsapp" | "site" | "team";
export type DestinationState = { kind: DestinationKind | ""; sender: string; site: string; questions: Question[]; privacy: string; custom?: CustomQuestion[]; higherIntent?: boolean;
  /** What the thank-you screen offers: chat on WhatsApp, open a sales page, or "our team will call you". */
  after?: FormAfter; afterUrl?: string; formTemplate?: string;
  /** Phone that receives the calls (call ads). */
  phone?: string;
  /** Published Instant Experience the ad opens (made in Meta's builder). */
  canvas?: string; canvasName?: string };
const afterTexts: Record<FormAfter, { title: string; body: string; button: string }> = {
  whatsapp: { title: "Recebemos seu cadastro!", body: "Toque no botão para falar agora com a gente no WhatsApp.", button: "Falar no WhatsApp" },
  site: { title: "Recebemos seu cadastro!", body: "Toque no botão para ver as condições e os detalhes.", button: "Ver agora" },
  team: { title: "Recebemos seu cadastro!", body: "Nossa equipe vai falar com você em breve pelo WhatsApp.", button: "Conhecer a empresa" },
};
/** Body of create_lead_form for the chosen questions and thank-you screen. */
export const leadFormFields = (d: DestinationState) => {
  const after = afterTexts[d.after ?? "team"], url = normalizeHttps(d.afterUrl ?? "");
  return { questions: d.questions, ...(d.custom?.length ? { custom_questions: d.custom } : {}), ...(d.higherIntent ? { higher_intent: true } : {}),
    ...(url ? { thank_you_url: url } : {}), thank_you_title: after.title, thank_you_body: after.body, thank_you_button: after.button };
};
/** WhatsApp link of the company's first connected number, for the thank-you button. */
export function whatsappLink(setup: AdSetup) {
  const phone = (setup.numbers[0]?.display_phone ?? setup.scanned?.[0]?.phone ?? "").replace(/\D/g, "");
  return phone.length >= 10 ? `https://wa.me/${phone}` : "";
}
export const adDestination = (kind: DestinationKind | ""): AdDestination =>
  kind === "WHATSAPP" || kind === "LEAD_FORM" || kind === "MESSENGER" || kind === "INSTAGRAM_DIRECT" || kind === "PHONE_CALL" || kind === "INSTANT_EXPERIENCE" ? kind : "WEBSITE";
export function initialDestination(setup: AdSetup, preferred?: DestinationKind | ""): DestinationState {
  const sender = setup.numbers[0]?.phone_number_id ?? (setup.scanned?.[0] ? scannedKey + setup.scanned[0].id : "");
  const kind = preferred || (setup.store?.available ? "STORE" : sender ? "WHATSAPP" : "LEAD_FORM");
  return { kind, sender, site: "", questions: ["FULL_NAME", "PHONE"], privacy: typeof window === "undefined" ? "" : window.location.origin + "/privacidade" };
}
/** Final ad link: the product page in the company's store (or the store home), or the external address. */
export function destinationLink(d: DestinationState, setup?: AdSetup, product?: AdProduct) {
  if (d.kind === "STORE") return product?.url ?? setup?.store?.url ?? "";
  if (d.kind === "EXTERNAL") return normalizeHttps(d.site);
  if (d.kind === "MESSENGER" && setup?.page) return "https://m.me/" + setup.page;
  if (d.kind === "PHONE_CALL") return phoneE164(d.phone ?? "") ? "tel:" + phoneE164(d.phone ?? "") : "";
  return "";
}
export function destinationReady(d: DestinationState, setup: AdSetup, pixelProblem?: string | null) {
  if (d.kind === "WHATSAPP") return Boolean(d.sender);
  if (d.kind === "LEAD_FORM") return d.questions.length > 0 && Boolean(normalizeHttps(d.privacy));
  if (d.kind === "STORE") return Boolean(setup.store?.available) && !pixelProblem;
  if (d.kind === "EXTERNAL") return Boolean(normalizeHttps(d.site)) && !pixelProblem;
  if (d.kind === "MESSENGER") return Boolean(setup.page);
  if (d.kind === "INSTAGRAM_DIRECT") return Boolean(setup.instagram);
  if (d.kind === "PHONE_CALL") return Boolean(phoneE164(d.phone ?? ""));
  if (d.kind === "INSTANT_EXPERIENCE") return Boolean(d.canvas);
  return false;
}
export function destinationSummary(d: DestinationState, setup: AdSetup, product?: AdProduct) {
  if (d.kind === "WHATSAPP") return `Conversas no WhatsApp (${setup.numbers.find(n => n.phone_number_id === d.sender)?.display_phone ?? formatPhone(setup.scanned?.find(n => scannedKey + n.id === d.sender)?.phone ?? "")})`;
  if (d.kind === "LEAD_FORM") return `Cadastros no formulário (${d.questions.map(q => questionLabels[q]).join(", ")}), direto para o CRM`;
  if (d.kind === "STORE") return `Sua loja ConnectyHub · ${destinationLink(d, setup, product)}`;
  if (d.kind === "MESSENGER") return "Conversas no Messenger da Página";
  if (d.kind === "INSTAGRAM_DIRECT") return "Conversas no Direct do Instagram";
  if (d.kind === "PHONE_CALL") return `Ligações para ${d.phone ?? ""}`;
  if (d.kind === "INSTANT_EXPERIENCE") return `Experiência instantânea "${d.canvasName ?? ""}"`;
  return `Página externa · ${destinationLink(d, setup, product)}`;
}
/** What the server needs to point the ad at the chosen destination (before a lead form exists). */
export function destinationTarget(d: DestinationState, setup: AdSetup, product?: AdProduct): Record<string, string> {
  if (d.kind === "WHATSAPP") return d.sender.startsWith(scannedKey) ? { whatsapp_instance_id: d.sender.slice(scannedKey.length) } : { connection_id: d.sender };
  if (d.kind === "LEAD_FORM" || d.kind === "MESSENGER" || d.kind === "INSTAGRAM_DIRECT") return {};
  if (d.kind === "PHONE_CALL") return { phone: phoneE164(d.phone ?? "") };
  if (d.kind === "INSTANT_EXPERIENCE") return { canvas_id: d.canvas ?? "" };
  return { link: destinationLink(d, setup, product) };
}

export function DestinationPicker({ setup, value, onChange, url, pixelProblem, onOpenPixel, recommended, product, extended }: {
  setup: AdSetup; value: DestinationState; onChange: (d: DestinationState) => void; url: string;
  pixelProblem?: string | null; onOpenPixel?: () => void; recommended?: AdDestination | null; product?: AdProduct;
  /** Also offers Messenger, Instagram Direct and phone calls (manual creation). */
  extended?: boolean;
}) {
  const [warnExternal, setWarnExternal] = useState(false);
  const scanned = setup.scanned ?? [];
  const store = setup.store;
  const set = (patch: Partial<DestinationState>) => onChange({ ...value, ...patch });
  const badge = (on: boolean) => on ? <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 align-middle text-[10px] font-semibold text-blue-700">Recomendado para o ramo</span> : null;
  const pixelNote = pixelProblem ? <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{pixelProblem} Sem o Pixel medindo, a Meta não deixa anunciar para página. WhatsApp e formulário funcionam sem ele. {onOpenPixel && <button type="button" className="font-semibold underline" onClick={onOpenPixel}>Abrir Medição e pixel</button>}</p> : null;

  return <div className="space-y-3">
    <button type="button" disabled={!store?.available} onClick={() => set({ kind: "STORE" })} className={option(value.kind === "STORE")}>
      <Store className="mt-0.5 text-blue-600" size={20}/><span><b className="block text-sm">Minha loja ConnectyHub{badge(recommended === "WEBSITE")}</b>
        <span className="text-xs text-slate-500">{store?.available ? "A pessoa cai direto na página do produto da sua loja. O Pixel mede visitas, carrinho e compras, e os dados ficam no seu CRM." : "Sua loja ainda não está publicada. Ative em Página da loja para usar esta opção."}</span></span></button>
    {value.kind === "STORE" && (pixelNote ?? <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">Endereço do anúncio: <b className="break-all">{destinationLink(value, setup, product)}</b>{product ? "" : ". Ao escolher um produto, o anúncio leva direto à página dele."}</p>)}

    <button type="button" disabled={!setup.numbers.length && !scanned.length} onClick={() => set({ kind: "WHATSAPP", sender: value.sender || (setup.numbers[0]?.phone_number_id ?? (scanned[0] ? scannedKey + scanned[0].id : "")) })} className={option(value.kind === "WHATSAPP")}>
      <MessageCircle className="mt-0.5 text-emerald-600" size={20}/><span><b className="block text-sm">Chamar no WhatsApp{badge(recommended === "WHATSAPP")}</b>
        <span className="text-xs text-slate-500">{setup.numbers.length || scanned.length ? "A conversa chega no WhatsApp da empresa e o seu atendente recebe." : "Conecte um WhatsApp em Atendimento para usar esta opção."}</span></span></button>
    {value.kind === "WHATSAPP" && setup.numbers.length + scanned.length > 0 && <label className="block text-xs font-medium text-slate-600">Número que vai receber as conversas<select className={adInput} value={value.sender} onChange={e => set({ sender: e.target.value })}>
      {setup.numbers.map(n => <option key={n.phone_number_id} value={n.phone_number_id}>{n.display_phone} · API oficial</option>)}
      {scanned.map(n => <option key={n.id} value={scannedKey + n.id}>{formatPhone(n.phone)}{n.name ? ` · ${n.name}` : ""} · WhatsApp dos agentes</option>)}</select>
      <span className="mt-1 block font-normal text-slate-400">Número coexistente (o mesmo do app WhatsApp Business ligado à API) aparece como API oficial.</span></label>}
    {value.kind === "WHATSAPP" && value.sender.startsWith(scannedKey) && <LinkScannedNumber url={url} page={setup.page} instance={value.sender.slice(scannedKey.length)} phone={scanned.find(n => scannedKey + n.id === value.sender)?.phone ?? ""}/>}

    <button type="button" onClick={() => set({ kind: "LEAD_FORM" })} className={option(value.kind === "LEAD_FORM")}>
      <ClipboardList className="mt-0.5 text-violet-600" size={20}/><span><b className="block text-sm">Deixar o contato num formulário{badge(recommended === "LEAD_FORM")}</b>
        <span className="text-xs text-slate-500">A pessoa preenche sem sair do Facebook ou do Instagram, e o cadastro chega no CRM.</span></span></button>
    {value.kind === "LEAD_FORM" && <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/50 p-3">
      <p className="text-xs font-medium text-slate-600">O que perguntar</p>
      <div className="flex flex-wrap gap-1.5">{(Object.keys(questionLabels) as Question[]).map(q => <button key={q} type="button" aria-pressed={value.questions.includes(q)} onClick={() => set({ questions: value.questions.includes(q) ? value.questions.filter(x => x !== q) : [...value.questions, q] })} className={`rounded-full px-3 py-1 text-xs ${value.questions.includes(q) ? "bg-blue-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{questionLabels[q]}</button>)}</div>
      <FormTemplatePicker url={url} value={value.formTemplate ?? ""} onPick={t => set({ formTemplate: t.id, questions: t.questions, custom: t.custom_questions, higherIntent: t.higher_intent, after: t.after_action,
        afterUrl: t.after_action === "whatsapp" ? (t.after_url || whatsappLink(setup)) : t.after_action === "site" ? (t.after_url ?? "") : (setup.store?.url ?? "") })}/>
      <CustomQuestions value={value.custom ?? []} onChange={custom => set({ custom })}/>
      <div><p className="text-xs font-medium text-slate-600">Depois que a pessoa enviar</p>
        <div className="mt-1 flex flex-wrap gap-1.5">{([["whatsapp", "Chamar no WhatsApp"], ["site", "Abrir página de vendas"], ["team", "Nossa equipe chama"]] as const).map(([k, l]) =>
          <button key={k} type="button" aria-pressed={(value.after ?? "team") === k} onClick={() => set({ after: k, afterUrl: k === "whatsapp" ? whatsappLink(setup) : k === "team" ? (setup.store?.url ?? "") : (value.after === "site" ? value.afterUrl : setup.store?.url ?? "") })}
            className={`rounded-full px-3 py-1 text-xs ${(value.after ?? "team") === k ? "bg-blue-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{l}</button>)}</div>
        <p className="mt-1 text-[11px] text-slate-500">{(value.after ?? "team") === "whatsapp" ? "A tela de agradecimento mostra o botão \"Falar no WhatsApp\". O cadastro também chega no CRM." : (value.after ?? "team") === "site" ? "A tela de agradecimento leva para a página que você escolher (ex.: produto na loja)." : "A tela avisa que a equipe vai chamar. O cadastro chega no CRM como lead novo para o atendimento retornar."}</p>
        {(value.after ?? "team") === "site" && <UrlInput label="Página que abre depois" value={value.afterUrl ?? ""} onChange={afterUrl => set({ afterUrl })}/>}
        {(value.after ?? "team") === "whatsapp" && !value.afterUrl && <p className="text-[11px] text-amber-800">Conecte um WhatsApp em Atendimento para o botão funcionar.</p>}
      </div>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={Boolean(value.higherIntent)} onChange={e => set({ higherIntent: e.target.checked })}/>
        <span><b>Mais qualidade</b>: a pessoa revisa os dados e confirma antes de enviar. Chegam menos cadastros, porém mais interessados.</span></label>
      <UrlInput label="Link da política de privacidade da empresa" value={value.privacy} onChange={privacy => set({ privacy })}/>
      <p className="text-[11px] text-slate-400">A Meta exige esse link no formulário. Troque pelo da sua empresa, se tiver um.</p>
    </div>}

    {extended && <>
      <button type="button" onClick={() => set({ kind: "MESSENGER" })} className={option(value.kind === "MESSENGER")}>
        <FacebookBrandIcon size={20} className="mt-0.5 shrink-0"/><span><b className="block text-sm">Chamar no Messenger</b>
          <span className="text-xs text-slate-500">A pessoa manda mensagem para a Página do Facebook. A conversa chega em Atendimento.</span></span></button>
      <button type="button" disabled={!setup.instagram} onClick={() => set({ kind: "INSTAGRAM_DIRECT" })} className={option(value.kind === "INSTAGRAM_DIRECT")}>
        <InstagramBrandIcon size={20} className="mt-0.5 shrink-0"/><span><b className="block text-sm">Chamar no Direct do Instagram</b>
          <span className="text-xs text-slate-500">{setup.instagram ? "A pessoa manda mensagem no Direct do Instagram da empresa." : "Conecte o Instagram da empresa em Contas conectadas para usar este destino."}</span></span></button>
      <button type="button" onClick={() => set({ kind: "PHONE_CALL" })} className={option(value.kind === "PHONE_CALL")}>
        <Phone className="mt-0.5 text-sky-600" size={20}/><span><b className="block text-sm">Receber ligações</b>
          <span className="text-xs text-slate-500">O botão &quot;Ligar agora&quot; liga direto para o seu telefone. Bom para atendimento rápido.</span></span></button>
      {value.kind === "PHONE_CALL" && <label className="block text-xs font-medium text-slate-600">Telefone que vai atender<input className={adInput} inputMode="tel" placeholder="(11) 99999-9999" value={value.phone ?? ""} onChange={e => set({ phone: e.target.value })}/>
        <span className={`mt-1 block font-normal ${value.phone && !phoneE164(value.phone) ? "text-rose-600" : "text-slate-400"}`}>{value.phone && !phoneE164(value.phone) ? "Confira o número com DDD." : "Com DDD. Deixe alguém atendendo no horário do anúncio."}</span></label>}
      <button type="button" onClick={() => set({ kind: "INSTANT_EXPERIENCE" })} className={option(value.kind === "INSTANT_EXPERIENCE")}>
        <Smartphone className="mt-0.5 text-indigo-600" size={20}/><span><b className="block text-sm">Experiência instantânea</b>
          <span className="text-xs text-slate-500">Uma página em tela cheia que abre rápido dentro do Facebook e do Instagram, com fotos, vídeos e botões.</span></span></button>
      {value.kind === "INSTANT_EXPERIENCE" && <CanvasPicker url={url} value={value.canvas ?? ""} onChange={(canvas, canvasName) => set({ canvas, canvasName })}/>}
    </>}

    <button type="button" onClick={() => value.kind === "EXTERNAL" ? undefined : setWarnExternal(true)} className={option(value.kind === "EXTERNAL")}>
      <Globe2 className="mt-0.5 text-slate-500" size={20}/><span><b className="block text-sm">Página externa</b>
        <span className="text-xs text-slate-500">Outro site, fora da ConnectyHub. A medição fica limitada.</span></span></button>
    {value.kind === "EXTERNAL" && <>{pixelNote}<UrlInput label="Endereço da página externa" value={value.site} onChange={site => set({ site })}/></>}

    {warnExternal && <div role="dialog" aria-modal="true" aria-labelledby="external-title" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setWarnExternal(false)}>
      <div className="max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
        <h3 id="external-title" className="flex items-center gap-2 font-semibold text-slate-900"><AlertTriangle size={18} className="text-amber-500"/>Levar para uma página externa?</h3>
        <p className="text-sm text-slate-700"><b>O que é o Pixel:</b> um código da Meta que já está instalado na sua loja ConnectyHub. Ele avisa a Meta quem visitou, viu um produto, colocou no carrinho e comprou.</p>
        <p className="text-sm text-slate-700">Com isso a Meta aprende a mostrar o anúncio para quem compra, você pode anunciar de novo para quem visitou (remarketing), e os dados chegam ao seu CRM.</p>
        <p className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Numa página externa o nosso Pixel não está instalado. A Meta deixa de ver o que a pessoa faz lá, a campanha aprende menos e esses dados não chegam ao seu painel.</p>
        <div className="flex flex-col gap-2 sm:flex-row-reverse">
          {store?.available && <button type="button" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white" onClick={() => { set({ kind: "STORE" }); setWarnExternal(false); }}>Usar minha loja ConnectyHub</button>}
          <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700" onClick={() => { set({ kind: "EXTERNAL" }); setWarnExternal(false); }}>Entendi, usar página externa</button>
        </div>
      </div>
    </div>}
  </div>;
}

/** Questions of the business itself, with answer options (up to 6). */
export function CustomQuestions({ value, onChange }: { value: CustomQuestion[]; onChange: (v: CustomQuestion[]) => void }) {
  const [label, setLabel] = useState(""), [options, setOptions] = useState("");
  const add = () => { if (!label.trim() || value.length >= 6) return; onChange([...value, { label: label.trim().slice(0, 80), options: options.split(",").map(o => o.trim()).filter(Boolean).slice(0, 10) }]); setLabel(""); setOptions(""); };
  return <div className="space-y-1.5">
    <p className="text-xs font-medium text-slate-600">Perguntas do seu negócio (opcional)</p>
    {value.map((q, i) => <div key={i} className="flex items-start justify-between gap-2 rounded-lg bg-white px-2 py-1.5 text-xs ring-1 ring-slate-200">
      <span><b>{q.label}</b>{q.options.length ? <span className="text-slate-500"> · {q.options.join(" / ")}</span> : <span className="text-slate-400"> · resposta livre</span>}</span>
      <button type="button" aria-label={"Tirar " + q.label} onClick={() => onChange(value.filter((_, n) => n !== i))} className="text-slate-400 hover:text-rose-600">×</button></div>)}
    {value.length < 6 && <div className="grid gap-1.5 sm:grid-cols-[1fr_1fr_auto]">
      <input className={adInput} placeholder="Ex.: Qual a sua renda?" value={label} maxLength={80} onChange={e => setLabel(e.target.value)}/>
      <input className={adInput} placeholder="Opções, separadas por vírgula (opcional)" value={options} onChange={e => setOptions(e.target.value)}/>
      <button type="button" onClick={add} className="mt-1 rounded-lg border border-blue-300 bg-white px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50">Adicionar</button></div>}
  </div>;
}

/** Scanned WhatsApp (not the official API): Meta needs it linked to the Page. Shows the steps and the code Meta sends to it. */
export function LinkScannedNumber({ url, page, instance, phone }: { url: string; page: string; instance: string; phone: string }) {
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

/* ---------- Gallery ---------- */

export type GalleryMedia = { id: string; fileName: string; contentType: string; storageUrl: string; source?: string | null };
type SocialPost = { id: string; caption: string; timestamp: string; media: { type: "image" | "video"; url: string | null; thumbnail: string | null }[] };
/** "mixed": photos and videos together, for the flexible format. */
export type GalleryMode = "image" | "video" | "carousel" | "mixed";
const isVideoMedia = (m: GalleryMedia) => m.contentType.startsWith("video/");
type GallerySource = "library" | "instagram" | "facebook" | "upload" | "ai";
const postsPerView = 15;

/**
 * The company's whole media: library (uploads, AI images, imported posts), its Instagram and Facebook posts
 * (carousels included) and files from the computer. Every choice ends as a library item.
 */
export function MediaGallery({ companyId, mode, picked, onChange, limit }: { companyId?: string; mode: GalleryMode; picked: GalleryMedia[]; onChange: (m: GalleryMedia[]) => void; /** More than one of a single kind. */ limit?: number }) {
  const max = limit ?? (mode === "carousel" || mode === "mixed" ? 10 : 1);
  const query = (params: Record<string, string>) => `/api/dashboard/meta-ads-gallery?${new URLSearchParams({ ...(companyId ? { companyId } : {}), ...params })}`;
  const [source, setSource] = useState<GallerySource>("library");
  const [typed, setTyped] = useState(""), [search, setSearch] = useState("");
  const [library, setLibrary] = useState<GalleryMedia[]>([]), [page, setPage] = useState(0), [more, setMore] = useState(false), [loadedPage, setLoadedPage] = useState("");
  const [posts, setPosts] = useState<Record<string, { items: SocialPost[]; after: string | null; scanned: number; notice?: string }>>({});
  const [busy, setBusy] = useState(""), [error, setError] = useState("");
  const [importing, setImporting] = useState(""), [showAll, setShowAll] = useState(false), [wanted, setWanted] = useState(postsPerView);
  const type = mode === "mixed" ? "" : mode === "video" ? "video" : "image";

  useEffect(() => {
    const t = setTimeout(() => { setSearch(typed.trim()); setPage(0); setWanted(postsPerView); }, 400);
    return () => clearTimeout(t);
  }, [typed]);
  const pageKey = `${search}|${page}`, reading = loadedPage !== pageKey;
  useEffect(() => {
    const abort = new AbortController();
    fetch(query({ page: String(page), ...(type ? { type } : {}), ...(search ? { q: search } : {}) }), { cache: "no-store", signal: abort.signal }).then(async r => {
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Biblioteca indisponível.");
      setLibrary(v => page === 0 ? d.media : [...v, ...d.media.filter((m: GalleryMedia) => !v.some(x => x.id === m.id))]); setMore(Boolean(d.more)); setLoadedPage(pageKey);
    }).catch(e => { if (!abort.signal.aborted) { setError(e instanceof Error ? e.message : "Biblioteca indisponível."); setMore(false); setLoadedPage(pageKey); } });
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- query only changes with the company.
  }, [pageKey, companyId, type]);
  // Posts of the network that fit the format and the search. Keeps reading by itself until it fills the view or ends.
  const network = source === "instagram" || source === "facebook" ? source : null;
  const kind = showAll || mode === "mixed" ? "" : mode, feedKey = `${network}|${kind}|${search}`, feed = network ? posts[feedKey] : undefined;
  const hunting = Boolean(network) && (!feed || (feed.after !== null && feed.items.length < wanted)), cursor = feed?.after ?? "", readSoFar = feed?.scanned ?? 0;
  useEffect(() => {
    if (!hunting || !network) return;
    const abort = new AbortController();
    fetch(query({ source: network, ...(kind ? { kind } : {}), ...(search ? { q: search } : {}), ...(cursor ? { after: cursor } : {}) }), { cache: "no-store", signal: abort.signal }).then(r => r.json())
      .then(d => setPosts(p => { const old = p[feedKey]?.items ?? [], fresh = (Array.isArray(d.posts) ? d.posts : []) as SocialPost[];
        return { ...p, [feedKey]: { items: [...old, ...fresh.filter(x => !old.some(o => o.id === x.id))], after: d.after && d.after !== cursor ? d.after : null, scanned: readSoFar + (Number(d.scanned) || 0), notice: d.notice ?? d.error } }; }))
      .catch(() => { if (!abort.signal.aborted) setPosts(p => ({ ...p, [feedKey]: { items: p[feedKey]?.items ?? [], after: null, scanned: readSoFar, notice: "Não foi possível ler as publicações agora." } })); });
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one request per page of the network.
  }, [hunting, feedKey, cursor, companyId]);

  const fits = (m: GalleryMedia) => mode === "mixed" ? true : mode === "video" ? isVideoMedia(m) : !isVideoMedia(m);
  const shown = library.filter(fits);
  function choose(items: GalleryMedia[]) {
    const usable = items.filter(fits);
    if (!usable.length) { setError(mode === "video" ? "Esta publicação não tem vídeo." : "Esta publicação não tem foto."); return; }
    onChange(max === 1 ? usable.slice(0, 1) : [...picked.filter(p => !usable.some(u => u.id === p.id)), ...usable].slice(0, max));
  }
  function toggle(m: GalleryMedia) {
    const on = picked.some(p => p.id === m.id);
    onChange(on ? picked.filter(p => p.id !== m.id) : max === 1 ? [m] : picked.length >= max ? picked : [...picked, m]);
  }
  async function importPost(network: "instagram" | "facebook", post: SocialPost) {
    setBusy("Copiando a publicação para a sua biblioteca…"); setImporting(post.id); setError("");
    try {
      const r = await fetch(query({}), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ network, postId: post.id }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível usar esta publicação.");
      setLibrary(v => [...d.media.filter((m: GalleryMedia) => !v.some(x => x.id === m.id)), ...v]);
      choose(d.media);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível usar esta publicação."); } finally { setBusy(""); setImporting(""); }
  }
  async function upload(files: File[]) {
    if (!files.length) return;
    if (files.some(f => mode === "mixed" ? !/^(image\/(jpeg|png|webp)|video\/mp4)$/.test(f.type) : mode === "video" ? f.type !== "video/mp4" : !/^image\/(jpeg|png|webp)$/.test(f.type))) { setError(mode === "video" ? "Envie um vídeo MP4." : "Envie imagens JPG, PNG ou WEBP."); return; }
    setBusy("Enviando…"); setError("");
    try {
      const added: GalleryMedia[] = [];
      for (const file of files.slice(0, max)) {
        const form = new FormData(); form.set("file", file);
        const r = await fetch(`/api/dashboard/meta-organic/media${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`, { method: "POST", body: form });
        const d = await r.json(); if (!r.ok) throw Error(d.error || "Envio falhou.");
        added.push({ id: d.media.id, fileName: d.media.fileName, contentType: d.media.contentType, storageUrl: d.media.storageUrl });
      }
      setLibrary(v => [...added, ...v]); choose(added); setSource("library");
    } catch (e) { setError(e instanceof Error ? e.message : "Envio falhou."); } finally { setBusy(""); }
  }

  const tile = (on: boolean) => `relative aspect-square overflow-hidden rounded-lg border-2 bg-slate-100 ${on ? "border-blue-600" : "border-transparent hover:border-blue-200"}`;
  // Each format shows only the posts that fit it: carousels for a carousel, videos for a video, single photos for a photo.
  const postKind = (post: SocialPost) => post.media.length > 1 ? "carousel" : post.media[0]?.type === "video" ? "video" : "image";
  const kindName = { carousel: "carrosséis", video: "vídeos", image: "fotos", mixed: "fotos e vídeos" } as const;
  return <div className="space-y-2">
    <PanelTabs variant="sub" label="Origem do material" value={source} onChange={v => { setSource(v); setError(""); }} items={[
      { id: "library", label: "Biblioteca", icon: FolderOpen, iconColor: "#2563EB" }, { id: "instagram", label: "Instagram", icon: InstagramBrandIcon as unknown as LucideIcon },
      { id: "facebook", label: "Facebook", icon: FacebookBrandIcon as unknown as LucideIcon }, { id: "upload", label: "Enviar do computador", icon: Upload, iconColor: "#059669" }, { id: "ai", label: "Criar com IA", icon: Sparkles, iconColor: "#7C3AED", hidden: mode === "video" }]}/>
    {source === "ai" && <AiAdImage companyId={companyId} onCreated={m => { setLibrary(v => [m, ...v]); choose([m]); setSource("library"); }}/>}
    {(source === "library" || network) && <label className="relative block"><span className="sr-only">Pesquisar</span><Search size={15} className="absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400"/>
      <input className={`${adInput} pl-9`} placeholder={network ? "Pesquisar pela legenda da publicação" : "Pesquisar pelo nome do arquivo ou legenda"} value={typed} onChange={e => setTyped(e.target.value)}/></label>}
    {source === "library" && (shown.length ? <div className="grid max-h-96 grid-cols-3 gap-2 overflow-auto sm:grid-cols-5">{shown.map(m => { const on = picked.some(p => p.id === m.id); return <button key={m.id} type="button" onClick={() => toggle(m)} className={tile(on)} title={m.fileName}>
        <Thumb url={m.storageUrl} video={isVideoMedia(m)} alt={m.fileName}/><Caption text={m.fileName}/>
        {m.source && <span className="absolute left-1 top-1 rounded bg-slate-900/70 px-1 text-[9px] font-semibold capitalize text-white">{m.source}</span>}
        {on && <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white">{max > 1 ? picked.findIndex(p => p.id === m.id) + 1 : <Check size={12}/>}</span>}</button>; })}
        {more && !reading && <EndOfList key={page} onReach={() => setPage(page + 1)}/>}</div>
      : reading ? <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando a biblioteca…</p>
      : <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{search ? `Nada com “${search}” na biblioteca. Tente outra palavra ou procure no Instagram e no Facebook.` : `A biblioteca ainda não tem ${mode === "video" ? "vídeos" : "imagens"}. Use uma publicação do Instagram ou do Facebook, ou envie do computador.`}</p>)}
    {network && <>
      <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">{showAll ? "Mostrando todas as publicações." : `Mostrando só ${kindName[mode]} do ${network === "instagram" ? "Instagram" : "Facebook"}.`}
        {mode !== "mixed" && <button type="button" className="font-semibold text-blue-700 underline" onClick={() => { setShowAll(v => !v); setWanted(postsPerView); }}>{showAll ? `Só ${kindName[mode]}` : "Ver todas"}</button>}</p>
      {feed && feed.items.length > 0 && <div className="grid max-h-96 grid-cols-3 gap-2 overflow-auto sm:grid-cols-5">{feed.items.map(post => { const first = post.media[0]; const shape = postKind(post);
        return <button key={post.id} type="button" disabled={Boolean(busy)} onClick={() => importPost(network, post)} className={`${tile(importing === post.id)} disabled:cursor-wait`} title={post.caption || "Publicação"}>
          <Thumb url={first?.thumbnail || first?.url || ""} video={first?.type === "video" && !first.thumbnail} alt={post.caption}/><Caption text={post.caption}/>
          <span className="absolute left-1 top-1 flex items-center gap-0.5 rounded bg-slate-900/70 px-1 text-[9px] font-semibold text-white">{shape === "carousel" ? <><Images size={10}/>{post.media.length}</> : shape === "video" ? <><Film size={10}/>Vídeo</> : <><ImagePlus size={10}/>Foto</>}</span>
          {importing === post.id && <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/80 text-[11px] font-semibold text-blue-800"><Loader2 size={18} className="animate-spin"/>Copiando…</span>}
        </button>; })}
        {feed.after !== null && !hunting && <EndOfList key={feed.items.length} onReach={() => setWanted(feed.items.length + postsPerView)}/>}</div>}
      {hunting ? <p role="status" className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin"/>{readSoFar ? `Procurando… ${readSoFar} publicações vistas` : "Carregando as publicações…"}</p>
        : !feed?.items.length ? <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{feed?.notice ?? (search ? `Nenhuma publicação com “${search}” na legenda.` : `Nenhuma publicação com ${kindName[mode]} neste perfil.`)}</p>
        : <p className="text-[11px] text-slate-500">Ao escolher, a publicação é copiada para a sua biblioteca{mode === "carousel" ? " e as fotos do carrossel entram todas de uma vez" : ""}.</p>}
    </>}
    {source === "upload" && <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 p-5 text-center text-xs text-slate-500 hover:border-blue-400"><Upload size={22}/>{mode === "video" ? max > 1 ? "Vídeos MP4, de preferência em pé" : "Um vídeo MP4" : mode === "mixed" ? "De 2 a 10 fotos ou vídeos MP4" : mode === "carousel" ? "De 2 a 10 imagens JPG ou PNG" : "Uma imagem JPG ou PNG, até 8 MB"}
      <input type="file" className="sr-only" multiple={max > 1} accept={mode === "mixed" ? "image/jpeg,image/png,image/webp,video/mp4" : mode === "video" ? "video/mp4" : "image/jpeg,image/png,image/webp"} onChange={e => { void upload(Array.from(e.target.files ?? [])); e.target.value = ""; }}/></label>}
    {busy && <p role="status" className="flex items-center gap-2 text-xs text-blue-800"><Loader2 size={14} className="animate-spin"/>{busy}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    <p className="text-xs text-slate-500">{mode === "mixed" ? `${picked.length} de até 10 fotos e vídeos escolhidos (mínimo 2).` : mode === "carousel" ? `${picked.length} de até 10 imagens escolhidas (mínimo 2). A ordem dos números é a ordem do carrossel.` : limit ? `${picked.length} de até ${limit} escolhidos.` : picked.length ? "Material escolhido." : "Escolha o material."}</p>
  </div>;
}
/** First words of the caption or the file name, to tell one tile from another. */
function Caption({ text }: { text: string }) {
  return text ? <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-slate-900/85 to-slate-900/20 px-1.5 pb-1 pt-3 text-left text-[10px] text-white">{text}</span> : null;
}
/** Loads the next part when the person reaches the end of the list. */
function EndOfList({ onReach }: { onReach: () => void }) {
  const spot = useRef<HTMLSpanElement>(null), reach = useRef(onReach);
  useEffect(() => { reach.current = onReach; });
  useEffect(() => {
    if (!spot.current) return;
    const seen = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { seen.disconnect(); reach.current(); } }, { rootMargin: "160px" });
    seen.observe(spot.current);
    return () => seen.disconnect();
  }, []);
  return <span ref={spot} role="status" className="col-span-full flex items-center gap-2 py-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando mais…</span>;
}
function Thumb({ url, video, alt }: { url: string; video: boolean; alt: string }) {
  if (!url) return <span className="flex size-full items-center justify-center text-slate-400"><ImagePlus size={18}/></span>;
  if (video) return <video src={url} muted preload="metadata" className="size-full object-cover"/>;
  // eslint-disable-next-line @next/next/no-img-element -- company media from storage or the Meta CDN
  return <img src={url} alt={alt} loading="lazy" className="size-full object-cover"/>;
}

/* ---------- Phone preview ---------- */

/** How the ad looks in the feed, updated as the person fills the steps. */
/** Colored tile of each ad format: photo, video and carousel each with its own color. */
const formatTones: Record<string, string> = { image: "bg-sky-100 text-sky-700", photo: "bg-sky-100 text-sky-700", video: "bg-rose-100 text-rose-600", carousel: "bg-amber-100 text-amber-700" };
export function FormatIcon({ id, icon: Icon }: { id: string; icon: LucideIcon }) {
  return <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${formatTones[id] ?? "bg-blue-100 text-blue-700"}`}><Icon size={18}/></span>;
}
/** The Page's profile photo, as Meta shows it on the ad; the initial when there is none. */
export function BrandAvatar({ name, image, className = "size-8" }: { name?: string; image?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- the Page photo comes from Meta's CDN
  return image ? <img src={image} alt="" className={`${className} shrink-0 rounded-full border border-slate-200 object-cover`}/>
    : <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-500 text-xs font-bold text-white`}>{(name || "S").slice(0, 1).toUpperCase()}</span>;
}
/**
 * The ad as Meta draws it in the Ads Manager preview (no device frame): the Facebook feed post or the Instagram
 * feed post, with Meta's own type, greys and action rows. Used until Meta renders the real preview.
 */
export function AdPhonePreview({ brand, brandImage, text, media, headline, description, destination, cta, productImage, productTitle, link }: {
  brand?: string; brandImage?: string; text: string; media: GalleryMedia[]; headline?: string; description?: string; destination: AdDestination; cta?: string | null;
  productImage?: string | null; productTitle?: string; link?: string;
}) {
  const [slide, setSlide] = useState(0), [network, setNetwork] = useState<"facebook" | "instagram">("facebook");
  const current = media[Math.min(slide, Math.max(0, media.length - 1))];
  const host = (() => { try { return link ? new URL(link).hostname.replace(/^www\./, "").toUpperCase() : ""; } catch { return ""; } })();
  const name = brand || "Sua página", button = ctaLabel(destination, cta);
  const title = headline || productTitle || (destination === "WHATSAPP" ? "Fale com a gente no WhatsApp" : destination === "LEAD_FORM" ? "Cadastre-se" : "Título do anúncio");
  const font = { fontFamily: "Helvetica, Arial, system-ui, -apple-system, 'Segoe UI', sans-serif" };
  const picture = <div className={`relative bg-[#F0F2F5] ${network === "instagram" ? "aspect-[4/5]" : "aspect-square"}`}>
    {current ? <Thumb url={current.storageUrl} video={isVideoMedia(current)} alt="Prévia"/>
      : productImage ? <>
        {/* eslint-disable-next-line @next/next/no-img-element -- product photo from the company's catalog */}
        <img src={productImage} alt={productTitle ?? "Produto"} className="size-full object-cover"/></>
      : <span className="flex size-full flex-col items-center justify-center gap-1.5 text-[#65676B]"><ImagePlus size={22} strokeWidth={1.5}/><span className="text-[11px]">Sua foto ou vídeo</span></span>}
    {media.length > 1 && <>
      <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">{slide + 1}/{media.length}</span>
      <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1">{media.map((m, i) => <button key={m.id} type="button" aria-label={`Imagem ${i + 1}`} onClick={() => setSlide(i)} className={`size-1.5 rounded-full ${i === slide ? "bg-[#0866FF]" : "bg-white/80"}`}/>)}</div></>}
  </div>;
  const dots = <svg viewBox="0 0 20 20" className="size-4 fill-current" aria-hidden><circle cx="4" cy="10" r="1.8"/><circle cx="10" cy="10" r="1.8"/><circle cx="16" cy="10" r="1.8"/></svg>;
  return <div className="mx-auto w-full max-w-[320px] space-y-2">
    <div role="tablist" aria-label="Rede da prévia" className="flex gap-1 rounded-lg bg-[#F0F2F5] p-0.5">{(["facebook", "instagram"] as const).map(n =>
      <button key={n} type="button" role="tab" aria-selected={network === n} onClick={() => setNetwork(n)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1 text-[11px] font-semibold ${network === n ? "bg-white text-[#050505] shadow-sm" : "text-[#65676B]"}`}>
        {n === "facebook" ? <FacebookBrandIcon size={13}/> : <InstagramBrandIcon size={13}/>}{n === "facebook" ? "Feed do Facebook" : "Feed do Instagram"}</button>)}</div>
    <div className="overflow-hidden rounded-lg border border-[#DADDE1] bg-white text-[#050505] shadow-[0_1px_2px_rgba(0,0,0,0.12)]" style={font}>
      {network === "facebook" ? <>
        <div className="flex items-start gap-2 px-3 pb-2 pt-3"><BrandAvatar name={brand} image={brandImage} className="size-9"/>
          <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-[13px] font-semibold">{name}</b>
            <span className="flex items-center gap-1 text-[11px] text-[#65676B]">Patrocinado · <Globe2 size={10}/></span></span>
          <span className="flex items-center gap-2 text-[#65676B]">{dots}<X size={16}/></span></div>
        <p className="line-clamp-4 whitespace-pre-wrap px-3 pb-2.5 text-[13px] leading-[1.35]">{text || <span className="text-[#65676B]">O texto principal do anúncio aparece aqui.</span>}</p>
        {picture}
        <div className="flex items-center justify-between gap-3 bg-[#F0F2F5] px-3 py-2.5">
          <span className="min-w-0 leading-tight">{host && <span className="block truncate text-[11px] uppercase text-[#65676B]">{host}</span>}
            <b className="block truncate text-[14px] font-semibold">{title}</b>{description && <span className="block truncate text-[12px] text-[#65676B]">{description}</span>}</span>
          <span className="shrink-0 rounded-md bg-[#E4E6EB] px-3 py-1.5 text-[13px] font-semibold">{button}</span>
        </div>
        <div className="mx-3 flex items-center justify-around border-t border-[#CED0D4] py-1 text-[12px] font-semibold text-[#65676B]">
          {[["M2 10h3v8H2zM7 18h8.5a2 2 0 0 0 2-1.6l1-5A2 2 0 0 0 16.5 9H12l.7-3.4A1.6 1.6 0 0 0 9.9 4.2L7 9z", "Curtir"], ["M10 3c4.4 0 8 3 8 6.8s-3.6 6.8-8 6.8c-1 0-2-.2-2.9-.5L3 17.5l1.1-3.4C2.8 12.9 2 11.4 2 9.8 2 6 5.6 3 10 3z", "Comentar"], ["M11 4l7 6-7 6v-3.5c-4 0-6.6 1.2-8.5 4 .7-4.3 2.9-8 8.5-8.8z", "Compartilhar"]].map(([d, l]) =>
            <span key={l} className="flex items-center gap-1.5 py-1.5"><svg viewBox="0 0 20 20" className="size-[15px] fill-none stroke-current" strokeWidth={1.6} strokeLinejoin="round" aria-hidden><path d={d}/></svg>{l}</span>)}
        </div>
      </> : <>
        <div className="flex items-center gap-2 px-3 py-2.5"><span className="rounded-full bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5] p-[2px]"><span className="block rounded-full bg-white p-[1px]"><BrandAvatar name={brand} image={brandImage} className="size-7"/></span></span>
          <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-[13px] font-semibold">{name.toLowerCase().replace(/\s+/g, "")}</b><span className="text-[11px] text-[#050505]">Patrocinado</span></span>
          <span className="text-[#050505]">{dots}</span></div>
        {picture}
        <div className="flex items-center justify-between border-b border-[#EFEFEF] px-3 py-2.5 text-[13px] font-semibold text-[#0095F6]"><span>{button}</span><span aria-hidden>›</span></div>
        <div className="flex items-center gap-3.5 px-3 pt-2.5 text-[#050505]" aria-hidden>
          {["M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z", "M20 11.5a8 8 0 1 1-3.3-6.5A8 8 0 0 1 20 11.5zM20 20l-2.3-3.6", "M21 4 3 11l7 2 2 7z M10 13l11-9"].map(d => <svg key={d} viewBox="0 0 24 24" className="size-[22px] fill-none stroke-current" strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round"><path d={d}/></svg>)}
          <span className="flex-1"/><svg viewBox="0 0 24 24" className="size-[22px] fill-none stroke-current" strokeWidth={1.8} strokeLinejoin="round"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg></div>
        <p className="line-clamp-3 whitespace-pre-wrap px-3 pb-3 pt-2 text-[13px] leading-[1.35]"><b className="font-semibold">{name.toLowerCase().replace(/\s+/g, "")}</b> {text || <span className="text-[#737373]">O texto principal do anúncio aparece aqui.</span>}</p>
      </>}
    </div>
  </div>;
}

/* ---------- Product ---------- */

export function ProductPicker({ products, value, onChange, emptyLabel = "Outro produto ou serviço" }: { products: AdProduct[]; value: string; onChange: (id: string) => void; emptyLabel?: string }) {
  const product = products.find(p => p.id === value);
  return <div className="space-y-2">
    <label className="block text-xs font-medium text-slate-600">Produto do seu catálogo<select className={adInput} value={value} onChange={e => onChange(e.target.value)}>
      <option value="">{emptyLabel}</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    {product && <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2">
      {product.image
        // eslint-disable-next-line @next/next/no-img-element -- product photo from the company's catalog
        ? <img src={product.image} alt={product.title} className="size-16 shrink-0 rounded-lg object-cover"/>
        : <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400"><ImagePlus size={18}/></span>}
      <span className="min-w-0 text-sm"><b className="block truncate text-slate-900">{product.title}</b>{product.price && <span className="text-xs text-slate-500">R$ {product.price}</span>}</span>
    </div>}
  </div>;
}

/* ---------- Ad texts ---------- */

export type AdTexts = { message: string; headline: string; description: string; cta: string;
  /** More primary texts and headlines; Meta shows the best combination for each person. */
  extraMessages?: string[]; extraHeadlines?: string[] };
/** The same fields as Meta's ad editor: main text, headline, description and action button. */
export function AdTextFields({ value, onChange, destination, suggested, options }: { value: AdTexts; onChange: (v: AdTexts) => void; destination: AdDestination; suggested?: boolean;
  /** Shows "Adicionar opção de texto" (up to 5 texts and 5 headlines, like Meta's Ads Manager). */
  options?: boolean }) {
  const set = (patch: Partial<AdTexts>) => onChange({ ...value, ...patch });
  const extraMessages = value.extraMessages ?? [], extraHeadlines = value.extraHeadlines ?? [];
  const extraList = (key: "extraMessages" | "extraHeadlines", list: string[], label: string, rows: number, max: number) => <>
    {list.map((text, i) => <div key={i} className="flex items-start gap-2">
      <label className="block min-w-0 flex-1 text-xs font-medium text-slate-600">{label} {i + 2}
        {rows > 1 ? <textarea className={adInput} rows={rows} maxLength={max} value={text} onChange={e => set({ [key]: list.map((t, j) => j === i ? e.target.value : t) })}/>
          : <input className={adInput} maxLength={max} value={text} onChange={e => set({ [key]: list.map((t, j) => j === i ? e.target.value : t) })}/>}</label>
      <button type="button" aria-label={`Tirar ${label.toLowerCase()} ${i + 2}`} onClick={() => set({ [key]: list.filter((_, j) => j !== i) })} className="mt-6 rounded p-1 text-slate-400 hover:text-rose-600"><X size={14}/></button>
    </div>)}
    {list.length < MAX_TEXT_OPTIONS - 1 && <button type="button" onClick={() => set({ [key]: [...list, ""] })} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700"><Plus size={13}/>Adicionar opção de {label.toLowerCase()}</button>}
  </>;
  const ctas = ctaOptions[destination];
  return <div className="space-y-3">
    <label className="block text-xs font-medium text-slate-600">Texto principal {suggested && <span className="font-normal text-blue-600">· sugestão, pode editar</span>}
      <textarea className={adInput} rows={5} maxLength={2200} value={value.message} onChange={e => set({ message: e.target.value })}/>
      <span className="mt-1 block font-normal text-slate-400">Aparece acima da foto. As primeiras linhas são as mais lidas.</span></label>
    {options && extraList("extraMessages", extraMessages, "Texto", 3, 1024)}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-xs font-medium text-slate-600">Título<input className={adInput} maxLength={255} placeholder="Ex.: Aula experimental grátis" value={value.headline} onChange={e => set({ headline: e.target.value })}/>
        <span className="mt-1 block font-normal text-slate-400">{value.headline.length}/40 recomendados · aparece embaixo da foto.</span></label>
      <label className="block text-xs font-medium text-slate-600">Descrição (opcional)<input className={adInput} maxLength={255} placeholder="Ex.: Vagas limitadas" value={value.description} onChange={e => set({ description: e.target.value })}/>
        <span className="mt-1 block font-normal text-slate-400">{value.description.length}/30 recomendados · nem todo lugar mostra.</span></label>
    </div>
    {options && <>{extraList("extraHeadlines", extraHeadlines, "Título", 1, 255)}
      {(extraMessages.length > 0 || extraHeadlines.length > 0) && <p className="flex items-start gap-1.5 rounded-lg bg-blue-50 px-3 py-2 text-[11px] text-blue-900"><MessagesSquare size={14} className="mt-0.5 shrink-0"/>A Meta testa as combinações e mostra a que funciona melhor para cada pessoa. A prévia mostra o texto principal.</p>}</>}
    <label className="block text-xs font-medium text-slate-600">Botão de ação<select className={adInput} value={ctas.some(c => c.value === value.cta) ? value.cta : ctas[0].value} disabled={ctas.length === 1} onChange={e => set({ cta: e.target.value })}>
      {ctas.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
  </div>;
}

type SavedForm = { id: string; name: string; questions: Question[]; custom_questions: CustomQuestion[]; higher_intent: boolean; after_action: FormAfter; after_url: string | null };
/** Lead-form templates saved by the company (tab Formulários). Picking one fills the questions and the next step. */
function FormTemplatePicker({ url, value, onPick }: { url: string; value: string; onPick: (t: SavedForm) => void }) {
  const [list, setList] = useState<SavedForm[] | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    const companyId = new URL(url, "https://x").searchParams.get("companyId");
    fetch(`/api/dashboard/meta-form-templates${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`, { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : { templates: [] }).then(d => { if (!abort.signal.aborted) setList(d.templates ?? []); }).catch(() => { if (!abort.signal.aborted) setList([]); });
    return () => abort.abort();
  }, [url]);
  if (!list) return null;
  if (!list.length) return <p className="rounded-lg bg-white px-3 py-2 text-[11px] text-slate-600 ring-1 ring-violet-100">Dica: crie modelos de formulário na aba <b>Formulários Lead Ads</b> e escolha aqui, já com as perguntas e o que acontece depois.</p>;
  return <label className="block text-xs font-medium text-slate-600">Modelo de formulário<select className={adInput} value={value} onChange={e => { const t = list.find(x => x.id === e.target.value); if (t) onPick(t); }}>
    <option value="">Escolher um modelo salvo…</option>{list.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;
}

/** Instant Experiences published on the company's Page. They are made in Meta's builder (its editor is not open to apps). */
function CanvasPicker({ url, value, onChange }: { url: string; value: string; onChange: (id: string, name: string) => void }) {
  const [data, setData] = useState<{ canvases: { id: string; name: string }[]; page: string; unavailable?: boolean } | null>(null), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=canvases", { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível consultar."); setData(d); setError(""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [url, revision]);
  const builder = data?.page ? `https://business.facebook.com/latest/instant_experiences?asset_id=${encodeURIComponent(data.page)}` : "https://business.facebook.com/latest/instant_experiences";
  return <div className="space-y-2 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs">
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {!data && !error && <p className="flex items-center gap-2 text-slate-500"><Loader2 size={13} className="animate-spin"/>Buscando as experiências da Página…</p>}
    {data && (data.canvases.length ? <label className="block font-medium text-slate-600">Qual experiência o anúncio abre<select className={adInput} value={value} onChange={e => onChange(e.target.value, data.canvases.find(c => c.id === e.target.value)?.name ?? "")}>
      <option value="">Escolha…</option>{data.canvases.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      : <p className="text-slate-700">{data.unavailable ? "A Meta não liberou a lista de experiências desta Página. Reconecte a Meta com a permissão de anúncios da Página." : "A Página ainda não tem experiência instantânea publicada."}</p>)}
    <p className="text-slate-500">A experiência é montada no construtor da Meta (fotos, vídeos, textos e botões). Depois de publicar lá, volte e atualize a lista.</p>
    <div className="flex flex-wrap gap-2"><a href={builder} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 font-semibold text-indigo-700">Criar ou editar na Meta<ExternalLink size={12}/></a>
      <button type="button" onClick={() => { setData(null); setRevision(n => n + 1); }} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700">Atualizar lista</button></div>
  </div>;
}
