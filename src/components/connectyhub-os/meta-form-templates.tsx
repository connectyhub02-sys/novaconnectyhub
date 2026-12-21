"use client";
import { useCallback, useEffect, useState } from "react";
import { Archive, ArrowRight, CheckCircle2, ClipboardList, Copy, Pencil, Plus, X } from "lucide-react";
import type { CampaignTemplate } from "@/lib/meta/campaign-templates";
import { CustomQuestions, questionLabels, type CustomQuestion, type FormAfter, type Question } from "./meta-ad-parts";

type Saved = { id: string; name: string; intro_headline: string | null; intro_text: string | null; questions: Question[]; custom_questions: CustomQuestion[];
  higher_intent: boolean; after_action: FormAfter; after_url: string | null; source_template: string | null };
type Suggestion = Omit<Saved, "id" | "after_url"> & { how: string[]; why: string };
type Draft = Omit<Saved, "id"> & { id?: string };
const afterLabel: Record<FormAfter, string> = { whatsapp: "Chama no WhatsApp", site: "Abre a página de vendas", team: "Nossa equipe chama" };
const afterButton: Record<FormAfter, string> = { whatsapp: "Falar no WhatsApp", site: "Ver agora", team: "Conhecer a empresa" };
const empty: Draft = { name: "", intro_headline: "", intro_text: "", questions: ["FULL_NAME", "PHONE"], custom_questions: [], higher_intent: false, after_action: "whatsapp", after_url: null, source_template: null };

/** The three screens the person sees: opening, questions, thank-you. Click to walk through. */
function FormPreview({ t, screen, onScreen }: { t: Draft; screen: number; onScreen: (n: number) => void }) {
  const screens = ["Abertura", "Perguntas", t.higher_intent ? "Revisão" : null, "Agradecimento"].filter(Boolean) as string[];
  const name = screens[Math.min(screen, screens.length - 1)];
  return <div className="space-y-2">
    <div className="mx-auto w-full max-w-[220px] rounded-[22px] border-4 border-slate-800 bg-white shadow-md">
      <div className="h-14 rounded-t-[18px] bg-gradient-to-br from-violet-600 to-blue-500"/>
      <div className="min-h-[190px] space-y-1.5 p-3 text-[10px] text-slate-700">
        {name === "Abertura" && <><p className="text-[12px] font-bold text-slate-900">{t.intro_headline || t.name || "Título do formulário"}</p><p className="line-clamp-5">{t.intro_text || "Texto de abertura: o que a pessoa ganha ao deixar o contato."}</p><span className="mt-2 block rounded bg-blue-600 py-1 text-center font-semibold text-white">Continuar</span></>}
        {name === "Perguntas" && <>{t.questions.map(q => <div key={q}><p className="text-[9px] text-slate-500">{questionLabels[q]}</p><div className="h-4 rounded border border-slate-200 bg-slate-50"/></div>)}
          {t.custom_questions.map((c, i) => <div key={i}><p className="text-[9px] text-slate-500">{c.label}</p>{c.options.length ? <div className="flex flex-wrap gap-0.5">{c.options.slice(0, 4).map(o => <span key={o} className="rounded-full border border-slate-200 px-1.5 text-[8px]">{o}</span>)}</div> : <div className="h-4 rounded border border-slate-200 bg-slate-50"/>}</div>)}
          <span className="mt-1 block rounded bg-blue-600 py-1 text-center font-semibold text-white">{t.higher_intent ? "Revisar" : "Enviar"}</span></>}
        {name === "Revisão" && <><p className="text-[12px] font-bold text-slate-900">Confira seus dados</p><p>A pessoa revisa as respostas e confirma. Chegam menos cadastros, porém mais interessados.</p><span className="mt-2 block rounded bg-blue-600 py-1 text-center font-semibold text-white">Confirmar e enviar</span></>}
        {name === "Agradecimento" && <><CheckCircle2 size={22} className="mx-auto text-emerald-600"/><p className="text-center text-[12px] font-bold text-slate-900">Recebemos seu cadastro!</p>
          <p className="text-center">{t.after_action === "team" ? "Nossa equipe vai falar com você em breve pelo WhatsApp." : t.after_action === "whatsapp" ? "Toque no botão para falar agora com a gente no WhatsApp." : "Toque no botão para ver as condições e os detalhes."}</p>
          <span className={`mt-2 block rounded py-1 text-center font-semibold text-white ${t.after_action === "whatsapp" ? "bg-emerald-600" : "bg-blue-600"}`}>{afterButton[t.after_action]}</span></>}
      </div>
    </div>
    <div className="flex items-center justify-center gap-1">{screens.map((s, i) => <button key={s} type="button" onClick={() => onScreen(i)} className={`rounded-full px-2 py-0.5 text-[10px] ${i === Math.min(screen, screens.length - 1) ? "bg-violet-600 text-white" : "bg-slate-100 text-slate-600"}`}>{i + 1}. {s}</button>)}</div>
  </div>;
}

