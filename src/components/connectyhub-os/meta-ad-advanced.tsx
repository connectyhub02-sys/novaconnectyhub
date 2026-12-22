"use client";
import { useEffect, useState } from "react";
import { CalendarClock, FileText, Rocket, X } from "lucide-react";
import { brl, type AdDestination } from "@/lib/meta/ad-options";
import { MIN_ROAS } from "@/lib/meta/ads-planning-model";
import { bidStrategies, valueBidStrategies, describeStart, objectiveChoices, type Interest } from "@/lib/meta/ad-structure";
import { attributionChoices, type Attribution } from "@/lib/meta/ads-rules-model";
import { initialPlacements, toPlacements, type PlacementState } from "./meta-placements";
import { adInput, MoneyInput } from "./meta-ad-parts";

const option = (active: boolean) => `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`;
const label = "block text-xs font-medium text-slate-600";
const chip = (active: boolean) => `rounded-full px-3 py-1 text-xs ${active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`;

/* ---------- Structure: objective, optimization, budget and bidding ---------- */

export type Structure = { objective: string; goalIndex: number; budgetMode: "ADSET" | "CAMPAIGN"; budgetType: "daily" | "total"; bid: string; bidAmount: number;
  /** Minimum return per R$ 1, only with the "highest value" goal. */
  minRoas?: number;
  /** Conversion window for website goals measured by the Pixel (Meta's default when absent). */
  attribution?: Attribution };
export const initialStructure = (destination: AdDestination): Structure =>
  ({ objective: objectiveChoices[destination][0].objective, goalIndex: 0, budgetMode: "ADSET", budgetType: "daily", bid: "LOWEST_COST_WITHOUT_CAP", bidAmount: 0 });
export function structureGoal(destination: AdDestination, s: Structure) {
  const choice = objectiveChoices[destination].find(c => c.objective === s.objective) ?? objectiveChoices[destination][0];
  return choice.goals[s.goalIndex] ?? choice.goals[0];
}
/** Keeps the structure valid when the destination changes (e.g. WhatsApp has no "Reconhecimento"). */
export function fitStructure(destination: AdDestination, s: Structure): Structure {
  const fitted = objectiveChoices[destination].some(c => c.objective === s.objective) ? s : { ...s, objective: objectiveChoices[destination][0].objective, goalIndex: 0 };
  // The highest-value goal and the other goals do not share cost caps and minimum return.
  const allowed = (structureGoal(destination, fitted).value === "VALUE" ? valueBidStrategies : bidStrategies).some(b => b.value === fitted.bid);
  return allowed ? fitted : { ...fitted, bid: "LOWEST_COST_WITHOUT_CAP", bidAmount: 0 };
}

