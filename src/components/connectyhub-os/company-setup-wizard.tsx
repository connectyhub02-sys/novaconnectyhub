"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bot, Check, CircleAlert, Link2, Loader2, MapPin, Pencil, Power, QrCode, Store, Truck, Video } from "lucide-react";
import { brazilianStates } from "@/lib/sales-catalog/shared";
import { delivers, journeyCards, journeySteps, resumeCard, type JourneyStep } from "@/lib/company-profile/journey";
import { activeAnswers, answerIs, describeAnswer, validAnswer, visibleQuestions, type Answers, type AnswerValue, type Question } from "@/lib/company-profile/questions";
import type { LiveSetup } from "@/lib/company-profile/facts";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { createActivityPromptConfig, getAgentPromptTemplate } from "@/lib/whatsapp/agent-prompt-templates";
import type { AgendaShift } from "@/lib/automations/agenda-shift";
import { ActivitySelect } from "./activity-select";
import { AgendaHoursEditor } from "./agenda-hours-editor";
import { StoreDeliveryWizard, summarizeStoreDelivery, type StoreDeliveryInfo } from "./store-delivery-wizard";
import { uiCard, uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

type Data = {
  companyId: string; companyName: string; canEdit: boolean; activity: AgentActivityId | null;
  profile: { answers: Answers; step: JourneyStep; skipped: string[]; finishedAt: string | null; tour: string } | null;
  suggested: Answers; facts: string[]; live: LiveSetup;
  agents: Array<{ id: string; name: string; whatsapp: string | null }>;
  location: { none: boolean; cep: string | null; address: string | null; city: string | null; uf: string | null } | null;
  delivery: StoreDeliveryInfo; person: { name: string; phone: string };
};
type Agenda = { state: "unused" | "ready" | "pending" | "kept"; message: string };
const field = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-[15px] text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";
const link = "text-sm font-medium text-slate-500 hover:text-slate-800";
const starts = { comida: [{ days: [2, 3, 4, 5, 6, 7], start: "18:00", end: "23:00" }], other: [{ days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }] };

async function call<T>(url: string, body: Record<string, unknown>, method = "POST"): Promise<T> {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok || !data) throw new Error(data?.error ?? "Não foi possível concluir. Tente novamente.");
  return data;
}

