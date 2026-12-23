"use client";
import { useEffect, useRef, useState } from "react";
import { Archive, BadgePercent, CalendarDays, ClipboardList, Copy, HeartHandshake, Layers, LayoutTemplate, MapPin, MessageCircle, Pencil, Search, Sparkles, Star, Store, Target, Wallet, X } from "lucide-react";
import { describeTemplate, templatesFor, themeFor, type CampaignTemplate } from "@/lib/meta/campaign-templates";
import { brl } from "@/lib/meta/ad-options";
import type { OwnTemplate } from "@/lib/meta/saved-campaign-templates";
import { BrandAvatar, CustomQuestions, MoneyInput, adInput, type AdProduct } from "./meta-ad-parts";
import { AiTemplateDialog } from "./meta-ai-templates";
import { PanelTabs } from "./panel-tabs";
import { ListPages } from "./list-pages";
import { searchTemplates } from "@/lib/meta/template-search";

const goal = { STORE: { label: "Vendas na loja", Icon: Store }, WHATSAPP: { label: "Conversas no WhatsApp", Icon: MessageCircle }, LEAD_FORM: { label: "Cadastros por formulário", Icon: ClipboardList } } as const;
const ctaText: Record<string, string> = { WHATSAPP_MESSAGE: "Enviar mensagem", SIGN_UP: "Cadastre-se", SHOP_NOW: "Comprar agora", LEARN_MORE: "Saiba mais" };
const flow = (t: CampaignTemplate) => t.destination === "WHATSAPP" ? ["Anúncio", "Conversa no WhatsApp", "Atendente fecha"]
  : t.destination === "LEAD_FORM" ? ["Anúncio", "Formulário", t.afterAction === "site" ? "Página de vendas" : t.afterAction === "team" ? "Equipe retorna" : "WhatsApp"]
  : t.objective === "OUTCOME_SALES" ? ["Anúncio", "Loja", "Compra paga"] : ["Anúncio", "Sua página", "Conhece a empresa"];
const formatName = { image: "Imagem única", video: "Vídeo", carousel: "Carrossel" } as const;
const format = (t: CampaignTemplate) => formatName[t.format ?? "image"];
const place = (t: CampaignTemplate) => t.again ? "Quem já conhece você" : t.scope === "country" ? "Todo o Brasil" : t.radiusKm ? `Até ${t.radiusKm} km de você` : "Na sua região";
/** A template opened for editing; without rowId it becomes a new template of the company. */
type Draft = CampaignTemplate & { rowId?: string };
const structure = (t: CampaignTemplate) => t.budgetMode === "CAMPAIGN" ? "CBO" : "ABO";

/** The path the customer takes, as numbered steps. */
function FlowSteps({ t }: { t: CampaignTemplate }) {
  const steps = flow(t);
  return <ol aria-label="Caminho do cliente" className="flex items-start">
    {steps.map((s, i) => <li key={s} className="relative flex flex-1 flex-col items-center text-center">
      {i > 0 && <span aria-hidden className="absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2 bg-blue-200"/>}
      <span className="relative z-10 flex size-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white ring-4 ring-white">{i + 1}</span>
      <span className="mt-1 px-1 text-[11px] font-medium leading-tight text-slate-800">{s}</span>
    </li>)}
  </ol>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-slate-100 bg-slate-50 px-2.5 py-2"><p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</p><p className="text-sm font-semibold text-slate-900">{value}</p></div>;
}