export function StructureFields({ destination, value, onChange, pixelReady }: { destination: AdDestination; value: Structure; onChange: (v: Structure) => void; pixelReady: boolean }) {
  const choices = objectiveChoices[destination];
  const current = choices.find(c => c.objective === value.objective) ?? choices[0];
  const goal = current.goals[value.goalIndex] ?? current.goals[0];
  return <div className="space-y-3">
    <div><p className={label}>Objetivo da campanha</p>
      <div className="mt-1 grid gap-2 sm:grid-cols-2">{choices.map(c =>
        <button key={c.objective} type="button" onClick={() => onChange({ ...value, objective: c.objective, goalIndex: 0 })} className={option(c.objective === current.objective)}>
          <span><b className="block text-sm">{c.label}</b><span className="text-xs text-slate-500">{c.hint}</span></span></button>)}</div>
    </div>
    {current.goals.length > 1 && <label className={label}>A Meta deve buscar
      <select className={adInput} value={value.goalIndex} onChange={e => onChange({ ...value, goalIndex: Number(e.target.value) })}>
        {current.goals.map((g, i) => <option key={g.label} value={i}>{g.label}</option>)}</select></label>}
    {goal.pixelEvent && !pixelReady && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Esta meta usa o Pixel. Conecte o Pixel na aba Medição e pixel antes de criar.</p>}
    {goal.pixelEvent && <label className={label}>Janela de atribuição
      <select className={adInput} value={value.attribution ?? "7c1v"} onChange={e => onChange({ ...value, attribution: e.target.value as Attribution })}>
        {(Object.keys(attributionChoices) as Attribution[]).map(k => <option key={k} value={k}>{attributionChoices[k].label}</option>)}</select>
      <span className="mt-1 block font-normal text-slate-400">Quanto tempo depois de clicar ou ver o anúncio a compra ou cadastro ainda conta como resultado dele.</span></label>}
    <div className="grid gap-2 sm:grid-cols-2">
      <div><p className={label}>Onde fica a verba</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <button type="button" className={chip(value.budgetMode === "ADSET")} onClick={() => onChange({ ...value, budgetMode: "ADSET" })}>No público (ABO)</button>
          <button type="button" className={chip(value.budgetMode === "CAMPAIGN")} onClick={() => onChange({ ...value, budgetMode: "CAMPAIGN" })}>Na campanha (CBO)</button>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">{value.budgetMode === "CAMPAIGN" ? "A Meta distribui a verba entre os públicos que rendem mais." : "Cada público tem a sua verba fixa. Bom para testar."}</p>
      </div>
      <div><p className={label}>Tipo de verba</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <button type="button" className={chip(value.budgetType === "daily")} onClick={() => onChange({ ...value, budgetType: "daily" })}>Por dia</button>
          <button type="button" className={chip(value.budgetType === "total")} onClick={() => onChange({ ...value, budgetType: "total" })}>Total do período</button>
        </div>
        <p className="mt-1 text-[11px] text-slate-500">{value.budgetType === "total" ? "Um valor para o período inteiro; a Meta gasta mais nos dias bons." : "O mesmo limite todos os dias."}</p>
      </div>
    </div>
    <label className={label}>Lance
      <select className={adInput} value={value.bid} onChange={e => onChange({ ...value, bid: e.target.value })}>
        {(goal.value === "VALUE" ? valueBidStrategies : bidStrategies).map(b => <option key={b.value} value={b.value}>{b.label}</option>)}</select></label>
    {goal.value === "VALUE" && <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">A Meta procura quem gasta mais, não só quem compra. Precisa que a loja já registre compras com valor pelo Pixel; com poucas vendas, prefira a meta Compras.</p>}
    {value.bid === MIN_ROAS && <label className={label}>Retorno mínimo<input className={adInput} type="number" min={0.01} max={1000} step={0.1} placeholder="Ex.: 2" value={value.minRoas ?? ""} onChange={e => onChange({ ...value, minRoas: Number(e.target.value) || undefined })}/>
      <span className="mt-1 block font-normal text-slate-400">2 quer dizer R$ 2 em vendas para cada R$ 1 gasto. Alto demais, o anúncio pode não aparecer.</span></label>}
    {value.bid !== "LOWEST_COST_WITHOUT_CAP" && value.bid !== MIN_ROAS && <MoneyInput label={value.bid === "COST_CAP" ? "Custo-alvo por resultado" : "Lance máximo"} value={value.bidAmount} onChange={v => onChange({ ...value, bidAmount: v })}
      hint="A Meta tenta não passar deste valor. Muito baixo pode deixar a campanha sem entrega."/>}
  </div>;
}

/* ---------- Audience: age, gender, interests, saved audiences and placements ---------- */

export type AudienceState = { ageMin: number; ageMax: number; gender: "all" | "1" | "2"; interests: Interest[]; include: string[]; exclude: string[]; advantage: boolean; placements: PlacementState; zips: string };
export const initialAudience: AudienceState = { ageMin: 18, ageMax: 65, gender: "all", interests: [], include: [], exclude: [], advantage: true, placements: initialPlacements, zips: "" };
type SavedAudience = { id: string; name: string; subtype: string; size: number | null };

/** What the API receives in "audience". Special categories send only saved audiences and placements. */
export function audienceBody(a: AudienceState, special: boolean) {
  const zips = a.zips.split(/[\s,;]+/).map(z => z.trim()).filter(Boolean);
  return {
    ...(special ? {} : { ageMin: a.ageMin, ageMax: a.ageMax, ...(a.gender === "all" ? {} : { genders: [Number(a.gender)] }), interests: a.interests, advantageAudience: a.advantage, ...(zips.length ? { zips } : {}) }),
    customAudiences: a.include, excludedAudiences: a.exclude,
    placements: toPlacements(a.placements),
  };
}

export function AudienceFields({ url, value, onChange, special }: { url: string; value: AudienceState; onChange: (v: AudienceState) => void; special: boolean }) {
  const [q, setQ] = useState(""), [found, setFound] = useState<Interest[]>([]), [saved, setSaved] = useState<SavedAudience[] | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch(url + "&view=audiences", { cache: "no-store", signal: abort.signal }).then(r => r.ok ? r.json() : { audiences: [] })
      .then(d => setSaved(Array.isArray(d.audiences) ? d.audiences : [])).catch(() => { if (!abort.signal.aborted) setSaved([]); });
    return () => abort.abort();
  }, [url]);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const abort = new AbortController();
    const t = setTimeout(() => fetch(url + "&view=interests&q=" + encodeURIComponent(q.trim()), { cache: "no-store", signal: abort.signal })
      .then(r => r.ok ? r.json() : { interests: [] }).then(d => setFound(Array.isArray(d.interests) ? d.interests : [])).catch(() => {}), 350);
    return () => { clearTimeout(t); abort.abort(); };
  }, [q, url]);
  const toggle = (list: string[], id: string) => list.includes(id) ? list.filter(x => x !== id) : [...list, id];
  return <div className="space-y-3">
    {special ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Imóveis, emprego e crédito: a Meta não deixa limitar idade, gênero, interesses nem CEP. O público fica amplo por lei; você ainda pode usar públicos salvos e escolher posicionamentos.</p>
      : <>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className={label}>Idade mínima<input className={adInput} type="number" min={18} max={65} value={value.ageMin} onChange={e => onChange({ ...value, ageMin: Math.max(18, Math.min(value.ageMax, Number(e.target.value) || 18)) })}/></label>
          <label className={label}>Idade máxima<input className={adInput} type="number" min={18} max={65} value={value.ageMax} onChange={e => onChange({ ...value, ageMax: Math.min(65, Math.max(value.ageMin, Number(e.target.value) || 65)) })}/></label>
          <label className={label}>Gênero<select className={adInput} value={value.gender} onChange={e => onChange({ ...value, gender: e.target.value as AudienceState["gender"] })}>
            <option value="all">Todos</option><option value="2">Mulheres</option><option value="1">Homens</option></select></label>
        </div>
        <div><label className={label}>Interesses (opcional)<input className={adInput} placeholder="Ex.: academia, imóveis, maquiagem" value={q} onChange={e => setQ(e.target.value)}/></label>
          {q.trim().length >= 2 && found.length > 0 && <div className="mt-1 flex flex-wrap gap-1.5">{found.filter(f => !value.interests.some(i => i.id === f.id)).slice(0, 8).map(f =>
            <button key={f.id} type="button" className={chip(false)} onClick={() => { onChange({ ...value, interests: [...value.interests, { id: f.id, name: f.name }].slice(0, 25) }); setQ(""); }}>+ {f.name}</button>)}</div>}
          {value.interests.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{value.interests.map(i =>
            <span key={i.id} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-800">{i.name}
              <button type="button" aria-label={"Tirar " + i.name} onClick={() => onChange({ ...value, interests: value.interests.filter(x => x.id !== i.id) })}><X size={12}/></button></span>)}</div>}
        </div>
        <label className={label}>CEPs (opcional, separados por vírgula)<textarea className={adInput} rows={2} placeholder="01310-100, 04538-132" value={value.zips} onChange={e => onChange({ ...value, zips: e.target.value })}/>
          <span className="mt-1 block font-normal text-slate-400">Mostra o anúncio só para quem está nesses CEPs. Substitui cidades e país.</span></label>
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={value.advantage} onChange={e => onChange({ ...value, advantage: e.target.checked })}/>
          <span><b>Público Advantage+</b>: a Meta pode ir além das escolhas acima quando achar gente com mais chance de resultado.</span></label>
      </>}
    <div><p className={label}>Públicos salvos (clientes, visitantes do site, semelhantes)</p>
      {saved === null ? <p className="mt-1 text-xs text-slate-500">Carregando…</p> : saved.length === 0 ? <p className="mt-1 text-xs text-slate-500">Nenhum público salvo nesta conta ainda. Crie na aba Públicos.</p>
        : <div className="mt-1 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">{saved.map(a =>
          <div key={a.id} className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate">{a.name}{a.size ? ` · ~${a.size.toLocaleString("pt-BR")}` : ""}</span>
            <span className="flex shrink-0 gap-1">
              <button type="button" className={chip(value.include.includes(a.id))} onClick={() => onChange({ ...value, include: toggle(value.include, a.id), exclude: value.exclude.filter(x => x !== a.id) })}>Incluir</button>
              <button type="button" className={chip(value.exclude.includes(a.id))} onClick={() => onChange({ ...value, exclude: toggle(value.exclude, a.id), include: value.include.filter(x => x !== a.id) })}>Excluir</button>
            </span></div>)}</div>}
    </div>
  </div>;
}

