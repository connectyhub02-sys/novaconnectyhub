"use client";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Calculator, Loader2, Plus, Wallet } from "lucide-react";
import { labelColors, rates, type CampaignLabel, type Level, type ManagerRow, type SortKey } from "@/lib/google-ads/model";
import { compareSim, estimateAt, type SimPoint, type Simulation } from "@/lib/google-ads/simulation-model";
import { MoneyInput, adInput } from "./meta-ad-parts";
import { Busy, Dialog, Problem, btn, money, num, small, useView, type Api } from "./google-ads-kit";

const spin = <Loader2 size={15} className="animate-spin"/>, sub = (t: string) => <span className="block whitespace-nowrap text-xs text-slate-600">{t}</span>, percent = (v: number | null) => v === null ? "—" : `${num(v, 1)}%`, day = (d: string | null) => d ? d.split("-").reverse().join("/") : "—";
/* ---------- Columns ---------- */
export type Column = { id: string; label: string; short?: string; sort?: SortKey; levels?: Level[]; cell: (r: ManagerRow) => ReactNode };
export const columns: Column[] = [
  { id: "cost", label: "Gasto", sort: "cost", cell: r => money(r.metrics.cost) }, { id: "impressions", label: "Exibições", sort: "impressions", cell: r => num(r.metrics.impressions) }, { id: "clicks", label: "Cliques", sort: "clicks", cell: r => num(r.metrics.clicks) },
  { id: "ctr", label: "Taxa de cliques", short: "Taxa", sort: "ctr", cell: r => percent(rates(r.metrics).ctr) }, { id: "cpc", label: "Custo por clique", short: "Por clique", sort: "cpc", cell: r => money(rates(r.metrics).cpc) },
  { id: "conversions", label: "Conversões", sort: "conversions", cell: r => num(r.metrics.conversions, 1) }, { id: "all", label: "Todas as conversões", short: "Todas conv.", sort: "all", cell: r => num(r.metrics.all, 1) }, { id: "cpa", label: "Custo por conversão", short: "Por conversão", sort: "cpa", cell: r => money(rates(r.metrics).cpa) },
  { id: "value", label: "Valor de vendas", short: "Vendas", sort: "value", cell: r => money(r.metrics.value) }, { id: "roas", label: "Retorno", sort: "roas", cell: r => { const x = rates(r.metrics).roas; return x === null ? "—" : `${num(x, 1)}×`; } },
  { id: "dates", label: "Início e término", short: "Datas", levels: ["campaign"], cell: r => <>{day(r.startDate)}{sub(r.endDate ? `até ${day(r.endDate)}` : "sem término")}</> },
  { id: "quality", label: "Nota de qualidade", short: "Nota", levels: ["keyword"], cell: r => r.quality ?? "—" }, { id: "bid", label: "Lance atual", short: "Lance", levels: ["keyword"], cell: r => money(r.bid) },
  { id: "estimate", label: "Lance estimado", levels: ["keyword"], cell: r => <>{money(r.firstPage)}{sub("1ª página")}{money(r.firstPosition)}{sub("1ª posição")}</> },
];
const usual = ["cost", "clicks", "ctr", "cpc", "conversions", "cpa"], most = 7, fits = (level: Level) => columns.filter(c => !c.levels || c.levels.includes(level));
const defaults = (level: Level) => level === "keyword" ? [...usual, "estimate"] : usual, store = (level: Level) => `connecty-google-ads-columns-${level}`, changed = "connecty-google-ads-columns";
/** The choice stays in this browser, one for each list. */
export function useColumns(level: Level) {
  const saved = useSyncExternalStore(f => { window.addEventListener(changed, f); window.addEventListener("storage", f); return () => { window.removeEventListener(changed, f); window.removeEventListener("storage", f); }; }, () => { try { return localStorage.getItem(store(level)); } catch { return null; } }, () => null);
  const ids = saved ? saved.split(",") : defaults(level), shown = fits(level).filter(c => ids.includes(c.id));
  return { shown: shown.length ? shown : fits(level).filter(c => defaults(level).includes(c.id)), save: (next: string[] | null) => { try { if (next) localStorage.setItem(store(level), next.join(",")); else localStorage.removeItem(store(level)); } catch { /* private window: keeps the usual columns */ } window.dispatchEvent(new Event(changed)); } };
}
export function ColumnsDialog({ level, shown, onSave, onClose }: { level: Level; shown: Column[]; onSave: (ids: string[] | null) => void; onClose: () => void }) {
  const [ids, setIds] = useState(shown.map(c => c.id));
  return <Dialog title="Escolher as colunas" onClose={onClose} footer={<><button type="button" className={btn.line} onClick={() => { onSave(null); onClose(); }}>Voltar ao normal</button><button type="button" className={btn.blue} disabled={!ids.length} onClick={() => { onSave(ids); onClose(); }}>Salvar colunas</button></>}>
    <p>Marque até {most}. Fica guardado neste navegador.</p><ul className="grid gap-1.5 sm:grid-cols-2">{fits(level).map(c => { const on = ids.includes(c.id); return <li key={c.id}><label className={`flex items-center gap-2 rounded-lg px-3 py-2 ${on ? "bg-blue-50 text-blue-900" : "bg-slate-50"}`}><input type="checkbox" checked={on} disabled={!on && ids.length >= most} onChange={() => setIds(on ? ids.filter(i => i !== c.id) : [...ids, c.id])}/>{c.label}</label></li>; })}</ul></Dialog>;
}