/** The ad as it shows in the Instagram/Facebook feed, with the company's own products when the store has photos. */
function FeedAd({ t, brand, brandImage, products }: { t: CampaignTemplate; brand: string; brandImage?: string; products: AdProduct[] }) {
  const photos = products.filter(p => p.image);
  const carousel = t.format === "carousel";
  const cards = carousel ? photos.slice(0, 4) : photos.slice(0, 1);
  return <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
    <div className="flex items-center gap-2 px-3 py-2.5">
      <BrandAvatar name={brand} image={brandImage}/>
      <span className="leading-tight"><b className="block text-xs text-slate-900">{brand}</b><span className="text-[10px] text-slate-500">Patrocinado</span></span>
    </div>
    <p className="whitespace-pre-wrap px-3 pb-2.5 text-xs leading-5 text-slate-800">{t.message}</p>
    {carousel ? <div className="flex snap-x gap-2 overflow-x-auto px-3 pb-3">
      {(cards.length ? cards : [null, null, null]).map((p, i) => <div key={p?.id ?? i} className="w-40 shrink-0 snap-start overflow-hidden rounded-lg border border-slate-200">
        <div className="aspect-square bg-slate-100">{p?.image
          // eslint-disable-next-line @next/next/no-img-element -- product photo from the company's store
          ? <img src={p.image} alt={p.title} className="size-full object-cover"/>
          : <span className="flex size-full items-center justify-center px-2 text-center text-[11px] text-slate-400">Foto do produto {i + 1}</span>}</div>
        <div className="flex items-center justify-between gap-1 bg-slate-50 px-2 py-1.5"><span className="min-w-0"><b className="block truncate text-[11px] text-slate-900">{p?.title || t.headline}</b>{p?.price && <span className="text-[10px] text-slate-600">R$ {p.price}</span>}</span>
          <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800">{ctaText[t.cta] ?? "Saiba mais"}</span></div>
      </div>)}
    </div> : <>
      <div className="aspect-[4/3] bg-slate-100">{cards[0]?.image
        // eslint-disable-next-line @next/next/no-img-element -- product photo from the company's store
        ? <img src={cards[0].image} alt={cards[0].title} className="size-full object-cover"/>
        : <div className="flex size-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-slate-100 to-slate-200 px-6 text-center"><p className="text-base font-semibold text-slate-800">{t.headline}</p><p className="text-[11px] text-slate-500">Aqui entra a sua foto ou vídeo</p></div>}</div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3 py-2.5">
        <b className="min-w-0 truncate text-xs text-slate-900">{t.headline}</b>
        <span className="shrink-0 rounded-md bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-800">{ctaText[t.cta] ?? "Saiba mais"}</span>
      </div>
    </>}
  </div>;
}

