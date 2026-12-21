"use client";
import { useEffect, useState } from "react";
import { CalendarDays, ClipboardList, Layers, MapPin, MessageCircle, Store, Wallet, X } from "lucide-react";
import { describeTemplate, templatesFor, themeFor, type CampaignTemplate } from "@/lib/meta/campaign-templates";
import { brl } from "@/lib/meta/ad-options";
import { BrandAvatar, type AdProduct } from "./meta-ad-parts";

const goal = { STORE: { label: "Vendas na loja", Icon: Store }, WHATSAPP: { label: "Conversas no WhatsApp", Icon: MessageCircle }, LEAD_FORM: { label: "Cadastros por formulário", Icon: ClipboardList } } as const;
const ctaText: Record<string, string> = { WHATSAPP_MESSAGE: "Enviar mensagem", SIGN_UP: "Cadastre-se", SHOP_NOW: "Comprar agora", LEARN_MORE: "Saiba mais" };
const flow = (t: CampaignTemplate) => t.destination === "WHATSAPP" ? ["Anúncio", "Conversa no WhatsApp", "Atendente fecha"]
  : t.destination === "LEAD_FORM" ? ["Anúncio", "Formulário", t.afterAction === "site" ? "Página de vendas" : t.afterAction === "team" ? "Equipe retorna" : "WhatsApp"]
  : ["Anúncio", "Loja", "Compra paga"];
/** Store campaigns show several products side by side; the others a single image. */
const format = (t: CampaignTemplate) => t.destination === "STORE" ? "Carrossel de produtos" : "Imagem única";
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
  const carousel = t.destination === "STORE";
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

function Details({ t, brand, brandImage, products, onUse, onClose }: { t: CampaignTemplate; brand: string; brandImage?: string; products: AdProduct[]; onUse: () => void; onClose: () => void }) {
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
          {(d.special || t.audienceHint) && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">{[d.special, t.audienceHint].filter(Boolean).join(" ")}</p>}
          <div className="sticky bottom-0 space-y-1 bg-white pt-1">
            <button type="button" onClick={onUse} className="w-full rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo e revisar antes de publicar</button>
            <p className="text-center text-[11px] text-slate-500">Nada é publicado agora: a criação abre com tudo preenchido para você conferir.</p>
          </div>
        </div>
      </div>
    </div>
  </div>;
}

/** Ready-made campaigns for the company's own kind of business; choosing one fills the manual creation. */
export function MetaCampaignTemplates({ companyId, activity, activityLabel, onUse }: { companyId?: string; activity: string | null; activityLabel: string | null; onUse: (t: CampaignTemplate) => void }) {
  const list = templatesFor(activity), niche = activityLabel ?? themeFor(activity).label;
  const [open, setOpen] = useState<CampaignTemplate | null>(null);
  const [products, setProducts] = useState<AdProduct[]>([]), [brand, setBrand] = useState("Sua empresa"), [brandImage, setBrandImage] = useState("");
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
  return <section aria-label="Modelos de campanha" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <header className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-100 pb-4">
      <div><h2 className="text-lg font-semibold text-slate-900">Modelos de campanha</h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-600">Campanhas prontas, pensadas para o seu ramo. Cada modelo explica para que serve, quanto investir, por quanto tempo e o caminho do cliente. Escolha um, revise e publique.</p></div>
      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">{niche} · {list.length} modelos</span>
    </header>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map(t => { const { label, Icon } = goal[t.destination]; return <article key={t.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"><Icon size={12}/>{label}</span>
        <span className="text-[11px] font-medium text-slate-500">{format(t)}</span>
      </div>
      <div><h3 className="text-base font-semibold text-slate-900">{t.name}</h3><p className="mt-0.5 text-sm leading-5 text-slate-600">{t.why}</p></div>
      <div className="rounded-lg border-l-4 border-blue-600 bg-slate-50 px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Chamada do anúncio</p>
        <p className="text-sm font-semibold text-slate-900">“{t.headline}”</p>
        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{t.message}</p>
      </div>
      <FlowSteps t={t}/>
      <div className="grid grid-cols-3 gap-2"><Fact label="Por dia" value={brl(t.budget)}/><Fact label="Duração" value={`${t.days} dias`}/><Fact label="Estrutura" value={structure(t)}/></div>
      <p className="flex items-start gap-1.5 text-xs text-slate-600"><MapPin size={13} className="mt-0.5 shrink-0 text-slate-400"/>{t.area ?? "Você escolhe a região ao criar."}</p>
      <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
        <button type="button" onClick={() => setOpen(t)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50">Ver como funciona</button>
        <button type="button" onClick={() => onUse(t)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo</button>
      </div>
    </article>; })}</div>
    <p className="text-xs text-slate-500">Deixe cada campanha rodar pelo menos 7 dias sem mexer: é o tempo de aprendizado da Meta.</p>
    {open && <Details t={open} brand={brand} brandImage={brandImage} products={products} onClose={() => setOpen(null)} onUse={() => { const t = open; setOpen(null); onUse(t); }}/>}
  </section>;
}
