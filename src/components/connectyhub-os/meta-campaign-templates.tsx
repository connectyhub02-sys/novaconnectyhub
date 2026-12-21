"use client";
import { useState } from "react";
import { ArrowRight, ClipboardList, MapPin, MessageCircle, Store, Wallet, CalendarDays, X } from "lucide-react";
import { describeTemplate, templatesFor, themeFor, type CampaignTemplate, type TemplateTheme } from "@/lib/meta/campaign-templates";
import { brl } from "@/lib/meta/ad-options";

const icon = { STORE: Store, WHATSAPP: MessageCircle, LEAD_FORM: ClipboardList } as const;
const where = { STORE: "Loja", WHATSAPP: "WhatsApp", LEAD_FORM: "Formulário" } as const;
const ctaText: Record<string, string> = { WHATSAPP_MESSAGE: "Enviar mensagem", SIGN_UP: "Cadastre-se", SHOP_NOW: "Comprar agora", LEARN_MORE: "Saiba mais" };
const flow = (t: CampaignTemplate) => t.destination === "WHATSAPP" ? ["Anúncio", "WhatsApp", "Atendente fecha"]
  : t.destination === "LEAD_FORM" ? ["Anúncio", "Formulário", t.afterAction === "site" ? "Página" : t.afterAction === "team" ? "Equipe retorna" : "WhatsApp"]
  : ["Anúncio", "Loja", "Compra paga"];

/** The ad as it shows in the feed: who it is for at a glance. */
export function TemplateIllustration({ t, theme, large = false }: { t: CampaignTemplate; theme: TemplateTheme; large?: boolean }) {
  return <div className={`mx-auto w-full ${large ? "max-w-[260px]" : "max-w-[200px]"} rounded-[22px] border-4 border-slate-800 bg-white shadow-md`} aria-hidden>
    <div className="flex items-center gap-1.5 px-2.5 py-1.5"><span className="size-4 rounded-full" style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}/><span className="text-[9px] font-semibold text-slate-700">Sua empresa · Patrocinado</span></div>
    <p className="line-clamp-2 px-2.5 pb-1.5 text-[9px] leading-3 text-slate-700">{t.message}</p>
    <div className={`flex ${large ? "h-32" : "h-24"} items-center justify-center text-5xl`} style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}>{theme.emoji}</div>
    <div className="flex items-center justify-between gap-1 rounded-b-[18px] bg-slate-50 px-2.5 py-2">
      <span className="truncate text-[10px] font-semibold text-slate-800">{t.headline}</span>
      <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-semibold text-slate-800">{ctaText[t.cta] ?? "Saiba mais"}</span>
    </div>
  </div>;
}

function Flow({ t }: { t: CampaignTemplate }) {
  return <p className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-600">{flow(t).map((s, i) => <span key={s} className="inline-flex items-center gap-1">{i > 0 && <ArrowRight size={11} className="text-slate-400"/>}<span className="rounded-full bg-slate-100 px-2 py-0.5">{s}</span></span>)}</p>;
}

