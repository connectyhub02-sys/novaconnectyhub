"use client";
import { useEffect, useState } from "react";
import { FlaskConical, Loader2, Plus, X, Zap } from "lucide-react";
import { rulePresets, type RulePreset } from "@/lib/meta/ads-rules-model";
import type { ManagerLevel } from "@/lib/meta/ads-manager-model";
import { adInput, MoneyInput } from "./meta-ad-parts";

type Rule = { id: string; name: string; status: string; description: string; ours: boolean };
const levelName: Record<ManagerLevel, string> = { campaign: "Campanhas", adset: "Conjuntos de anúncios", ad: "Anúncios" };
const drawer = "fixed inset-0 z-50 flex justify-end bg-slate-900/40";
async function post(base: string, body: Record<string, unknown>) {
  const r = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível concluir.");
  return d;
}

/** Automatic rules of the ad account, run by Meta itself (also with the panel closed). Switched off, never deleted. */
export function RulesPanel({ base, canEdit, onClose }: { base: string; canEdit: boolean; onClose: () => void }) {
  const [rules, setRules] = useState<Rule[] | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(""), [revision, setRevision] = useState(0);
  const [preset, setPreset] = useState<RulePreset>("pause_no_result"), [level, setLevel] = useState<ManagerLevel>("ad"), [value, setValue] = useState(rulePresets.pause_no_result.defaultValue), [adding, setAdding] = useState(false);
  const spec = rulePresets[preset];
  useEffect(() => {
    const abort = new AbortController();
    fetch(`${base}&view=rules`, { cache: "no-store", signal: abort.signal }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Regras indisponíveis."); setRules(d.rules); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [base, revision]);
  const choose = (p: RulePreset) => { setPreset(p); setValue(rulePresets[p].defaultValue); setLevel(rulePresets[p].levels[0]); };
  async function run(key: string, body: Record<string, unknown>) {
    setBusy(key); setError("");
    try { await post(base, body); setAdding(false); setRevision(n => n + 1); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir."); } finally { setBusy(""); }
  }
  return <div role="dialog" aria-modal="true" aria-label="Regras automáticas" className={drawer} onClick={onClose}>
    <aside className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl" onClick={e => e.stopPropagation()}>
      <header className="flex items-start justify-between gap-2 border-b border-slate-200 px-5 py-4">
        <div><h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><Zap size={17} className="text-amber-500"/>Regras automáticas</h2>
          <p className="text-xs text-slate-500">A Meta confere e age sozinha, mesmo com o painel fechado. As mesmas regras aparecem no Gerenciador da Meta.</p></div>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X size={18}/></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {canEdit && (adding ? <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4">
          <p className="text-sm font-semibold text-slate-900">Nova regra</p>
          <div className="space-y-2">{(Object.keys(rulePresets) as RulePreset[]).map(p => <label key={p} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2.5 text-sm ${preset === p ? "border-blue-500 bg-white" : "border-slate-200 bg-white/60"}`}>
            <input type="radio" name="rule" checked={preset === p} onChange={() => choose(p)} className="mt-1"/><span><b className="block text-slate-900">{rulePresets[p].label}</b><span className="text-xs text-slate-500">{rulePresets[p].hint}</span></span></label>)}</div>
          <label className="block text-xs font-medium text-slate-600">Vale para<select className={adInput} value={level} onChange={e => setLevel(e.target.value as ManagerLevel)}>
            {spec.levels.map(l => <option key={l} value={l}>Todos os {levelName[l].toLowerCase()} ativos da conta</option>)}</select></label>
          {spec.unit === "money" ? <MoneyInput label={preset === "notify_spend_today" ? "Gasto do dia acima de" : "Gasto acima de"} value={value} onChange={setValue}/>
            : <label className="block text-xs font-medium text-slate-600">Frequência acima de<input type="number" min={1} max={50} step={0.5} className={adInput} value={value} onChange={e => setValue(Number(e.target.value))}/></label>}
          <div className="flex gap-2">
            <button type="button" disabled={Boolean(busy) || !(value > 0)} onClick={() => run("new", { action: "rule_create", preset, level, value })} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy === "new" && <Loader2 size={14} className="animate-spin"/>}Criar regra</button>
            <button type="button" onClick={() => setAdding(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancelar</button></div>
        </div> : <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white"><Plus size={15}/>Nova regra</button>)}
        {!rules && !error ? <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando a Meta…</p>
          : rules && !rules.length ? <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">Nenhuma regra nesta conta ainda.</p>
          : <ul className="space-y-2">{rules?.map(r => <li key={r.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
            <div className="min-w-0"><p className="truncate text-sm font-medium text-slate-900">{r.name}</p><p className="text-xs text-slate-600">{r.description}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{r.status === "ENABLED" ? "Ligada" : r.status === "HAS_ISSUES" ? "Com problema na Meta" : "Desligada"}{r.ours ? " · criada pelo painel" : " · criada na Meta"}</p></div>
            {canEdit && <button type="button" disabled={Boolean(busy)} onClick={() => run(r.id, { action: "rule_status", id: r.id, enabled: r.status !== "ENABLED" })}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${r.status === "ENABLED" ? "border border-slate-300 text-slate-700" : "bg-emerald-600 text-white"} disabled:opacity-40`}>{busy === r.id ? <Loader2 size={13} className="animate-spin"/> : r.status === "ENABLED" ? "Desligar" : "Ligar"}</button>}
          </li>)}</ul>}
        <p className="text-[11px] text-slate-400">Regras não são apagadas pelo painel: desligadas, ficam guardadas na Meta com o histórico.</p>
      </div>
    </aside>
  </div>;
}

/** A/B test of 2–5 campaigns or ad sets: Meta splits the audience so nobody sees two versions, then says which wins. */
export function AbTestDialog({ base, level, items, onClose, onDone }: { base: string; level: "campaign" | "adset"; items: { id: string; name: string }[]; onClose: () => void; onDone: (m: string) => void }) {
  const [name, setName] = useState(`Teste A/B · ${new Date().toLocaleDateString("pt-BR")}`), [days, setDays] = useState(7), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const share = Math.floor(100 / items.length);
  async function run() {
    setBusy(true); setError("");
    try {
      const d = await post(base, { action: "ab_test", level, ids: items.map(i => i.id), name, days, confirmed: true });
      onDone(`Teste A/B criado. Começa em 10 minutos e termina em ${new Date(d.end).toLocaleDateString("pt-BR")}. O resultado aparece em Experimentos, no Gerenciador da Meta.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível criar o teste."); } finally { setBusy(false); }
  }
  return <div role="dialog" aria-modal="true" aria-label="Teste A/B" className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center" onClick={onClose}>
    <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><FlaskConical size={17} className="text-violet-600"/>Teste A/B</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded-full p-1 text-slate-500 hover:bg-slate-100"><X size={18}/></button></div>
      <p className="text-sm text-slate-600">A Meta divide o público em partes iguais: cada pessoa vê só uma versão. No fim, ela mostra qual trouxe resultado mais barato.</p>
      <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">{items.map((it, i) => <li key={it.id} className="flex justify-between gap-2"><span className="truncate"><b>Versão {String.fromCharCode(65 + i)}</b> · {it.name}</span><span className="shrink-0 text-slate-500">{share}%</span></li>)}</ul>
      <label className="block text-xs font-medium text-slate-600">Nome do teste<input className={adInput} maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label>
      <label className="block text-xs font-medium text-slate-600">Duração<select className={adInput} value={days} onChange={e => setDays(Number(e.target.value))}>{[3, 4, 7, 10, 14, 21, 30].map(d => <option key={d} value={d}>{d} dias</option>)}</select>
        <span className="mt-1 block font-normal text-slate-400">A Meta recomenda de 7 a 30 dias para um resultado confiável.</span></label>
      <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={ok} onChange={e => setOk(e.target.checked)}/>
        <span>Entendo que o teste usa as verbas já definidas em cada {level === "campaign" ? "campanha" : "conjunto"}. Ele não liga nada sozinho: só gasta o que estiver ativo.</span></label>
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Cancelar</button>
        <button type="button" disabled={!ok || busy || name.trim().length < 2} onClick={run} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={14} className="animate-spin"/>}Criar teste</button>
      </div>
    </div>
  </div>;
}