/* ---------- Schedule ---------- */

export type ScheduleState = { startMode: "now" | "later"; startAt: string; days: number };
export const initialSchedule: ScheduleState = { startMode: "now", startAt: "", days: 7 };
/** The panel's date and time are Brasília time (UTC-3, no daylight saving since 2019). */
export const brasiliaIso = (local: string) => local ? new Date(local + ":00-03:00").toISOString() : "";
export function scheduleTimes(s: ScheduleState, now = Date.now()) {
  const start = s.startMode === "later" && s.startAt ? Date.parse(brasiliaIso(s.startAt)) : null;
  const from = start ?? now;
  return { start: start === null ? undefined : new Date(start).toISOString(), end: new Date(from + s.days * 86400000).toISOString() };
}
export function ScheduleFields({ value, onChange }: { value: ScheduleState; onChange: (v: ScheduleState) => void }) {
  const startIso = value.startMode === "later" ? brasiliaIso(value.startAt) : "";
  return <div className="space-y-2">
    <div className="grid gap-2 sm:grid-cols-2">
      <div><p className={label}>Quando começa</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          <button type="button" className={chip(value.startMode === "now")} onClick={() => onChange({ ...value, startMode: "now" })}>Assim que publicar</button>
          <button type="button" className={chip(value.startMode === "later")} onClick={() => onChange({ ...value, startMode: "later" })}>Em data e hora</button>
        </div>
        {value.startMode === "later" && <input aria-label="Data e hora de início (horário de Brasília)" className={adInput} type="datetime-local" value={value.startAt} onChange={e => onChange({ ...value, startAt: e.target.value })}/>}
      </div>
      <label className={label}>Durante quantos dias<input className={adInput} type="number" min={1} max={90} value={value.days} onChange={e => onChange({ ...value, days: Math.max(1, Math.min(90, Math.round(Number(e.target.value)) || 1)) })}/></label>
    </div>
    {startIso && Number.isFinite(Date.parse(startIso)) && <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">Começa {describeStart(startIso)}.</p>}
  </div>;
}

/* ---------- Final choice: publish now, schedule or keep as a draft ---------- */

export type PublishMode = "now" | "schedule" | "draft";
export function spendText(budget: number, type: "daily" | "total", days: number) {
  return type === "daily" ? `até ${brl(budget)} por dia, no máximo ${brl(budget * days)} em ${days} ${days === 1 ? "dia" : "dias"}` : `${brl(budget)} no total, em ${days} ${days === 1 ? "dia" : "dias"}`;
}
/**
 * Three buttons at the end of every flow. Publishing and scheduling spend money, so both open a confirmation
 * that repeats the amount and, for scheduling, the date, time and time zone in full.
 */
export function PublishChoice({ ready, busy, spend, startIso, onChoose, hint }: { ready: boolean; busy: boolean; spend: string; startIso?: string; onChoose: (mode: PublishMode) => void; hint?: string }) {
  const [asking, setAsking] = useState<PublishMode | null>(null), [openedAt] = useState(() => Date.now());
  const canSchedule = Boolean(startIso && Date.parse(startIso) > openedAt + 15 * 60000);
  return <div className="space-y-2">
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={!ready || busy} onClick={() => setAsking("now")} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Rocket size={16}/>Publicar agora</button>
      <button type="button" disabled={!ready || busy || !canSchedule} title={canSchedule ? "" : "Escolha em Verba e duração a data e a hora de início."} onClick={() => setAsking("schedule")} className="inline-flex items-center gap-2 rounded-lg border border-blue-300 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 disabled:opacity-50"><CalendarClock size={16}/>Agendar</button>
      <button type="button" disabled={!ready || busy} onClick={() => onChoose("draft")} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"><FileText size={16}/>Salvar como rascunho</button>
    </div>
    {hint && <p className="text-xs text-slate-500">{hint}</p>}
    {!canSchedule && ready && <p className="text-[11px] text-slate-500">Para agendar, escolha &quot;Em data e hora&quot; em Verba e duração.</p>}
    {asking && <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 text-sm text-slate-800 shadow-xl">
        <p className="text-base font-semibold">{asking === "now" ? "Publicar a campanha agora?" : "Agendar a campanha?"}</p>
        {asking === "schedule" && startIso && <p className="rounded-lg bg-blue-50 p-3 text-blue-900">Começa <b>{describeStart(startIso)}</b>.</p>}
        <p>Verba: <b>{spend}</b>. A Meta cobra na forma de pagamento da conta de anúncios e revisa o anúncio antes de entregar.</p>
        <p className="text-xs text-slate-500">Você pode pausar a qualquer momento na aba Campanhas.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="rounded-lg border border-slate-200 px-4 py-2" onClick={() => setAsking(null)}>Voltar</button>
          <button type="button" className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white" onClick={() => { const m = asking; setAsking(null); onChoose(m); }}>{asking === "now" ? "Sim, publicar" : "Sim, agendar"}</button>
        </div>
      </div>
    </div>}
  </div>;
}

/** Request bodies shared by the assisted and the manual flows. */
export function campaignFields(s: Structure, budget: number) {
  return s.budgetMode === "CAMPAIGN"
    ? { objective: s.objective, budget_mode: "CAMPAIGN", ...(s.budgetType === "daily" ? { daily_budget_brl: budget } : { lifetime_budget_brl: budget }), bid_strategy: s.bid }
    : { objective: s.objective };
}
export function adsetFields(destination: AdDestination, s: Structure, budget: number, schedule: ScheduleState, audience: AudienceState, special: boolean) {
  const goal = structureGoal(destination, s);
  const times = scheduleTimes(schedule);
  return {
    optimization_goal: goal.value, ...(goal.pixelEvent ? { pixel_event: goal.pixelEvent, ...(s.attribution ? { attribution: s.attribution } : {}) } : {}),
    ...(s.budgetMode === "ADSET" ? { ...(s.budgetType === "daily" ? { daily_budget_brl: budget } : { lifetime_budget_brl: budget }), bid_strategy: s.bid } : {}),
    ...(s.bid === MIN_ROAS && s.minRoas ? { min_roas: s.minRoas } : {}),
    ...(s.bid !== "LOWEST_COST_WITHOUT_CAP" && s.bid !== MIN_ROAS && s.bidAmount > 0 ? { bid_amount_brl: s.bidAmount } : {}),
    ...(times.start ? { start_time: times.start } : {}), end_time: times.end,
    audience: audienceBody(audience, special),
  };
}
export const approvedSpend = (s: Structure, budget: number) => s.budgetType === "daily" ? { approved_daily_brl: budget } : { approved_total_brl: budget };