function Details({ t, theme, onUse, onClose }: { t: CampaignTemplate; theme: TemplateTheme; onUse: () => void; onClose: () => void }) {
  const d = describeTemplate(t), steps = t.how ?? [];
  const [step, setStep] = useState(0);
  return <div role="dialog" aria-modal="true" aria-label={`Como funciona: ${t.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={onClose}>
    <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-3 rounded-t-2xl p-4 text-white" style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}>
        <div><p className="text-xs opacity-90">{theme.emoji} Modelo para {theme.label}</p><h3 className="text-lg font-bold">{t.name}</h3><p className="text-sm opacity-95">{t.why}</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full bg-white/20 p-1.5 hover:bg-white/30"><X size={16}/></button>
      </div>
      <div className="grid gap-4 p-4 md:grid-cols-[260px_1fr]">
        <div className="space-y-3"><TemplateIllustration t={t} theme={theme} large/><Flow t={t}/></div>
        <div className="space-y-3 text-sm text-slate-700">
          {steps.length > 0 && <div className="rounded-xl border border-slate-200 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Passo a passo do cliente · {step + 1} de {steps.length}</p>
            <p className="mt-1 min-h-[3rem] text-base font-medium text-slate-900">{steps[step]}</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" disabled={step === 0} onClick={() => setStep(s => s - 1)} className="rounded-lg border border-slate-200 px-3 py-1 text-xs disabled:opacity-40">Anterior</button>
              <button type="button" disabled={step === steps.length - 1} onClick={() => setStep(s => s + 1)} className="rounded-lg border border-slate-200 px-3 py-1 text-xs disabled:opacity-40">Próximo</button>
              <span className="ml-auto flex gap-1">{steps.map((_, i) => <span key={i} className={`size-2 rounded-full ${i === step ? "bg-blue-600" : "bg-slate-200"}`}/>)}</span>
            </div>
          </div>}
          <dl className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-2.5"><dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500"><Wallet size={12}/>Estrutura e verba</dt><dd className="mt-0.5 text-xs">{d.structure} {d.total}</dd></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500"><MapPin size={12}/>Onde aparece</dt><dd className="mt-0.5 text-xs">{t.area ?? "Você escolhe a região ao criar."}{t.ageMin ? ` Idade: ${t.ageMin} a ${t.ageMax ?? 65}+ anos.` : ""}</dd></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><dt className="flex items-center gap-1 text-[11px] font-semibold text-slate-500"><CalendarDays size={12}/>Duração e aprendizado</dt><dd className="mt-0.5 text-xs">{t.days} dias. {d.learning}</dd></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><dt className="text-[11px] font-semibold text-slate-500">Objetivo na Meta</dt><dd className="mt-0.5 text-xs">{d.goal}{t.bestFor ? ` Indicado para: ${t.bestFor}` : ""}</dd></div>
          </dl>
          {t.custom?.length ? <div className="rounded-lg border border-violet-100 bg-violet-50/60 p-2.5 text-xs"><b>Perguntas do formulário:</b> nome, telefone{t.questions?.includes("EMAIL") ? ", e-mail" : ""}{t.questions?.includes("CITY") ? ", cidade" : ""}; {t.custom.map(c => c.label + (c.options.length ? ` (${c.options.join(" / ")})` : "")).join("; ")}.{t.higherIntent ? " Formulário de mais qualidade: a pessoa revisa os dados antes de enviar." : ""}</div> : null}
          <p className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-900"><b>Depois:</b> {t.after}</p>
          {d.special && <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">{d.special}</p>}
          {t.audienceHint && <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">{t.audienceHint}</p>}
          <div className="rounded-lg bg-slate-50 p-2.5 text-xs"><b>Texto do anúncio:</b><p className="mt-1 whitespace-pre-wrap">{t.message}</p></div>
          <button type="button" onClick={onUse} className="w-full rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo e revisar antes de publicar</button>
          <p className="text-center text-[11px] text-slate-500">Nada é publicado agora: abre a criação com tudo preenchido para você conferir.</p>
        </div>
      </div>
    </div>
  </div>;
}

/** Ready-made campaigns for the company's own kind of business; choosing one fills the manual creation. */
export function MetaCampaignTemplates({ activity, activityLabel, onUse }: { activity: string | null; activityLabel: string | null; onUse: (t: CampaignTemplate) => void }) {
  const list = templatesFor(activity), theme = themeFor(activity);
  const [open, setOpen] = useState<CampaignTemplate | null>(null);
  return <section aria-label="Modelos de campanha" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-center gap-3 rounded-xl p-3 text-white" style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}>
      <span className="text-3xl" aria-hidden>{theme.emoji}</span>
      <div><h2 className="font-semibold">Modelos de campanha{activityLabel ? ` para ${activityLabel}` : ""}</h2>
        <p className="text-xs opacity-95">{list.length} modelos prontos para o seu ramo. Toque em &quot;Ver como funciona&quot; para ver o passo a passo, a verba, a região e o que acontece depois.</p></div>
    </div>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map(t => { const Icon = icon[t.destination], d = describeTemplate(t); return <article key={t.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 transition hover:border-blue-300 hover:shadow-md">
      <button type="button" onClick={() => setOpen(t)} className="rounded-xl bg-slate-50 py-3" aria-label={`Ver como funciona: ${t.name}`}><TemplateIllustration t={t} theme={theme}/></button>
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Icon size={16} className="text-blue-600"/>{t.name}</p>
      <p className="text-xs text-slate-600">{t.why}</p>
      <Flow t={t}/>
      <ul className="space-y-0.5 text-[11px] text-slate-600">
        <li><b>Verba:</b> {brl(t.budget)} por dia · {t.days} dias · {t.budgetMode === "CAMPAIGN" ? "CBO" : "ABO"}</li>
        <li><b>Onde:</b> {t.area ?? "você escolhe"}</li>
        <li><b>Destino:</b> {where[t.destination]}{t.category === "HOUSING" ? " · categoria Imóveis" : ""}</li>
      </ul>
      <p className="text-[11px] text-slate-500">{d.learning.split(":")[0]}.</p>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setOpen(t)} className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50">Ver como funciona</button>
        <button type="button" onClick={() => onUse(t)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo</button>
      </div>
    </article>; })}</div>
    {open && <Details t={open} theme={theme} onClose={() => setOpen(null)} onUse={() => { const t = open; setOpen(null); onUse(t); }}/>}
  </section>;
}
