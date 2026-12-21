"use client";
import { useCallback, useEffect, useState } from "react";
import { Archive, CheckCircle2, ClipboardList, Copy, Pencil, Play, Plus, RotateCcw, X } from "lucide-react";
import type { CampaignTemplate } from "@/lib/meta/campaign-templates";
import { CustomQuestions, questionLabels, type CustomQuestion, type FormAfter, type Question } from "./meta-ad-parts";

type Saved = { id: string; name: string; intro_headline: string | null; intro_text: string | null; questions: Question[]; custom_questions: CustomQuestion[];
  higher_intent: boolean; after_action: FormAfter; after_url: string | null; source_template: string | null };
type Suggestion = Omit<Saved, "id" | "after_url"> & { how: string[]; why: string };
type Draft = Omit<Saved, "id"> & { id?: string };
type Step = "intro" | "questions" | "review" | "thanks";
const afterLabel: Record<FormAfter, string> = { whatsapp: "Chama no WhatsApp", site: "Abre a página de vendas", team: "Nossa equipe chama" };
const afterButton: Record<FormAfter, string> = { whatsapp: "Falar no WhatsApp", site: "Ver agora", team: "Conhecer a empresa" };
const afterMessage: Record<FormAfter, string> = { team: "Nossa equipe vai falar com você em breve pelo WhatsApp.", whatsapp: "Toque no botão para falar agora com a gente no WhatsApp.", site: "Toque no botão para ver as condições e os detalhes." };
const empty: Draft = { name: "", intro_headline: "", intro_text: "", questions: ["FULL_NAME", "PHONE"], custom_questions: [], higher_intent: false, after_action: "whatsapp", after_url: null, source_template: null };
const stepsOf = (t: Draft): Step[] => t.higher_intent ? ["intro", "questions", "review", "thanks"] : ["intro", "questions", "thanks"];
const stepLabel: Record<Step, string> = { intro: "Abertura", questions: "Perguntas", review: "Revisão", thanks: "Agradecimento" };
const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

function invalid(q: Question, v: string) {
  if (!v.trim()) return "Preencha este campo.";
  if (q === "PHONE" && v.replace(/\D/g, "").length < 10) return "Telefone com DDD.";
  if (q === "EMAIL" && !/^\S+@\S+\.\S+$/.test(v.trim())) return "E-mail inválido.";
  return "";
}