function Details({ t, brand, brandImage, products, onUse, onCopy, onClose }: { t: CampaignTemplate; brand: string; brandImage?: string; products: AdProduct[]; onUse: () => void; onCopy: () => void; onClose: () => void }) {
  const d = describeTemplate(t), steps = t.how ?? [], { label, Icon } = goal[t.destination];
  const ownPhotos = products.some(p => p.image);
  const row = "flex gap-3 px-3 py-2.5", term = "flex w-36 shrink-0 items-center gap-1.5 text-xs font-semibold text-slate-500", desc = "text-xs text-slate-800";
  return <div role="dialog" aria-modal="true" aria-label={`Como funciona: ${t.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={onClose}>
    <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"><Icon size={12}/>{label}</p>
          <h3 className="mt-1.5 text-xl font-semibold text-slate-900">{t.name}</h3>
          <p className="text-sm text-slate-600">{t.why}</p>
        </div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18}/></button>
      </header>
      <div className="grid gap-6 p-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Como o anúncio aparece · {format(t)}</p>
          <FeedAd t={t} brand={brand} brandImage={brandImage} products={products}/>
          <p className="text-[11px] text-slate-500">{ownPhotos ? "Exemplo com as suas próprias fotos. Na criação você troca por qualquer foto ou vídeo." : "Exemplo ilustrativo. Na criação você escolhe a foto ou o vídeo."}</p>
        </div>
        <div className="min-w-0 space-y-5 text-sm text-slate-700">
          <section><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Caminho do cliente</p><FlowSteps t={t}/></section>
          {steps.length > 0 && <section><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Como funciona, passo a passo</p>
            <ol>{steps.map((s, i) => <li key={i} className="relative flex gap-3 pb-3 last:pb-0">
              {i < steps.length - 1 && <span aria-hidden className="absolute left-3 top-6 h-full w-0.5 bg-blue-100"/>}
              <span className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white">{i + 1}</span>
              <p className="pt-0.5 text-slate-800">{s}</p></li>)}</ol></section>}
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Fact label="Verba por dia" value={brl(t.budget)}/><Fact label="Duração" value={`${t.days} dias`}/>
            <Fact label="Estrutura" value={structure(t)}/><Fact label="Total previsto" value={brl(t.budget * t.days)}/>
          </section>
          <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <div className={row}><dt className={term}><Wallet size={13}/>Estrutura e verba</dt><dd className={desc}>{d.structure}</dd></div>
            <div className={row}><dt className={term}><MapPin size={13}/>Onde aparece</dt><dd className={desc}>{t.area ?? "Você escolhe a região ao criar."}{t.ageMin ? ` Idade: ${t.ageMin} a ${t.ageMax ?? 65}+ anos.` : ""}</dd></div>
            <div className={row}><dt className={term}><CalendarDays size={13}/>Aprendizado</dt><dd className={desc}>{d.learning}</dd></div>
            <div className={row}><dt className={term}><Layers size={13}/>Objetivo na Meta</dt><dd className={desc}>{d.goal}{t.bestFor ? ` Indicado para: ${t.bestFor}` : ""}</dd></div>
            {t.custom?.length ? <div className={row}><dt className={term}><ClipboardList size={13}/>Perguntas</dt><dd className={desc}>Nome, telefone{t.questions?.includes("EMAIL") ? ", e-mail" : ""}{t.questions?.includes("CITY") ? ", cidade" : ""}; {t.custom.map(c => c.label + (c.options.length ? ` (${c.options.join(" / ")})` : "")).join("; ")}.{t.higherIntent ? " A pessoa revisa os dados antes de enviar." : ""}</dd></div> : null}
            <div className={row}><dt className={term}>Depois do clique</dt><dd className={desc}>{t.after}</dd></div>
          </dl>
          {t.offer && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><b>Confira a oferta.</b> O texto traz um exemplo. Troque pelo que a sua empresa realmente oferece antes de publicar.</p>}
          {(d.special || t.audienceHint) && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{[d.special, t.audienceHint].filter(Boolean).join(" ")}</p>}
          <div className="sticky bottom-0 space-y-1 bg-white pt-1">
            <div className="flex flex-wrap gap-2"><button type="button" onClick={onUse} className="min-w-56 flex-1 rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo e revisar antes de publicar</button>
              <button type="button" onClick={onCopy} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Copy size={14}/>Guardar do meu jeito</button></div>
            <p className="text-center text-[11px] text-slate-500">Nada é publicado agora: a criação abre com tudo preenchido para você conferir.</p>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

/** Edits a template of the company, or a copy of a ready-made one. */
function Editor({ draft, onChange, onSave, onClose, busy, error }: { draft: Draft; onChange: (d: Draft) => void; onSave: () => void; onClose: () => void; busy: boolean; error: string }) {
  const label = "block text-xs font-medium text-slate-600", set = (p: Partial<Draft>) => onChange({ ...draft, ...p });
  const whole = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v)) || min));
  return <div role="dialog" aria-modal="true" aria-label="Editar modelo de campanha" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={onClose}>
    <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
      <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">{draft.rowId ? "Editar o seu modelo" : "Guardar um modelo do seu jeito"}</h3>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18}/></button></header>
      <div className="space-y-4 p-5">
        <label className={label}>Nome do modelo<input className={adInput} maxLength={80} value={draft.name} onChange={e => set({ name: e.target.value })}/></label>
        <label className={label}>Para que serve (só para você)<textarea className={adInput} rows={2} maxLength={300} value={draft.why} onChange={e => set({ why: e.target.value })}/></label>
        <label className={label}>Texto do anúncio<textarea className={adInput} rows={6} maxLength={600} value={draft.message} onChange={e => set({ message: e.target.value })}/></label>
        <label className={label}>Título do anúncio (até 40 letras)<input className={adInput} maxLength={40} value={draft.headline} onChange={e => set({ headline: e.target.value })}/></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <MoneyInput label="Verba por dia" value={draft.budget} onChange={budget => set({ budget })}/>
          <label className={label}>Duração em dias<input className={adInput} type="number" min={3} max={90} value={draft.days} onChange={e => set({ days: whole(e.target.value, 3, 90) })}/></label>
          <label className={label}>Onde anunciar<select className={adInput} value={draft.scope ?? "local"} onChange={e => set({ scope: e.target.value === "country" ? "country" : "local" })}><option value="local">Perto da empresa</option><option value="country">Todo o Brasil</option></select></label>
          {draft.scope !== "country" && <label className={label}>Raio em km<input className={adInput} type="number" min={1} max={80} value={draft.radiusKm ?? 10} onChange={e => set({ radiusKm: whole(e.target.value, 1, 80) })}/></label>}
        </div>
        {draft.destination === "LEAD_FORM" && <CustomQuestions value={draft.custom ?? []} onChange={custom => set({ custom })}/>}
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
        <button type="button" disabled={busy} onClick={onSave} className="w-full rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? "Salvando…" : "Salvar em Meus modelos"}</button>
        {draft.rowId && <p className="text-center text-[11px] text-slate-500">A versão anterior fica guardada.</p>}
      </div>
    </div>
  </div>;
}

const pageSize = 10;
type Filter = "all" | "niche" | "offer" | "WHATSAPP" | "LEAD_FORM" | "STORE" | "again" | "own";
/** Ready-made campaigns for the company's own kind of business, plus its own templates; choosing one fills the manual creation. */
export function MetaCampaignTemplates({ companyId, activity, activityLabel, onUse }: { companyId?: string; activity: string | null; activityLabel: string | null; onUse: (t: CampaignTemplate) => void }) {
  const ready = templatesFor(activity), niche = activityLabel ?? themeFor(activity).label;
  const endpoint = `/api/dashboard/meta-campaign-templates${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [own, setOwn] = useState<OwnTemplate[]>([]), [filter, setFilter] = useState<Filter>("all"), [search, setSearch] = useState(""), [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<CampaignTemplate | null>(null), [draft, setDraft] = useState<Draft | null>(null), [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const [products, setProducts] = useState<AdProduct[]>([]), [brand, setBrand] = useState("Sua empresa"), [brandImage, setBrandImage] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setOwn(d.templates ?? []); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error && e.message ? e.message : "Não foi possível ler os seus modelos."); });
    return () => abort.abort();
  }, [endpoint]);
  useEffect(() => {
    const abort = new AbortController(), q = companyId ? `?companyId=${encodeURIComponent(companyId)}` : "";
    fetch(`/api/dashboard/meta-creative${q}`, { cache: "no-store", signal: abort.signal }).then(r => r.ok ? r.json() : null)
      .then(async d => {
        const items: AdProduct[] = d && Array.isArray(d.products) ? d.products : [];
        if (items.some(p => p.image)) { setProducts(items); return; }
        // No product photos (a company that sells a service or its own system): the images of its own library.
        const g = await fetch(`/api/dashboard/meta-ads-gallery?${new URLSearchParams({ ...(companyId ? { companyId } : {}), page: "0" })}`, { cache: "no-store", signal: abort.signal }).then(r => r.ok ? r.json() : null);
        const media = (Array.isArray(g?.media) ? g.media : []) as { id: string; fileName: string; contentType: string; storageUrl: string }[];
        setProducts(media.filter(m => m.contentType.startsWith("image/")).slice(0, 4).map(m => ({ id: m.id, title: "", image: m.storageUrl }) as AdProduct));
      }).catch(() => {});
    fetch(`/api/dashboard/meta-tools?${new URLSearchParams(companyId ? { companyId } : {})}&view=setup`, { cache: "no-store", signal: abort.signal }).then(r => r.ok ? r.json() : null)
      .then(d => { if (d && typeof d.pageName === "string" && d.pageName) setBrand(d.pageName); if (d && typeof d.pagePicture === "string") setBrandImage(d.pagePicture); }).catch(() => {});
    return () => abort.abort();
  }, [companyId]);
  async function post(body: Record<string, unknown>) {
    const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), d = await r.json();
    if (!r.ok) throw Error(d.error || "Não foi possível salvar."); return d;
  }
  async function save() {
    if (!draft) return;
    setBusy(true); setError("");
    try { const { template } = await post(draft); setOwn(v => [template, ...v.filter(t => t.rowId !== template.rowId)]); setDraft(null); setFilter("own"); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  async function archive(t: OwnTemplate) {
    if (!window.confirm(`Arquivar o modelo "${t.name}"? Ele sai da lista, mas fica guardado.`)) return;
    try { await post({ action: "archive", rowId: t.rowId }); setOwn(v => v.filter(x => x.rowId !== t.rowId)); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível arquivar."); }
  }
  const all: (CampaignTemplate | OwnTemplate)[] = [...own, ...ready];
  const fits = (t: CampaignTemplate | OwnTemplate, f: Filter) => f === "all" || (f === "own" ? "rowId" in t : f === "again" ? t.again === true : f === "niche" ? t.special === true : f === "offer" ? t.offer === true : t.destination === f && !t.again);
  const found = searchTemplates(all, search), list = found.items.filter(t => fits(t, filter)), current = Math.min(page, Math.max(1, Math.ceil(list.length / pageSize)));
  /** Changes the page and brings the top of the list back to view when it was left behind. */
  const turn = (n: number) => { setPage(n); if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start" }); };
  const tab = (id: Filter, label: string, icon: typeof Store, iconColor: string) => { const n = found.items.filter(t => fits(t, id)).length; return { id, label: `${label} (${n})`, icon, iconColor, hidden: id !== "own" && !all.some(t => fits(t, id)) }; };
  const small = "rounded-lg px-3 py-1.5 text-xs font-semibold";
  return <section aria-label="Modelos de campanha" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
      <div className="min-w-0 flex-1 basis-72"><h2 className="text-lg font-semibold text-slate-900">Modelos de campanha</h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-600">{niche}: {ready.length} campanhas prontas para o seu ramo. Escolha pelo objetivo, revise e publique. Tudo pode ser mudado.</p></div>
      <button type="button" onClick={() => setAi(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700"><Sparkles size={15}/>Gerar modelo para a minha empresa</button>
    </header>
    <div ref={top} className="flex scroll-mt-24 flex-wrap items-center gap-3">
      <PanelTabs variant="sub" className="flex-1 basis-96" label="Objetivo do modelo" value={filter} onChange={f => { setFilter(f); setPage(1); }} items={[tab("all", "Todos", LayoutTemplate, "#334155"), tab("niche", "Só do seu ramo", Target, "#0F766E"), tab("WHATSAPP", "Conversas", MessageCircle, "#16A34A"),
        tab("LEAD_FORM", "Cadastros", ClipboardList, "#2563EB"), tab("STORE", "Loja e página", Store, "#EA580C"), tab("offer", "Promoções", BadgePercent, "#B45309"), tab("again", "Já conhecem você", HeartHandshake, "#DB2777"), tab("own", "Meus modelos", Star, "#7C3AED")]}/>
      <label className="relative w-full sm:w-64"><span className="sr-only">Pesquisar modelos</span><Search size={15} className="absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-slate-400"/><input className={`${adInput} pl-9`} placeholder="Ex.: teste, vídeo, CBO" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}/></label>
    </div>
    {note && <p role="status" className="rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">{note}</p>}
    {error && !draft && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>}
    {found.partial && list.length > 0 && <p role="status" className="text-xs text-slate-600">Nenhum modelo tem todas essas palavras. Estes são os mais parecidos.</p>}
    {list.length === 0 ? <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">{filter === "own" && !search ? "Você ainda não guardou modelos. Gere um com IA ou abra um modelo pronto e toque em Guardar do meu jeito." : search && found.items.length ? `Nada nesta aba. A pesquisa encontrou ${found.items.length} em Todos.` : "Nenhum modelo com essa pesquisa. Tente uma palavra mais simples."}</p>
      : <ul className="grid gap-2 lg:grid-cols-2">{list.slice((current - 1) * pageSize, current * pageSize).map(t => { const { label, Icon } = goal[t.destination], mine = "rowId" in t ? t : null; return <li key={t.id} className="flex gap-3 rounded-xl border border-slate-200 px-3 py-2.5 transition hover:border-blue-300 hover:bg-blue-50/30">
        <span title={label} className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${t.again ? "bg-pink-50 text-pink-700" : t.destination === "WHATSAPP" ? "bg-emerald-50 text-emerald-700" : t.destination === "LEAD_FORM" ? "bg-blue-50 text-blue-700" : "bg-orange-50 text-orange-700"}`}>{t.again ? <HeartHandshake size={16}/> : <Icon size={16}/>}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold leading-5 text-slate-900">{t.name}{mine && <span className="ml-1.5 rounded-full bg-violet-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-violet-800">{mine.source === "ai" ? "Feito com IA" : "Seu"}</span>}</h3>
          <p className="line-clamp-2 text-xs leading-[1.125rem] text-slate-600">{t.why}</p>
          <p className="mt-1 text-[11px] text-slate-500">{brl(t.budget)} por dia · {t.days} dias · {place(t)} · {format(t)} · {structure(t)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => onUse(t)} className={`${small} bg-blue-600 text-white hover:bg-blue-700`}>Usar</button>
            <button type="button" onClick={() => setOpen(t)} className={`${small} text-blue-700 ring-1 ring-blue-200 hover:bg-blue-50`}>Saiba mais</button>
            {mine && <><button type="button" onClick={() => { setError(""); setDraft(mine); }} className={`${small} inline-flex items-center gap-1 text-slate-600 hover:bg-slate-100`}><Pencil size={12}/>Editar</button>
              <button type="button" onClick={() => void archive(mine)} className={`${small} inline-flex items-center gap-1 text-slate-600 hover:bg-slate-100`}><Archive size={12}/>Arquivar</button></>}
          </div>
        </div></li>; })}</ul>}
    <ListPages page={current} perPage={pageSize} count={list.length} noun="modelos" onChange={turn}/>
    <p className="text-xs text-slate-500">Deixe cada campanha rodar pelo menos 7 dias sem mexer: é o tempo de aprendizado da Meta.</p>
    {open && <Details t={open} brand={brand} brandImage={brandImage} products={products} onClose={() => setOpen(null)} onUse={() => { const t = open; setOpen(null); onUse(t); }}
      onCopy={() => { const copy: Draft & { source?: string } = { ...open }; delete copy.rowId; setOpen(null); setError(""); setDraft(copy); }}/>}
    {draft && <Editor draft={draft} onChange={setDraft} onSave={() => void save()} onClose={() => setDraft(null)} busy={busy} error={error}/>}
    {ai && <AiTemplateDialog kind="campaign" companyId={companyId} onClose={() => setAi(false)} onDone={d => { const made = d.campaigns ?? []; setOwn(v => [...made, ...v]); setAi(false); setFilter("own"); setSearch(""); setPage(1);
      setNote(`${made.length} modelo(s) criados para a sua empresa. Consumo: ${d.chargeCredits.toLocaleString("pt-BR")} créditos. Leia com atenção antes de usar.`); }}/>}
  </section>;
}