/* ---------- Labels ---------- */
export function LabelChip({ label }: { label: CampaignLabel }) { return <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-800 ring-1 ring-slate-300"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: label.color }}/><span className="truncate">{label.name}</span></span>; }
export function LabelsDialog({ api, rows, onClose, onDone }: { api: Api; rows: ManagerRow[]; onClose: () => void; onDone: (t: string) => void }) {
  const view = useView<{ labels: CampaignLabel[] }>(api, "labels"), [name, setName] = useState(""), [color, setColor] = useState(labelColors[0]), [busy, setBusy] = useState(""), [error, setError] = useState(""), many = rows.length > 1;
  const send = async (key: string, body: Record<string, unknown>, done: string) => { setBusy(key); setError(""); try { await api.post("label_apply", { campaigns: rows.map(r => r.id), ...body }); onDone(done); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); setBusy(""); } };
  return <Dialog title="Etiquetas" onClose={onClose}><p>{many ? `Para ${rows.length} campanhas.` : <b className="text-slate-900">{rows[0]?.name}</b>} As etiquetas só organizam a lista. Não mudam o anúncio.</p><Problem>{view.error || error}</Problem>{view.loading && <Busy/>}
    {(view.data?.labels.length ?? 0) > 0 && <ul className="space-y-1.5">{view.data!.labels.map(l => { const on = rows.every(r => r.labels.some(x => x.id === l.id)); return <li key={l.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2"><span aria-hidden className="size-3 rounded-full" style={{ background: l.color }}/><span className="min-w-0 flex-1 break-words text-slate-900">{l.name}</span><button type="button" disabled={Boolean(busy)} className={`${on ? btn.line : btn.blue} ${small}`} onClick={() => send(l.id, { id: l.id, on: !on }, on ? `Etiqueta "${l.name}" retirada.` : `Etiqueta "${l.name}" colocada.`)}>{busy === l.id && spin}{on ? "Tirar" : "Colocar"}</button></li>; })}</ul>}
    <div className="space-y-2 rounded-xl border border-slate-200 p-3"><label className="block text-xs font-medium text-slate-700">Nova etiqueta<input className={adInput} maxLength={60} placeholder="Ex.: Natal, Loja 2" value={name} onChange={e => setName(e.target.value)}/></label><div role="group" aria-label="Cor" className="flex flex-wrap gap-2">{labelColors.map((c, i) => <button key={c} type="button" aria-label={`Cor ${i + 1}`} aria-pressed={color === c} className={`size-7 rounded-full ${color === c ? "ring-2 ring-slate-900 ring-offset-2" : ""}`} style={{ background: c }} onClick={() => setColor(c)}/>)}</div>
      <button type="button" className={btn.blue} disabled={Boolean(busy) || name.trim().length < 2} onClick={() => send("new", { name, color }, `Etiqueta "${name.trim()}" criada e colocada.`)}>{busy === "new" ? spin : <Plus size={15}/>}Criar e colocar</button></div></Dialog>;
}

/* ---------- Budget and bid simulator ---------- */
type SimView = { campaign: { id: string; name: string; kind: string; daily: number; shared: boolean }; simulations: Simulation[] };
const titles: Record<Simulation["kind"], [string, string]> = { BUDGET: ["Outras verbas", "Verba por dia"], CPC_BID: ["Outros lances", "Máximo por clique"], TARGET_CPA: ["Outro custo por conversão", "Por conversão"], TARGET_ROAS: ["Outro retorno", "Retorno"] };
export function SimulatorDialog({ api, row, onClose, onUse }: { api: Api; row: ManagerRow; onClose: () => void; onUse: (daily: number) => void }) {
  const view = useView<SimView>(api, "simulations", { campaign: row.campaignId }), d = view.data, budget = d?.simulations.find(x => x.kind === "BUDGET"), others = d?.simulations.filter(x => x.kind !== "BUDGET") ?? [];
  return <Dialog wide title="Simular verba e lance" onClose={onClose}><p><b className="text-slate-900">{row.name}</b>{d ? ` · hoje ${money(d.campaign.daily)} por dia` : ""}</p>{view.loading && <Busy>Perguntando ao Google…</Busy>}<Problem>{view.error}</Problem>
    {d && (budget ? <BudgetSim sim={budget} daily={d.campaign.daily} shared={d.campaign.shared} onUse={onUse}/> : <NoHistory api={api} campaign={d.campaign} onUse={onUse}/>)}{others.map(x => <section key={x.kind} className="space-y-2"><h3 className="font-semibold text-slate-900">{titles[x.kind][0]}</h3><Points sim={x}/></section>)}
    {d && <p className="text-xs text-slate-600">São estimativas do Google, não uma garantia. Nada muda enquanto você só simula.</p>}</Dialog>;
}
function Answer({ now, next, period }: { now: SimPoint; next: SimPoint; period: string }) {
  const c = compareSim(now, next), more = c.clicks >= 0, conv = Math.abs(c.conversions) >= 0.1 ? ` e ${num(Math.abs(c.conversions), 1)} ${c.conversions > 0 ? "conversões a mais" : "conversões a menos"}` : "";
  return <p role="status" className="rounded-lg bg-blue-50 px-3 py-3 text-sm text-slate-800">{next.value === now.value ? "Esta é a verba de hoje. Mude o valor para comparar." : c.clicks === 0 ? <>Com {money(next.value)} por dia, os cliques ficam <b>praticamente iguais</b>.</> : <><b className="text-base text-slate-900">{num(Math.abs(c.clicks))} cliques a {more ? "mais" : "menos"}</b>{conv} {period}, gastando {money(Math.abs(c.cost))} a {c.cost >= 0 ? "mais" : "menos"}.{c.perClick ? ` Cada clique a mais sai por ${money(c.perClick)}.` : ""}</>}</p>;
}
function BudgetSim({ sim, daily, shared, onUse }: { sim: Simulation; daily: number; shared: boolean; onUse: (v: number) => void }) {
  const list = sim.points, low = list[0].value, high = list[list.length - 1].value, now = estimateAt(list, daily) ?? list.reduce((a, b) => Math.abs(b.value - daily) < Math.abs(a.value - daily) ? b : a), [value, setValue] = useState(Math.min(high, Math.max(low, Math.round(daily * 1.5)))), next = estimateAt(list, value);
  return <section className="space-y-3"><MoneyInput label="E se a verba por dia fosse" value={value} onChange={setValue}/><div className="flex flex-wrap gap-1.5">{list.map(p => <button key={p.value} type="button" aria-pressed={value === p.value} className={`${value === p.value ? btn.blue : btn.line} ${small}`} onClick={() => setValue(p.value)}>{money(p.value)}</button>)}</div>
    {next ? <Answer now={now} next={next} period="por semana"/> : <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">O Google só calculou de {money(low)} a {money(high)} por dia. Escolha um valor nessa faixa.</p>}
    {!shared && next && value !== daily && <button type="button" className={btn.green} onClick={() => onUse(value)}><Wallet size={15}/>Usar {money(value)} por dia</button>}<Points sim={sim} now={daily}/></section>;
}
function Points({ sim, now }: { sim: Simulation; now?: number }) {
  const show = (v: number) => sim.kind === "TARGET_ROAS" ? `${num(v, 1)}×` : money(v), conv = sim.points.some(p => p.conversions > 0);
  return <div className="space-y-1.5"><table className="w-full text-sm"><caption className="pb-1 text-left text-xs text-slate-600">{sim.since ? `Calculado com os dias ${day(sim.since)} a ${day(sim.until)}. Valores por semana.` : "Valores por semana."}</caption><thead className="bg-slate-50 text-xs text-slate-600"><tr><th scope="col" className="px-2 py-1.5 text-left font-medium">{titles[sim.kind][1]}</th><th scope="col" className="px-2 text-right font-medium">Cliques</th><th scope="col" className="px-2 text-right font-medium">Gasto</th>{conv && <th scope="col" className="px-2 text-right font-medium">Conversões</th>}</tr></thead>
    <tbody className="divide-y divide-slate-100">{sim.points.map(p => <tr key={p.value} className={now === p.value ? "bg-blue-50 font-semibold" : ""}><td className="px-2 py-1.5 text-slate-900">{show(p.value)}{now === p.value ? " (hoje)" : ""}</td><td className="px-2 text-right tabular-nums">{num(p.clicks)}</td><td className="px-2 text-right tabular-nums">{money(p.cost)}</td>{conv && <td className="px-2 text-right tabular-nums">{num(p.conversions, 1)}</td>}</tr>)}</tbody></table></div>;
}
function NoHistory({ api, campaign, onUse }: { api: Api; campaign: SimView["campaign"]; onUse: (v: number) => void }) {
  const [value, setValue] = useState(Math.round(campaign.daily * 1.5) || 50), [r, setR] = useState<SimPoint[] | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), search = campaign.kind === "SEARCH";
  const run = async () => { setBusy(true); setError(""); try { setR((await api.post<{ points: SimPoint[] }>("simulate", { id: campaign.id, daily: value })).points); } catch (e) { setError(e instanceof Error ? e.message : "Simulação indisponível."); } finally { setBusy(false); } }, next = r && r[r.length - 1];
  return <section className="space-y-3"><p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">O Google ainda não tem simulação para esta campanha. Ela costuma aparecer depois de uma semana rodando com cliques suficientes.{search ? " Enquanto isso, dá para estimar pelas palavras-chave." : ""}</p>
    {search && <><MoneyInput label="E se a verba por dia fosse" value={value} onChange={v => { setValue(v); setR(null); }}/><button type="button" className={btn.blue} disabled={busy} onClick={run}>{busy ? spin : <Calculator size={15}/>}Estimar</button><Problem>{error}</Problem>{r && next && <><Answer now={r[0]} next={next} period="em 30 dias"/><p>{r.map(p => `${money(p.value)} por dia: ${num(p.clicks)} cliques`).join(" · ")}</p>{!campaign.shared && value !== campaign.daily && <button type="button" className={btn.green} onClick={() => onUse(value)}><Wallet size={15}/>Usar {money(value)} por dia</button>}</>}</>}</section>;
}