function Card({ t, children }: { t: Draft; children: React.ReactNode }) {
  const [screen, setScreen] = useState(0);
  return <article className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3">
    <FormPreview t={t} screen={screen} onScreen={setScreen}/>
    <p className="flex items-center gap-2 text-sm font-semibold text-slate-900"><ClipboardList size={16} className="text-violet-600"/>{t.name}</p>
    <p className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-slate-600">{["Anúncio", "Formulário", afterLabel[t.after_action], "CRM"].map((s, i) => <span key={s} className="inline-flex items-center gap-1">{i > 0 && <ArrowRight size={11} className="text-slate-400"/>}<span className="rounded-full bg-slate-100 px-2 py-0.5">{s}</span></span>)}</p>
    <p className="text-[11px] text-slate-500">Pergunta: {[...t.questions.map(q => questionLabels[q]), ...t.custom_questions.map(c => c.label)].join(", ")}{t.higher_intent ? " · mais qualidade" : ""}</p>
    <div className="mt-auto flex flex-wrap gap-2">{children}</div>
  </article>;
}

/** Lead-form templates of the company: create, edit, preview and use in a campaign. Never deleted, only archived. */
export function MetaFormTemplates({ companyId, onUse }: { companyId?: string; onUse: (preset: CampaignTemplate) => void }) {
  const endpoint = `/api/dashboard/meta-form-templates${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [data, setData] = useState<{ templates: Saved[]; suggestions: Suggestion[] } | null>(null), [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [screen, setScreen] = useState(0);
  const load = useCallback(async (signal?: AbortSignal) => {
    const r = await fetch(endpoint, { cache: "no-store", signal }); const d = await r.json();
    if (!r.ok) throw Error(d.error || "Modelos indisponíveis."); return d as { templates: Saved[]; suggestions: Suggestion[] };
  }, [endpoint]);
  useEffect(() => {
    const abort = new AbortController();
    load(abort.signal).then(d => { setData(d); setError(""); }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Modelos indisponíveis."); });
    return () => abort.abort();
  }, [load]);
  async function post(body: Record<string, unknown>) {
    setBusy(true); setError("");
    try { const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json(); if (!r.ok) throw Error(d.error);
      setData(await load()); return true; }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); return false; } finally { setBusy(false); }
  }
  const use = (t: Saved) => onUse({ id: "form_" + t.id, name: t.name, why: "Formulário do seu modelo salvo.", destination: "LEAD_FORM", objective: "OUTCOME_LEADS", budget: 40, days: 14, cta: "SIGN_UP",
    message: t.intro_text || "Deixe seu contato e receba as condições.", headline: t.intro_headline || t.name, questions: t.questions, custom: t.custom_questions, higherIntent: t.higher_intent, afterAction: t.after_action });
  const btn = "inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";
  return <section aria-label="Modelos de formulário" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-semibold text-slate-900">Seus modelos de formulário</h2>
        <p className="max-w-3xl text-xs text-slate-500">Monte uma vez e use em qualquer campanha de formulário: na criação, escolha o modelo e tudo vem preenchido. Você define as perguntas e o que acontece quando a pessoa envia: chamar no WhatsApp, abrir a página de vendas ou a sua equipe chamar.</p></div>
      <button type="button" onClick={() => { setDraft({ ...empty }); setScreen(0); }} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700"><Plus size={15}/>Novo modelo</button>
    </div>
    {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!data && !error && <p role="status" className="text-sm text-slate-500">Carregando modelos…</p>}
    {data && <>
      {data.templates.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">Você ainda não tem modelos. Comece por uma sugestão do seu ramo abaixo ou crie um novo.</p>
        : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.templates.map(t => <Card key={t.id} t={t}>
          <button type="button" className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700" onClick={() => use(t)}>Usar numa campanha</button>
          <button type="button" className={btn} onClick={() => { setDraft({ ...t }); setScreen(0); }}><Pencil size={12}/>Editar</button>
          <button type="button" className={btn} disabled={busy} onClick={() => post({ ...t, id: undefined, name: (t.name + " (cópia)").slice(0, 80) })}><Copy size={12}/>Duplicar</button>
          <button type="button" className={btn} disabled={busy} onClick={() => { if (window.confirm(`Arquivar o modelo "${t.name}"? Ele sai da lista, mas fica guardado.`)) post({ action: "archive", id: t.id }); }}><Archive size={12}/>Arquivar</button>
        </Card>)}</div>}
      {data.suggestions.length > 0 && <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">Sugestões para o seu ramo</h3>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.suggestions.map(s => <Card key={s.source_template} t={{ ...s, after_url: null }}>
          <p className="w-full text-[11px] text-slate-600">{s.why}</p>
          <button type="button" className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700" onClick={() => { setDraft({ ...s, after_url: null }); setScreen(0); }}>Personalizar e salvar</button>
        </Card>)}</div>
      </div>}
    </>}
    {draft && <div role="dialog" aria-modal="true" aria-label="Editar modelo de formulário" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={() => setDraft(null)}>
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-900">{draft.id ? "Editar modelo" : "Novo modelo de formulário"}</h3><button type="button" aria-label="Fechar" onClick={() => setDraft(null)} className="rounded-full p-1.5 hover:bg-slate-100"><X size={16}/></button></div>
        <div className="grid gap-4 md:grid-cols-[1fr_240px]">
          <div className="space-y-3 text-sm">
            <label className="block text-xs font-medium text-slate-600">Nome do modelo<input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" maxLength={80} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Aula experimental"/></label>
            <label className="block text-xs font-medium text-slate-600">Título da abertura<input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" maxLength={80} value={draft.intro_headline ?? ""} onFocus={() => setScreen(0)} onChange={e => setDraft({ ...draft, intro_headline: e.target.value })}/></label>
            <label className="block text-xs font-medium text-slate-600">Texto da abertura (o que a pessoa ganha)<textarea className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" rows={3} maxLength={400} value={draft.intro_text ?? ""} onFocus={() => setScreen(0)} onChange={e => setDraft({ ...draft, intro_text: e.target.value })}/></label>
            <div onFocus={() => setScreen(1)}><p className="text-xs font-medium text-slate-600">Dados de contato</p>
              <div className="mt-1 flex flex-wrap gap-1.5">{(Object.keys(questionLabels) as Question[]).map(q => <button key={q} type="button" aria-pressed={draft.questions.includes(q)} onClick={() => { setScreen(1); setDraft({ ...draft, questions: draft.questions.includes(q) ? draft.questions.filter(x => x !== q) : [...draft.questions, q] }); }} className={`rounded-full px-3 py-1 text-xs ${draft.questions.includes(q) ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{questionLabels[q]}</button>)}</div>
              <CustomQuestions value={draft.custom_questions} onChange={custom_questions => setDraft({ ...draft, custom_questions })}/></div>
            <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={draft.higher_intent} onChange={e => setDraft({ ...draft, higher_intent: e.target.checked })}/><span><b>Mais qualidade</b>: a pessoa revisa e confirma antes de enviar.</span></label>
            <div><p className="text-xs font-medium text-slate-600">Depois que a pessoa enviar</p>
              <div className="mt-1 flex flex-wrap gap-1.5">{(Object.keys(afterLabel) as FormAfter[]).map(k => <button key={k} type="button" aria-pressed={draft.after_action === k} onClick={() => { setScreen(9); setDraft({ ...draft, after_action: k }); }} className={`rounded-full px-3 py-1 text-xs ${draft.after_action === k ? "bg-violet-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"}`}>{afterLabel[k]}</button>)}</div>
              {draft.after_action === "site" && <label className="mt-2 block text-xs font-medium text-slate-600">Link da página (https://)<input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" value={draft.after_url ?? ""} onChange={e => setDraft({ ...draft, after_url: e.target.value })} placeholder="https://"/></label>}
              <p className="mt-1 text-[11px] text-slate-500">{draft.after_action === "whatsapp" ? "Usa o WhatsApp conectado da empresa." : draft.after_action === "team" ? "O cadastro chega no CRM como lead novo para o atendimento retornar." : "Ex.: a página do produto na sua loja."} Em todos os casos o cadastro chega no CRM.</p></div>
          </div>
          <div className="space-y-3"><FormPreview t={draft} screen={screen} onScreen={setScreen}/>
            <button type="button" disabled={busy} onClick={async () => { if (await post({ ...draft })) setDraft(null); }} className="w-full rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? "Salvando…" : "Salvar modelo"}</button>
            {draft.id && <p className="text-center text-[11px] text-slate-500">A versão anterior fica guardada.</p>}</div>
        </div>
      </div>
    </div>}
  </section>;
}