/** The form exactly as the person fills it in the Meta: type, choose, review and send. Nothing is saved or sent. */
export function FormTester({ t, brand = "Sua empresa", step: controlled, onStep }: { t: Draft; brand?: string; step?: Step; onStep?: (s: Step) => void }) {
  const steps = stepsOf(t);
  const [own, setOwn] = useState<Step>("intro");
  const raw = controlled ?? own, step = steps.includes(raw) ? raw : raw === "review" ? "thanks" : "intro";
  const go = (s: Step) => { setOwn(s); onStep?.(s); };
  const [answers, setAnswers] = useState<Record<string, string>>({}), [tried, setTried] = useState(false);
  const errors = Object.fromEntries([
    ...t.questions.map(q => [q, invalid(q, answers[q] ?? "")]),
    ...t.custom_questions.map((c, i) => [`c${i}`, (answers[`c${i}`] ?? "").trim() ? "" : c.options.length ? "Escolha uma opção." : "Preencha este campo."]),
  ]);
  const ok = Object.values(errors).every(e => !e);
  const index = steps.indexOf(step);
  function next() {
    if (step === "questions" && !ok) { setTried(true); return; }
    go(steps[Math.min(index + 1, steps.length - 1)]);
  }
  function restart() { setAnswers({}); setTried(false); go("intro"); }
  const set = (k: string, v: string) => setAnswers(a => ({ ...a, [k]: v }));
  return <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
    <div className="h-1 bg-slate-100"><div className="h-1 bg-blue-600 transition-all" style={{ width: `${((index + 1) / steps.length) * 100}%` }}/></div>
    <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
      <span className="flex size-7 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">{brand.slice(0, 1).toUpperCase()}</span>
      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-900">{brand}</span>
      <span className="text-[11px] text-slate-500">{index + 1} de {steps.length}</span>
    </div>
    <div className="min-h-[300px] p-4">
      {step === "intro" && <div className="space-y-3">
        <h4 className="text-lg font-semibold leading-snug text-slate-900">{t.intro_headline || t.name || "Título do formulário"}</h4>
        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{t.intro_text || "Texto de abertura: o que a pessoa ganha ao deixar o contato."}</p>
      </div>}
      {step === "questions" && <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-900">Preencha seus dados</p>
        {t.questions.map(q => <label key={q} className="block text-xs font-medium text-slate-700">{questionLabels[q]}
          <input className={`${field} mt-1 ${tried && errors[q] ? "border-red-400" : ""}`} inputMode={q === "PHONE" ? "tel" : q === "EMAIL" ? "email" : "text"}
            placeholder={q === "PHONE" ? "(11) 99999-9999" : q === "EMAIL" ? "voce@email.com" : ""} value={answers[q] ?? ""} onChange={e => set(q, e.target.value)}/>
          {tried && errors[q] && <span className="mt-0.5 block text-[11px] font-normal text-red-600">{errors[q]}</span>}</label>)}
        {t.custom_questions.map((c, i) => { const k = `c${i}`; return <fieldset key={k} className="space-y-1">
          <legend className="text-xs font-medium text-slate-700">{c.label}</legend>
          {c.options.length ? <div className="space-y-1">{c.options.map(o => <label key={o} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${answers[k] === o ? "border-blue-500 bg-blue-50 text-blue-900" : "border-slate-200 text-slate-800 hover:bg-slate-50"}`}>
            <input type="radio" name={k} className="accent-blue-600" checked={answers[k] === o} onChange={() => set(k, o)}/>{o}</label>)}</div>
            : <input className={`${field} ${tried && errors[k] ? "border-red-400" : ""}`} value={answers[k] ?? ""} onChange={e => set(k, e.target.value)}/>}
          {tried && errors[k] && <span className="block text-[11px] text-red-600">{errors[k]}</span>}
        </fieldset>; })}
      </div>}
      {step === "review" && <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-900">Confira seus dados antes de enviar</p>
        <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
          {t.questions.map(q => <div key={q} className="flex justify-between gap-3 px-3 py-2"><dt className="text-slate-500">{questionLabels[q]}</dt><dd className="text-right font-medium text-slate-900">{answers[q]}</dd></div>)}
          {t.custom_questions.map((c, i) => <div key={i} className="flex justify-between gap-3 px-3 py-2"><dt className="text-slate-500">{c.label}</dt><dd className="text-right font-medium text-slate-900">{answers[`c${i}`]}</dd></div>)}
        </dl>
        <button type="button" onClick={() => go("questions")} className="text-xs font-medium text-blue-700 hover:underline">Editar respostas</button>
      </div>}
      {step === "thanks" && <div className="space-y-3 pt-6 text-center">
        <CheckCircle2 size={40} className="mx-auto text-emerald-600"/>
        <h4 className="text-lg font-semibold text-slate-900">Recebemos seu cadastro!</h4>
        <p className="text-sm text-slate-700">{afterMessage[t.after_action]}</p>
        <p className="text-[11px] text-slate-500">No anúncio real, o botão abaixo {t.after_action === "site" ? "abre a sua página de vendas" : "abre o WhatsApp da empresa"}. Neste teste nada é enviado.</p>
      </div>}
    </div>
    <div className="flex items-center gap-2 border-t border-slate-100 p-3">
      {step === "thanks"
        ? <><span className={`flex-1 rounded-lg py-2.5 text-center text-sm font-semibold text-white ${t.after_action === "whatsapp" ? "bg-emerald-600" : "bg-blue-600"}`}>{afterButton[t.after_action]}</span>
          <button type="button" onClick={restart} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><RotateCcw size={14}/>Testar de novo</button></>
        : <>{index > 0 && <button type="button" onClick={() => go(steps[index - 1])} className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Voltar</button>}
          <button type="button" onClick={next} className="flex-1 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">{step === "intro" ? "Continuar" : step === "review" || !t.higher_intent ? "Enviar" : "Revisar"}</button></>}
    </div>
  </div>;
}

/** Customer path for a form: numbered steps. */
function FormFlow({ t }: { t: Draft }) {
  const steps = ["Anúncio", "Formulário", afterLabel[t.after_action], "Lead no CRM"];
  return <ol aria-label="Caminho do cliente" className="flex items-start">{steps.map((s, i) => <li key={s} className="relative flex flex-1 flex-col items-center text-center">
    {i > 0 && <span aria-hidden className="absolute right-1/2 top-3 h-0.5 w-full -translate-y-1/2 bg-blue-200"/>}
    <span className="relative z-10 flex size-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white ring-4 ring-white">{i + 1}</span>
    <span className="mt-1 px-1 text-[11px] font-medium leading-tight text-slate-800">{s}</span></li>)}</ol>;
}

function Card({ t, why, primary, children }: { t: Draft; why?: string; primary: React.ReactNode; children?: React.ReactNode }) {
  return <article className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:shadow-md">
    <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"><ClipboardList size={12}/>Formulário</span>
      {t.higher_intent && <span className="text-[11px] font-medium text-slate-500">Mais qualidade</span>}
    </div>
    <div><h3 className="text-base font-semibold text-slate-900">{t.name}</h3>{why && <p className="mt-0.5 text-sm leading-5 text-slate-600">{why}</p>}</div>
    <div className="rounded-lg border-l-4 border-blue-600 bg-slate-50 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Abertura do formulário</p>
      <p className="text-sm font-semibold text-slate-900">“{t.intro_headline || t.name}”</p>
      {t.intro_text && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{t.intro_text}</p>}
    </div>
    <div><p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Perguntas</p>
      <div className="flex flex-wrap gap-1">{[...t.questions.map(q => questionLabels[q]), ...t.custom_questions.map(c => c.label)].map(q => <span key={q} className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700">{q}</span>)}</div></div>
    <FormFlow t={t}/>
    <div className="mt-auto space-y-2 pt-1">{primary}{children && <div className="flex flex-wrap gap-x-3 gap-y-1">{children}</div>}</div>
  </article>;
}

/** Lead-form templates of the company: create, edit, test like in the Meta, and use in a campaign. Never deleted, only archived. */
export function MetaFormTemplates({ companyId, onUse }: { companyId?: string; onUse: (preset: CampaignTemplate) => void }) {
  const endpoint = `/api/dashboard/meta-form-templates${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [data, setData] = useState<{ templates: Saved[]; suggestions: Suggestion[] } | null>(null), [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null), [busy, setBusy] = useState(false), [screen, setScreen] = useState<Step>("intro");
  const [testing, setTesting] = useState<Draft | null>(null);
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
  const edit = (d: Draft) => { setDraft(d); setScreen("intro"); };
  const link = "inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40";
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-xs font-medium ${on ? "bg-blue-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"}`;
  return <section aria-label="Modelos de formulário" className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-4">
      <div><h2 className="text-lg font-semibold text-slate-900">Modelos de formulário</h2>
        <p className="mt-0.5 max-w-3xl text-sm text-slate-600">Monte uma vez e use em qualquer campanha de cadastro. Teste como o cliente vai preencher, defina as perguntas e o que acontece depois: chamar no WhatsApp, abrir a página de vendas ou a sua equipe retornar.</p></div>
      <button type="button" onClick={() => edit({ ...empty })} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"><Plus size={15}/>Novo modelo</button>
    </header>
    {error && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!data && !error && <p role="status" className="text-sm text-slate-500">Carregando modelos…</p>}
    {data && <>
      <div className="space-y-2"><h3 className="text-sm font-semibold text-slate-900">Seus modelos</h3>
        {data.templates.length === 0 ? <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">Você ainda não tem modelos. Teste uma sugestão do seu ramo abaixo e salve com o seu jeito, ou crie um novo.</p>
          : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.templates.map(t => <Card key={t.id} t={t} primary={<div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setTesting(t)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Play size={14}/>Testar</button>
            <button type="button" onClick={() => use(t)} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Usar numa campanha</button></div>}>
            <button type="button" className={link} onClick={() => edit({ ...t })}><Pencil size={12}/>Editar</button>
            <button type="button" className={link} disabled={busy} onClick={() => post({ ...t, id: undefined, name: (t.name + " (cópia)").slice(0, 80) })}><Copy size={12}/>Duplicar</button>
            <button type="button" className={link} disabled={busy} onClick={() => { if (window.confirm(`Arquivar o modelo "${t.name}"? Ele sai da lista, mas fica guardado.`)) post({ action: "archive", id: t.id }); }}><Archive size={12}/>Arquivar</button>
          </Card>)}</div>}</div>
      {data.suggestions.length > 0 && <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">Sugestões para o seu ramo</h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.suggestions.map(s => <Card key={s.source_template} t={{ ...s, after_url: null }} why={s.why} primary={<div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setTesting({ ...s, after_url: null })} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"><Play size={14}/>Testar</button>
          <button type="button" onClick={() => edit({ ...s, after_url: null })} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700">Personalizar e salvar</button></div>}/>)}</div>
      </div>}
    </>}
    {testing && <div role="dialog" aria-modal="true" aria-label={`Testar formulário: ${testing.name}`} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={() => setTesting(null)}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between text-white"><p className="text-sm font-semibold">Teste do formulário · {testing.name}</p><button type="button" aria-label="Fechar" onClick={() => setTesting(null)} className="rounded-full bg-white/15 p-1.5 hover:bg-white/25"><X size={16}/></button></div>
        <FormTester t={testing}/>
        <p className="mt-2 text-center text-xs text-white/90">Preencha como o seu cliente faria. Nada é salvo ou enviado.</p>
      </div>
    </div>}
    {draft && <div role="dialog" aria-modal="true" aria-label="Editar modelo de formulário" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={() => setDraft(null)}>
      <div className="max-h-[92vh] w-full max-w-6xl overflow-y-auto overflow-x-hidden rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h3 className="text-lg font-semibold text-slate-900">{draft.id ? "Editar modelo de formulário" : "Novo modelo de formulário"}</h3><button type="button" aria-label="Fechar" onClick={() => setDraft(null)} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18}/></button></header>
        <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-5 text-sm">
            <fieldset className="space-y-3"><legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">1. Abertura</legend>
              <label className="block text-xs font-medium text-slate-700">Nome do modelo (só para você)<input className={`${field} mt-1`} maxLength={80} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Ex.: Aula experimental"/></label>
              <label className="block text-xs font-medium text-slate-700">Título que o cliente vê<input className={`${field} mt-1`} maxLength={80} value={draft.intro_headline ?? ""} onFocus={() => setScreen("intro")} onChange={e => setDraft({ ...draft, intro_headline: e.target.value })}/></label>
              <label className="block text-xs font-medium text-slate-700">Texto da abertura (o que a pessoa ganha)<textarea className={`${field} mt-1`} rows={3} maxLength={400} value={draft.intro_text ?? ""} onFocus={() => setScreen("intro")} onChange={e => setDraft({ ...draft, intro_text: e.target.value })}/></label>
            </fieldset>
            <fieldset className="space-y-2" onFocus={() => setScreen("questions")}><legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">2. Perguntas</legend>
              <p className="text-xs font-medium text-slate-700">Dados de contato</p>
              <div className="flex flex-wrap gap-1.5">{(Object.keys(questionLabels) as Question[]).map(q => <button key={q} type="button" aria-pressed={draft.questions.includes(q)} onClick={() => { setScreen("questions"); setDraft({ ...draft, questions: draft.questions.includes(q) ? draft.questions.filter(x => x !== q) : [...draft.questions, q] }); }} className={chip(draft.questions.includes(q))}>{questionLabels[q]}</button>)}</div>
              <CustomQuestions value={draft.custom_questions} onChange={custom_questions => setDraft({ ...draft, custom_questions })}/>
              <label className="flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-xs text-slate-700"><input type="checkbox" className="mt-0.5 accent-blue-600" checked={draft.higher_intent} onChange={e => { setDraft({ ...draft, higher_intent: e.target.checked }); if (e.target.checked) setScreen("review"); }}/><span><b className="text-slate-900">Mais qualidade:</b> a pessoa revisa e confirma antes de enviar. Chegam menos cadastros, porém mais interessados.</span></label>
            </fieldset>
            <fieldset className="space-y-2"><legend className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">3. Depois que a pessoa enviar</legend>
              <div className="flex flex-wrap gap-1.5">{(Object.keys(afterLabel) as FormAfter[]).map(k => <button key={k} type="button" aria-pressed={draft.after_action === k} onClick={() => { setScreen("thanks"); setDraft({ ...draft, after_action: k }); }} className={chip(draft.after_action === k)}>{afterLabel[k]}</button>)}</div>
              {draft.after_action === "site" && <label className="block text-xs font-medium text-slate-700">Link da página (https://)<input className={`${field} mt-1`} value={draft.after_url ?? ""} onChange={e => setDraft({ ...draft, after_url: e.target.value })} placeholder="https://"/></label>}
              <p className="text-xs text-slate-500">{draft.after_action === "whatsapp" ? "Usa o WhatsApp conectado da empresa." : draft.after_action === "team" ? "O cadastro chega no CRM como lead novo para o atendimento retornar." : "Ex.: a página do produto na sua loja."} Em todos os casos o cadastro chega no CRM.</p>
            </fieldset>
          </div>
          <div className="space-y-3 lg:sticky lg:top-0 lg:self-start">
            <div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Teste ao vivo</p>
              <div className="flex gap-1">{stepsOf(draft).map(s => <button key={s} type="button" onClick={() => setScreen(s)} className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${screen === s ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{stepLabel[s]}</button>)}</div></div>
            <FormTester t={draft} step={screen} onStep={setScreen}/>
            <button type="button" disabled={busy} onClick={async () => { if (await post({ ...draft })) setDraft(null); }} className="w-full rounded-lg bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? "Salvando…" : "Salvar modelo"}</button>
            {draft.id && <p className="text-center text-[11px] text-slate-500">A versão anterior fica guardada.</p>}
          </div>
        </div>
      </div>
    </div>}
  </section>;
}