export function CompanySetupWizard({ review }: { review: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [current, setCurrent] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  /** Changing one answer from the list goes back to the list. */
  const [single, setSingle] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/dashboard/company-profile", { cache: "no-store" });
    if (!response.ok) throw new Error();
    return await response.json() as Data;
  }, []);
  useEffect(() => {
    let alive = true;
    load().then(next => {
      if (!alive) return;
      const saved = { ...next.suggested, ...next.profile?.answers };
      setData(next); setAnswers(saved);
      const cards = journeyCards(next.activity, saved);
      setCurrent(next.profile ? resumeCard(cards, next.profile.step, next.profile.answers) : next.activity ? "address" : "activity");
      setShowReview(Boolean(next.profile?.finishedAt) && review);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [load, review]);

  const cards = useMemo(() => journeyCards(data?.activity ?? null, answers), [data?.activity, answers]);
  const index = Math.max(0, cards.findIndex(card => card.key === current)), card = cards[index];
  useEffect(() => { title.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); }, [current, showReview]);

  if (failed) return <p role="alert" className={`${uiCard} mx-auto max-w-xl p-6 text-sm text-slate-700`}>Não foi possível abrir a configuração. Atualize a página.</p>;
  if (!data) return <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" />Abrindo…</p>;
  if (!data.canEdit) return <p className={`${uiCard} mx-auto max-w-xl p-6 text-sm text-slate-700`}>Só o dono ou um administrador da empresa muda esta configuração.</p>;
  const company = data;

  const send = (body: Record<string, unknown>) => call<{ agenda?: Agenda }>("/api/dashboard/company-profile", { ...body, companyId: company.companyId });
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null);
    try { await work(); } catch (problem) { setError(problem instanceof Error ? problem.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  /** Leaving the questions is what turns the answers into tables, services and an open agenda. */
  async function apply() {
    const result = await send({ action: "apply" });
    if (result.agenda) setAgenda(result.agenda);
    setData(await load());
  }
  async function goAfter(key: string, next: Answers, activity = company.activity) {
    const list = journeyCards(activity, next), at = list.findIndex(item => item.key === key), target = list[Math.min(at + 1, list.length - 1)];
    if (list[at]?.step === "atendimento" && (single || target.step !== "atendimento")) await apply();
    if (single) { setSingle(false); setShowReview(true); return; }
    if (target.step !== list[at]?.step) await send(target.step === "final" ? { action: "finish" } : { action: "save", answers: {}, step: target.step });
    setCurrent(target.key);
  }
  const answer = (question: Question, value: AnswerValue) => run(async () => {
    const next = { ...answers, [question.id]: value };
    await send({ action: "save", answers: { [question.id]: value }, step: "atendimento" });
    setAnswers(next);
    await goAfter(question.id, next);
  });
  /** Not answered now: the agent says nothing about it. */
  const later = () => run(async () => {
    if (card.question && company.profile?.answers[card.question.id] === undefined) {
      const next = { ...answers }; delete next[card.question.id]; setAnswers(next);
      return goAfter(card.key, next);
    }
    await goAfter(card.key, answers);
  });
  const skipStep = () => run(async () => {
    const target = cards.slice(index).find(item => item.step !== card.step) ?? cards.at(-1)!;
    if (card.step === "atendimento") await apply();
    await send(target.step === "final" ? { action: "finish" } : { action: "save", answers: {}, step: target.step, skip: card.step });
    setCurrent(target.key);
  });

  if (showReview) return <Review data={company} answers={activeAnswers(company.activity!, answers)} agenda={agenda} heading={title}
    onEdit={key => { setSingle(true); setShowReview(false); setCurrent(key); }} />;

  const position = journeySteps.findIndex(([step]) => step === card.step);
  const shown = journeySteps.filter(([step]) => step !== "entrega" || delivers(answers));
  const body = card.question ? <QuestionCard key={card.key} question={card.question} value={answers[card.key]} food={answerIs(answers, "dine_in", "sim", "nao")} busy={busy} onAnswer={value => answer(card.question!, value)} />
    : card.key === "activity" ? <ActivityCard value={company.activity} busy={busy} onSave={activity => run(async () => { await send({ action: "activity", activity }); const next = await load(); setData(next); await goAfter("activity", answers, activity); })} />
    : card.key === "address" ? <AddressCard saved={company.location} busy={busy} onError={setError} onSave={location => run(async () => { await send({ action: "location", location }); setData(await load()); await goAfter("address", answers); })} />
    : card.key === "delivery-area" ? <DeliveryCard data={company} answers={answers} busy={busy} onSaved={async () => { setData(await load()); }} onNext={() => run(() => goAfter(card.key, answers))} />
    : card.key === "agent" ? <AgentCard data={company} busy={busy} onNext={() => run(() => goAfter(card.key, answers))} onCreate={(name, person) => run(async () => {
      const template = getAgentPromptTemplate(company.activity);
      await call("/api/dashboard/agents", { companyId: company.companyId, name, sectorName: template.sectorName, roleTitle: template.roleTitle, responsibleHumans: [person], promptTemplateConfig: createActivityPromptConfig(template.id) });
      setData(await load()); await goAfter(card.key, answers);
    })} />
    : card.key === "whatsapp" ? <WhatsappCard data={company} onConnected={async () => setData(await load())} onNext={() => run(() => goAfter(card.key, answers))} busy={busy} />
    : card.key === "networks" ? <NextCard icon={Link2} text="Instagram e Messenger usam o mesmo agente. A conexão abre em Contas conectadas, em outra aba." href="/dashboard/integracoes" label="Conectar Instagram e Facebook" busy={busy} onNext={() => run(() => goAfter(card.key, answers))} />
    : card.key === "google" ? <GoogleCard data={company} busy={busy} onNext={() => run(() => goAfter(card.key, answers))} />
    : <FinalCard data={company} answers={activeAnswers(company.activity!, answers)} agenda={agenda} onReload={async () => setData(await load())} />;
  const heading = card.question?.ask ?? ({ activity: "Qual é o ramo da empresa?", address: "Qual é o endereço?", "delivery-area": "Onde você entrega?", agent: "Quem vai atender?", whatsapp: "Conecte o WhatsApp", networks: "Quer atender também nas redes?", google: "Reuniões por vídeo", final: "Tudo pronto!" } as Record<string, string>)[card.key];
  const help = card.question?.help ?? ({ activity: "Usamos suas respostas para preparar o agente e o painel e para conhecer melhor nossos clientes.", address: "O agente usa para dizer onde a empresa fica e calcular a entrega.", agent: "Dê um nome ao agente e diga quem recebe os pedidos de atendimento humano." } as Record<string, string>)[card.key];

  return <div className="mx-auto w-full max-w-2xl pb-10">
    {single ? null : <ol aria-label="Etapas" className="mb-4 flex gap-1.5">
      {shown.map(([step, name]) => { const at = journeySteps.findIndex(([id]) => id === step); return <li key={step} aria-current={step === card.step ? "step" : undefined} className="min-w-0 flex-1">
        <span className={`block h-1.5 rounded-full ${at <= position ? "bg-blue-600" : "bg-slate-200"}`} />
        <span className={`mt-1.5 truncate text-xs ${step === card.step ? "block font-semibold text-slate-900" : "hidden text-slate-500 sm:block"}`}>{name}</span></li>; })}
    </ol>}
    <section className={`${uiCard} relative overflow-hidden p-5 sm:p-7`}>
      {card.key === "final" ? <Confetti /> : null}
      <h1 ref={title} tabIndex={-1} className="text-xl font-semibold text-slate-900 outline-none sm:text-2xl">{heading}</h1>
      {help ? <p className="mt-1.5 text-sm leading-6 text-slate-600">{help}</p> : null}
      <div className="mt-5">{body}</div>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
    </section>
    {card.key === "final" ? null : <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1">
      {single ? <button type="button" disabled={busy} className={link} onClick={() => { setSingle(false); setShowReview(true); }}>Voltar às respostas</button>
        : index > 0 ? <button type="button" disabled={busy} className={`${link} inline-flex items-center gap-1.5`} onClick={() => { setError(null); setCurrent(cards[index - 1].key); }}><ArrowLeft className="size-4" />Anterior</button> : <span />}
      {single || card.key === "activity" ? null : <span className="flex flex-wrap gap-x-5 gap-y-2">
        <button type="button" disabled={busy} className={link} onClick={() => void later()}>{card.question ? "Pular pergunta" : "Configurar depois"}</button>
        {card.question ? <button type="button" disabled={busy} className={link} onClick={() => void skipStep()}>Configurar tudo depois</button> : null}
      </span>}
    </div>}
  </div>;
}

function Continue({ busy, disabled, onClick, label = "Continuar" }: { busy: boolean; disabled?: boolean; onClick: () => void; label?: string }) {
  return <button type="button" disabled={busy || disabled} onClick={onClick} className={`${uiPrimaryButton} mt-5 w-full justify-center sm:w-auto`}>{busy ? <Loader2 className="size-4 animate-spin" /> : null}{label}{busy ? null : <ArrowRight className="size-4" />}</button>;
}

function QuestionCard({ question, value, food, busy, onAnswer }: { question: Question; value: AnswerValue | undefined; food: boolean; busy: boolean; onAnswer: (value: AnswerValue) => void }) {
  const [many, setMany] = useState<string[]>(Array.isArray(value) && question.kind === "many" ? value as string[] : []);
  const [text, setText] = useState(question.kind === "number" || question.kind === "text" ? String(value ?? "") : "");
  const [hours, setHours] = useState<AgendaShift[]>(question.kind === "hours" && Array.isArray(value) ? value as AgendaShift[] : food ? starts.comida : starts.other);
  const option = "flex w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left text-[15px] font-medium transition disabled:opacity-60 ";
  if (question.kind === "one") return <div className={`grid gap-2.5 ${question.options!.length === 2 ? "grid-cols-2" : "sm:grid-cols-2"}`}>
    {question.options!.map(([id, label]) => <button key={id} type="button" disabled={busy} aria-pressed={value === id} onClick={() => onAnswer(id)}
      className={option + (value === id ? "border-blue-600 bg-blue-50 text-blue-900" : "border-slate-200 text-slate-800 hover:border-blue-300")}>{label}{value === id ? <Check className="size-4 shrink-0" /> : null}</button>)}
  </div>;
  if (question.kind === "many") return <>
    <div className="grid gap-2.5 sm:grid-cols-2">{question.options!.map(([id, label]) => { const on = many.includes(id); return <button key={id} type="button" disabled={busy} aria-pressed={on} onClick={() => setMany(now => now.includes(id) ? now.filter(item => item !== id) : [...now, id])}
      className={option + (on ? "border-blue-600 bg-blue-50 text-blue-900" : "border-slate-200 text-slate-800 hover:border-blue-300")}>{label}<span className={`grid size-5 shrink-0 place-items-center rounded border ${on ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"}`}>{on ? <Check className="size-3.5" /> : null}</span></button>; })}</div>
    <Continue busy={busy} disabled={!many.length} onClick={() => onAnswer(many)} />
  </>;
  if (question.kind === "hours") return <><AgendaHoursEditor value={hours as never} duration={30} weeklyOnly onChange={next => setHours(next as AgendaShift[])} /><Continue busy={busy} disabled={validAnswer(question, hours) === null} onClick={() => onAnswer(hours)} /></>;
  const ready = question.kind === "number" ? text === "" ? null : validAnswer(question, Number(text)) : validAnswer(question, text);
  return <form onSubmit={event => { event.preventDefault(); if (ready !== null && !busy) onAnswer(ready); }}>
    {question.kind === "number"
      ? <label className="flex items-center gap-3 text-[15px] text-slate-600"><input aria-label={question.ask} inputMode="numeric" autoComplete="off" className={`${field} max-w-28 text-center text-lg font-semibold`} value={text} onChange={event => setText(event.target.value.replace(/\D/g, "").slice(0, 4))} />{question.unit}</label>
      : <textarea aria-label={question.ask} rows={3} maxLength={question.max} placeholder={question.placeholder} className={`${field} h-auto py-2.5`} value={text} onChange={event => setText(event.target.value)} />}
    {question.kind === "number" && text !== "" && ready === null ? <p className="mt-2 text-sm text-amber-700">Use um número de {question.min} a {question.max}.</p> : null}
    <Continue busy={busy} disabled={ready === null} onClick={() => { if (ready !== null) onAnswer(ready); }} />
  </form>;
}

function ActivityCard({ value, busy, onSave }: { value: AgentActivityId | null; busy: boolean; onSave: (value: AgentActivityId) => void }) {
  const [choice, setChoice] = useState<AgentActivityId | "">(value ?? "");
  return <><ActivitySelect value={choice} onChange={next => setChoice(next as AgentActivityId)} placeholder="Escolha o ramo da empresa" label="Ramo de atuação" /><Continue busy={busy} disabled={!choice} onClick={() => choice && onSave(choice)} /></>;
}

function AddressCard({ saved, busy, onSave, onError }: { saved: Data["location"]; busy: boolean; onSave: (value: Record<string, unknown>) => void; onError: (text: string | null) => void }) {
  const [none, setNone] = useState(saved?.none ?? false);
  const [row, setRow] = useState({ cep: saved?.cep ?? "", address: saved?.address ?? "", city: saved?.city ?? "", uf: saved?.uf ?? "" });
  const [looking, setLooking] = useState(false);
  async function cep(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    setRow(now => ({ ...now, cep: digits })); onError(null);
    if (digits.length !== 8) return;
    setLooking(true);
    const response = await fetch(`/api/dashboard/billing/address/postal-code?cep=${digits}`).catch(() => null);
    const found = await response?.json().catch(() => null) as { street?: string; neighborhood?: string; city?: string; state?: string; error?: string } | null;
    setLooking(false);
    if (!response?.ok || !found) return onError(found?.error ?? "Busca indisponível. Preencha o endereço.");
    setRow(now => ({ ...now, address: now.address || [found.street, found.neighborhood].filter(Boolean).join(", "), city: found.city || now.city, uf: found.state || now.uf }));
  }
  const label = "block min-w-0 text-sm font-medium text-slate-700";
  return <>
    {none ? null : <div className="grid grid-cols-[1fr_96px] gap-3">
      <label className={label}>CEP<input className={`${field} mt-1`} inputMode="numeric" autoComplete="postal-code" value={row.cep} onChange={event => void cep(event.target.value)} /></label>
      <span className="self-end pb-3">{looking ? <Loader2 className="size-5 animate-spin text-slate-400" /> : null}</span>
      <label className={`${label} col-span-2`}>Endereço com número<input className={`${field} mt-1`} autoComplete="street-address" value={row.address} onChange={event => setRow({ ...row, address: event.target.value })} /></label>
      <label className={label}>Cidade<input className={`${field} mt-1`} value={row.city} onChange={event => setRow({ ...row, city: event.target.value })} /></label>
      <label className={label}>UF<select className={`${field} mt-1`} value={row.uf} onChange={event => setRow({ ...row, uf: event.target.value })}><option value="">—</option>{brazilianStates.map(state => <option key={state.uf} value={state.uf}>{state.uf}</option>)}</select></label>
    </div>}
    <label className="mt-4 flex items-center py-1 gap-3 text-sm text-slate-700"><input type="checkbox" className="size-4 accent-blue-600" checked={none} onChange={event => setNone(event.target.checked)} />Não tenho endereço fixo</label>
    <Continue busy={busy} disabled={!none && (!row.address.trim() || !row.city.trim())} onClick={() => onSave(none ? { none: true } : row)} />
  </>;
}

function DeliveryCard({ data, answers, busy, onSaved, onNext }: { data: Data; answers: Answers; busy: boolean; onSaved: () => Promise<void>; onNext: () => void }) {
  const [open, setOpen] = useState(false);
  const mode = answerIs(answers, "sells_where", "brazil") ? "brasil" as const : answerIs(answers, "sells_where", "both") ? "ambos" as const : "regiao" as const;
  const info = data.delivery.configured ? data.delivery : { ...data.delivery, configured: true, mode, pickup: answerIs(answers, "pickup", "sim") };
  return <>
    <p className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><Truck className="mt-0.5 size-5 shrink-0 text-blue-600" />{data.delivery.configured ? summarizeStoreDelivery(data.delivery) : "Informe a área, a taxa e o prazo. Sem isso, o agente não promete entrega."}</p>
    <div className="flex flex-wrap items-center gap-x-3"><button type="button" className={`${data.delivery.configured ? uiSecondaryButton : uiPrimaryButton} mt-5`} onClick={() => setOpen(true)}><MapPin className="size-4" />{data.delivery.configured ? "Alterar entrega" : "Configurar entrega"}</button>
      {data.delivery.configured ? <Continue busy={busy} onClick={onNext} /> : null}</div>
    {open ? <StoreDeliveryWizard info={info} companyId={data.companyId} activating={false} onClose={() => setOpen(false)} onSaved={async () => { setOpen(false); await onSaved(); }} /> : null}
  </>;
}

function AgentCard({ data, busy, onCreate, onNext }: { data: Data; busy: boolean; onCreate: (name: string, person: { name: string; phone: string }) => void; onNext: () => void }) {
  const [name, setName] = useState(""), [person, setPerson] = useState(data.person);
  if (data.agents.length) return <><p className="flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700"><Bot className="size-5 shrink-0 text-blue-600" />{data.agents.length === 1 ? `${data.agents[0].name} já usa suas respostas.` : `Seus ${data.agents.length} agentes já usam suas respostas.`}</p><Continue busy={busy} onClick={onNext} /></>;
  const label = "block min-w-0 text-sm font-medium text-slate-700";
  return <form onSubmit={event => event.preventDefault()}>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={`${label} sm:col-span-2`}>Nome do agente<input className={`${field} mt-1`} maxLength={60} placeholder="Ex.: Ana" value={name} onChange={event => setName(event.target.value)} /></label>
      <label className={label}>Quem recebe os avisos<input className={`${field} mt-1`} value={person.name} onChange={event => setPerson({ ...person, name: event.target.value })} /></label>
      <label className={label}>WhatsApp dessa pessoa<input className={`${field} mt-1`} inputMode="tel" value={person.phone} onChange={event => setPerson({ ...person, phone: event.target.value })} /></label>
    </div>
    <p className="mt-3 text-xs leading-5 text-slate-500">O agente é criado desligado. Você liga no final.</p>
    <Continue busy={busy} label="Criar agente" disabled={!name.trim() || !person.name.trim() || person.phone.replace(/\D/g, "").length < 10} onClick={() => onCreate(name.trim(), person)} />
  </form>;
}

type Connect = { qrCode?: string | null; pairCode?: string | null; state?: { instance?: { status?: string } | null }; notice?: { tone: string; message: string } };
function WhatsappCard({ data, busy, onConnected, onNext }: { data: Data; busy: boolean; onConnected: () => Promise<void>; onNext: () => void }) {
  const agent = data.agents[0], connected = agent?.whatsapp === "connected";
  const [code, setCode] = useState<string | null>(null), [waiting, setWaiting] = useState(false), [note, setNote] = useState<string | null>(null);
  const done = useRef(onConnected);
  useEffect(() => { done.current = onConnected; });
  const ask = useCallback((action: string) => call<Connect>("/api/dashboard/whatsapp", { action, companyId: data.companyId, agentId: agent?.id }), [agent?.id, data.companyId]);
  useEffect(() => {
    if (!code) return;
    let alive = true, tries = 0, timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const result = await ask("refresh_status").catch(() => null);
      if (!alive) return;
      if (result?.state?.instance?.status === "connected") { setCode(null); await done.current(); return; }
      if (result?.qrCode) setCode(result.qrCode);
      if (++tries < 60) timer = setTimeout(check, tries < 10 ? 3000 : 6000); else { setCode(null); setNote("O código expirou. Gere outro para continuar."); }
    };
    timer = setTimeout(check, 3000);
    return () => { alive = false; clearTimeout(timer); };
  // The code may be renewed while waiting; only its presence starts or stops the check.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(code), ask]);
  if (!agent) return <><p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">Crie o agente no passo anterior para conectar o WhatsApp.</p><Continue busy={busy} onClick={onNext} /></>;
  if (connected) return <><p className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800"><Check className="size-5 shrink-0" />WhatsApp conectado.</p><Continue busy={busy} onClick={onNext} /></>;
  async function connect() {
    setWaiting(true); setNote(null);
    try {
      const result = await ask("connect");
      if (result.state?.instance?.status === "connected") await onConnected();
      else if (result.qrCode) setCode(result.qrCode);
      else setNote(result.notice?.message ?? "O código ainda não chegou. Tente novamente.");
    } catch (problem) { setNote(problem instanceof Error ? problem.message : "Não foi possível gerar o código."); } finally { setWaiting(false); }
  }
  return <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
    <div className="mx-auto grid size-56 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white p-2 sm:mx-0">
      {code ? <Image src={code.startsWith("data:") ? code : `data:image/png;base64,${code}`} alt="QR Code para conectar o WhatsApp" width={208} height={208} unoptimized /> : <QrCode className="size-20 text-slate-200" aria-hidden="true" />}
    </div>
    <div className="min-w-0 text-sm leading-6 text-slate-700">
      <ol className="list-decimal space-y-1 pl-5"><li>Abra o WhatsApp no celular que vai atender.</li><li>Entre em Aparelhos conectados.</li><li>Toque em Conectar aparelho e aponte para o código.</li></ol>
      {code ? <p role="status" className="mt-3 flex items-center gap-2 text-slate-500"><Loader2 className="size-4 animate-spin" />Esperando a leitura…</p>
        : <button type="button" disabled={waiting} onClick={() => void connect()} className={`${uiPrimaryButton} mt-4`}>{waiting ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />}Gerar QR Code</button>}
      {note ? <p role="alert" className="mt-3 text-amber-800">{note}</p> : null}
    </div>
  </div>;
}

function NextCard({ icon: Icon, text, href, label, busy, onNext }: { icon: typeof Link2; text: string; href: string; label: string; busy: boolean; onNext: () => void }) {
  return <><p className="flex items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700"><Icon className="mt-0.5 size-5 shrink-0 text-blue-600" />{text}</p>
    <div className="flex flex-wrap items-center gap-x-3"><a href={href} target="_blank" rel="noreferrer" className={`${uiSecondaryButton} mt-5`}>{label}</a><Continue busy={busy} onClick={onNext} /></div></>;
}

function GoogleCard({ data, busy, onNext }: { data: Data; busy: boolean; onNext: () => void }) {
  if (data.live.meet) return <><p className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800"><Check className="size-5 shrink-0" />Google Meet conectado.</p><Continue busy={busy} onClick={onNext} /></>;
  return <NextCard icon={Video} text="Conecte sua conta Google para o link do Meet ser criado em cada reunião marcada. Sem a conexão, o horário é marcado e sua equipe envia o link." href="/dashboard/integracoes#google-agenda" label="Conectar o Google" busy={busy} onNext={onNext} />;
}

function pendings(data: Data, a: Answers, agenda: Agenda | null) {
  const agent = data.agents[0], list: Array<{ text: string; href: string }> = [];
  if (!agent) list.push({ text: "Criar o agente", href: "/dashboard/whatsapp" });
  else if (agent.whatsapp !== "connected") list.push({ text: "Conectar o WhatsApp", href: "/dashboard/whatsapp" });
  if (agenda?.state === "pending" || agenda?.state === "kept") list.push({ text: agenda.message, href: "/dashboard/agenda" });
  if (delivers(a) && !data.delivery.configured) list.push({ text: "Definir área, taxa e prazo de entrega", href: "/dashboard/comecar?revisar=1" });
  if (delivers(a) || answerIs(a, "dine_in", "sim") || answerIs(a, "offers", "product", "both") || answerIs(a, "sells_where", "store")) list.push({ text: "Conferir os produtos e preços do catálogo", href: "/dashboard/links" });
  if (answerIs(a, "video", "sim") && !data.live.meet) list.push({ text: "Conectar o Google para criar links do Meet", href: "/dashboard/integracoes#google-agenda" });
  if (answerIs(a, "accepts_calls", "sim")) list.push({ text: "Ativar o atendimento por voz nas ligações", href: "/dashboard/voz" });
  if (Array.isArray(a.payments) && (a.payments as string[]).some(id => id === "pix" || id === "card" || id === "boleto")) list.push({ text: "Conferir a conta que recebe os pagamentos", href: "/dashboard/integracoes" });
  return list;
}

function FinalCard({ data, answers, agenda, onReload }: { data: Data; answers: Answers; agenda: Agenda | null; onReload: () => Promise<void> }) {
  const agent = data.agents[0], connected = agent?.whatsapp === "connected";
  const [power, setPower] = useState<"off" | "saving" | "on">("off"), [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!agent) return;
    fetch(`/api/dashboard/whatsapp?agentId=${encodeURIComponent(agent.id)}`, { cache: "no-store" }).then(response => response.ok ? response.json() : null)
      .then((state: { behavior?: { agentEnabled?: boolean } } | null) => { if (state?.behavior?.agentEnabled) setPower("on"); }).catch(() => {});
  }, [agent]);
  async function turnOn() {
    setPower("saving"); setProblem(null);
    try {
      const state = await fetch(`/api/dashboard/whatsapp?agentId=${encodeURIComponent(agent.id)}`, { cache: "no-store" }).then(response => response.json()) as { behavior?: Record<string, unknown> };
      if (!state.behavior) throw new Error("Não foi possível abrir o agente.");
      await call("/api/dashboard/whatsapp", { companyId: data.companyId, agentId: agent.id, behavior: { ...state.behavior, agentEnabled: true } }, "PATCH");
      setPower("on"); await onReload();
    } catch (error) { setPower("off"); setProblem(error instanceof Error ? error.message : "Não foi possível ligar o agente."); }
  }
  const missing = pendings(data, answers, agenda);
  return <div className="space-y-5">
    <p className="text-sm leading-6 text-slate-600">{data.companyName} está configurada. Suas respostas já fazem parte do atendimento.</p>
    {agenda?.state === "ready" ? <p className="flex items-center gap-2.5 text-sm font-medium text-emerald-800"><Check className="size-4 shrink-0" />{agenda.message}</p> : null}
    {connected ? power === "on" ? <p className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800"><Check className="size-5" />Atendimento de {agent.name} ligado.</p>
      : <div className="rounded-xl border border-slate-200 p-4"><p className="text-sm text-slate-700">O atendimento de {agent.name} está desligado. Ao ligar, os clientes passam a receber respostas no WhatsApp.</p>
        <button type="button" disabled={power === "saving"} onClick={() => void turnOn()} className={`${uiPrimaryButton} mt-3`}>{power === "saving" ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}Ligar o agente agora</button>
        {problem ? <p role="alert" className="mt-2 text-sm text-red-700">{problem}</p> : null}</div> : null}
    {missing.length ? <Pending items={missing} /> : null}
    <div className="flex flex-wrap gap-2"><Link href="/dashboard?orientacao=1" className={uiPrimaryButton}>Conhecer o painel<ArrowRight className="size-4" /></Link><Link href="/dashboard" className={uiSecondaryButton}>Ir para o início</Link></div>
  </div>;
}

function Pending({ items }: { items: Array<{ text: string; href: string }> }) {
  return <div><h2 className="text-sm font-semibold text-slate-900">Falta fazer</h2><ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
    {items.map(item => <li key={item.text}><Link href={item.href} className="flex items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-slate-50"><CircleAlert className="size-4 shrink-0 text-amber-600" /><span className="min-w-0 flex-1">{item.text}</span><ArrowRight className="size-4 shrink-0 text-slate-400" /></Link></li>)}</ul></div>;
}

function Review({ data, answers, agenda, heading, onEdit }: { data: Data; answers: Answers; agenda: Agenda | null; heading: React.RefObject<HTMLHeadingElement | null>; onEdit: (key: string) => void }) {
  const [tab, setTab] = useState<"answers" | "agent">("answers");
  const row = (key: string, ask: string, value: string | null, icon?: ReactNode) => <li key={key}><button type="button" onClick={() => onEdit(key)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
    {icon}<span className="min-w-0 flex-1"><span className="block text-sm text-slate-500">{ask}</span><span className={`block text-[15px] font-medium ${value ? "text-slate-900" : "text-amber-700"}`}>{value ?? "Sem resposta"}</span></span><Pencil className="size-4 shrink-0 text-slate-400" aria-hidden="true" /></button></li>;
  const missing = pendings(data, answers, agenda), place = data.location;
  return <div className="mx-auto w-full max-w-3xl space-y-4 pb-10">
    <header><h1 ref={heading} tabIndex={-1} className="text-xl font-semibold text-slate-900 outline-none sm:text-2xl">Como atendo</h1><p className="mt-1 text-sm text-slate-600">Toque em uma resposta para mudar. O agente segue a mudança na próxima conversa.</p></header>
    <div role="tablist" aria-label="Como atendo" className="flex gap-1 rounded-xl bg-slate-100 p-1">{([["answers", "Minhas respostas"], ["agent", "O que o agente entende"]] as const).map(([id, name]) =>
      <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-1 rounded-lg px-2 py-2 text-sm font-semibold ${tab === id ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"}`}>{name}</button>)}</div>
    {tab === "answers" ? <ul className={`${uiCard} divide-y divide-slate-100 overflow-hidden`}>
      {row("address", "Endereço", place ? place.none ? "Sem endereço fixo" : [place.address, place.city, place.uf].filter(Boolean).join(", ") : null, <Store className="size-4 shrink-0 text-slate-400" aria-hidden="true" />)}
      {visibleQuestions(data.activity!, answers).filter(question => question.use !== "interno").map(question => row(question.id, question.ask, answers[question.id] === undefined ? null : describeAnswer(question, answers[question.id]!)))}
      {delivers(answers) ? row("delivery-area", "Área de entrega", data.delivery.configured ? summarizeStoreDelivery(data.delivery) : null) : null}
    </ul> : <div className={`${uiCard} p-5`}>{data.facts.length ? <ul className="space-y-2.5">{data.facts.map(line => <li key={line} className="flex gap-2.5 text-sm leading-6 text-slate-700"><Check className="mt-1 size-4 shrink-0 text-emerald-600" />{line}</li>)}</ul> : <p className="text-sm text-slate-600">Responda às perguntas para o agente saber como a empresa atende.</p>}
      <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">O texto que você escreveu no agente continua valendo. Se ele disser o contrário de uma resposta, ajuste um dos dois.</p></div>}
    {agenda ? <p role="status" className={`${uiCard} px-4 py-3 text-sm text-slate-700`}>{agenda.message}</p> : null}
    {missing.length ? <Pending items={missing} /> : null}
  </div>;
}

const colors = ["#2563EB", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6"];
function Confetti() {
  return <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden motion-reduce:hidden">
    <style>{"@keyframes ch-confetti{0%{transform:translateY(-24px) rotate(0);opacity:1}100%{transform:translateY(560px) rotate(720deg);opacity:0}}"}</style>
    {Array.from({ length: 44 }, (_, i) => <span key={i} className="absolute top-0 block" style={{ left: `${(i * 37) % 100}%`, width: 6 + i % 4, height: 10 + i % 5, borderRadius: i % 3 ? 2 : 9, background: colors[i % colors.length], animation: `ch-confetti ${2.2 + (i % 7) * 0.3}s ease-in ${(i % 11) * 0.12}s 1 both` }} />)}
  </div>;
}
