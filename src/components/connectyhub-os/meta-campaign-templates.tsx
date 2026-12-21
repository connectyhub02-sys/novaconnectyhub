"use client";
import { ClipboardList, MessageCircle, Store } from "lucide-react";
import { templatesFor, type CampaignTemplate } from "@/lib/meta/campaign-templates";
import { brl } from "@/lib/meta/ad-options";

const icon = { STORE: Store, WHATSAPP: MessageCircle, LEAD_FORM: ClipboardList } as const;
const where = { STORE: "Loja", WHATSAPP: "WhatsApp", LEAD_FORM: "Formulário" } as const;

/** Ready-made campaigns for the company's own kind of business; choosing one fills the manual creation. */
export function MetaCampaignTemplates({ activity, activityLabel, onUse }: { activity: string | null; activityLabel: string | null; onUse: (t: CampaignTemplate) => void }) {
  const list = templatesFor(activity);
  return <section aria-label="Modelos de campanha" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div><h2 className="font-semibold text-slate-900">Modelos de campanha{activityLabel ? ` para ${activityLabel}` : ""}</h2>
      <p className="text-xs text-slate-500">Prontos para o seu ramo: destino, verba inicial, textos e, quando é formulário, as perguntas certas. Ao usar, tudo vem preenchido e você ajusta antes de publicar.</p></div>
    <div className="grid gap-3 md:grid-cols-2">{list.map(t => { const Icon = icon[t.destination]; return <article key={t.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Icon size={16} className="text-blue-600"/>{t.name}</p>
      <p className="text-xs text-slate-600">{t.why}</p>
      <p className="text-[11px] text-slate-500">{where[t.destination]} · a partir de {brl(t.budget)} por dia · {t.days} dias{t.category === "HOUSING" ? " · categoria Imóveis" : ""}</p>
      {t.custom?.length ? <p className="text-[11px] text-slate-500">Perguntas: {t.custom.map(c => c.label).join("; ")}</p> : null}
      {t.audienceHint && <p className="text-[11px] text-amber-800">{t.audienceHint}</p>}
      <p className="line-clamp-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-xs text-slate-700">{t.message}</p>
      <button type="button" onClick={() => onUse(t)} className="mt-auto rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Usar este modelo</button>
    </article>; })}</div>
  </section>;
}
