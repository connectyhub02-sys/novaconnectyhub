"use client";
import { createContext, useEffect, useState, type ReactNode } from "react";
import { Check, EyeOff, Eye, Loader2, MessageCircle, Send, Trash2, X } from "lucide-react";
import type { InboxComment } from "@/lib/meta/inbox-model";
import { AdAutoReply } from "./meta-ad-auto-reply";
import { compileFormula, formulaVariables, type FormulaColumn, type FormulaFormat } from "@/lib/meta/ads-formula";

/* Ads Manager extras: review-and-publish drafts, ad comments, all accounts, formula columns, frequency cap. */

const drawer = (label: string, onClose: () => void, children: ReactNode) =>
  <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <aside className="flex h-full w-full max-w-xl flex-col bg-white shadow-xl">
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3"><h2 className="text-base font-semibold text-slate-900">{label}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={18}/></button></header>
      {children}
    </aside>
  </div>;
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, { cache: "no-store", signal }); const d = await r.json();
  if (!r.ok) throw Error(d.error || "Não foi possível carregar."); return d as T;
}
async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json();
  if (!r.ok) throw Error(d.error || "Não foi possível concluir."); return d as T;
}

/* ---------- Review and publish: edits are kept as a draft and sent together ("Revisar e publicar") ---------- */
export type DraftItem = { key: string; label: string; body: Record<string, unknown> };
/** Present only while the draft mode is on: EditFields keeps the change here instead of sending it. */
export const DraftContext = createContext<{ add: (item: DraftItem) => void } | null>(null);
export function DraftReview({ base, items, onRemove, onClose, onDone }: { base: string; items: DraftItem[]; onRemove: (key: string) => void; onClose: () => void; onDone: (sent: string[], message: string) => void }) {
  const [busy, setBusy] = useState(false), [results, setResults] = useState<Record<string, string>>({});
  async function publish() {
    setBusy(true);
    const sent: string[] = [], out: Record<string, string> = {};
    // One by one, in the order they were made; a refusal stops nothing else and stays in the draft.
    for (const item of items) {
      try { await postJson(base, item.body); sent.push(item.key); out[item.key] = "ok"; }
      catch (e) { out[item.key] = e instanceof Error ? e.message : "Não foi possível publicar."; }
      setResults({ ...out });
    }
    setBusy(false);
    const failed = items.length - sent.length;
    onDone(sent, failed ? `${sent.length} alteração(ões) publicada(s); ${failed} ficou(aram) no rascunho com o motivo.` : `${sent.length} alteração(ões) publicada(s).`);
  }
  return drawer("Revisar e publicar", onClose, <>
    <div className="flex-1 space-y-2 overflow-y-auto p-4 text-sm">
      <p className="text-xs text-slate-500">Confira as mudanças guardadas. Nada foi enviado à Meta ainda. Ao publicar, elas seguem na ordem abaixo.</p>
      {!items.length && <p className="text-slate-500">Nenhuma alteração no rascunho.</p>}
      {items.map((item, i) => { const r = results[item.key];
        return <div key={item.key} className="flex items-start gap-2 rounded-lg border border-slate-200 p-3">
          <span className="mt-0.5 w-5 text-xs text-slate-400">{i + 1}.</span>
          <div className="min-w-0 flex-1"><p className="text-slate-800">{item.label}</p>
            {r && r !== "ok" && <p className="mt-1 text-xs text-rose-700">{r}</p>}{r === "ok" && <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700"><Check size={12}/>Publicada</p>}</div>
          <button type="button" disabled={busy} aria-label="Tirar do rascunho" onClick={() => onRemove(item.key)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"><Trash2 size={14}/></button>
        </div>; })}
    </div>
    <footer className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
      <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Continuar editando</button>
      <button type="button" disabled={busy || !items.length} onClick={() => void publish()} className="inline-flex items-center gap-1.5 rounded-lg bg-[#42B72A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={14} className="animate-spin"/>}Publicar {items.length} alteração(ões)</button>
    </footer>
  </>);
}

/* ---------- Ad comments ("Moderar comentários") ---------- */
type CommentsData = { network: "facebook" | "instagram"; postId: string | null; post: { text?: string; permalink?: string | null } | null; comments: InboxComment[]; after: string | null; notice?: string };
export function AdComments({ base, companyId, adId, adName, onClose }: { base: string; companyId?: string; adId: string; adName: string; onClose: () => void }) {
  const [tab, setTab] = useState<"list" | "auto">("list");
  const [data, setData] = useState<CommentsData | null>(null), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  const [reply, setReply] = useState<{ token: string; text: string } | null>(null), [busy, setBusy] = useState(""), [notice, setNotice] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    getJson<CommentsData>(`${base}&view=comments&id=${adId}`, abort.signal).then(d => { setData(d); setError(""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [base, adId, revision]);
  async function hide(c: InboxComment) {
    setBusy(c.id); setNotice("");
    try { await postJson(base, { action: "comment_hide", token: c.replyToken, hidden: !c.hidden }); setNotice(c.hidden ? "Comentário visível de novo." : "Comentário ocultado. Só o autor e os amigos dele continuam vendo."); setRevision(n => n + 1); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível."); } finally { setBusy(""); }
  }
  async function send() {
    if (!reply || reply.text.trim().length < 1) return;
    setBusy("reply"); setNotice("");
    try { await postJson(base, { action: "comment_reply", token: reply.token, text: reply.text.trim(), requestId: crypto.randomUUID() }); setReply(null); setNotice("Resposta enviada."); setRevision(n => n + 1); }
    catch (e) { setNotice(e instanceof Error ? e.message : "Não foi possível responder."); } finally { setBusy(""); }
  }
  const item = (c: InboxComment, child = false) => <div key={c.id} className={`${child ? "ml-6 border-l border-slate-200 pl-3" : "rounded-lg border border-slate-200 p-3"} ${c.hidden ? "opacity-60" : ""}`}>
    <p className="text-xs"><b className="text-slate-800">{c.author}</b> <span className="text-slate-400">{c.timestamp ? new Date(c.timestamp).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : ""}</span>{c.hidden && <span className="ml-1 rounded bg-slate-100 px-1 text-[10px] text-slate-600">oculto</span>}</p>
    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{c.text}</p>
    <div className="mt-1.5 flex gap-3 text-xs">
      <button type="button" className="inline-flex items-center gap-1 text-blue-700 hover:underline" onClick={() => setReply({ token: c.replyToken, text: "" })}><MessageCircle size={12}/>Responder</button>
      <button type="button" disabled={busy === c.id} className="inline-flex items-center gap-1 text-slate-600 hover:underline" onClick={() => void hide(c)}>{busy === c.id ? <Loader2 size={12} className="animate-spin"/> : c.hidden ? <Eye size={12}/> : <EyeOff size={12}/>}{c.hidden ? "Mostrar" : "Ocultar"}</button>
    </div>
    {reply?.token === c.replyToken && <div className="mt-2 flex gap-2"><input autoFocus maxLength={2000} value={reply.text} onChange={e => setReply({ ...reply, text: e.target.value })} placeholder="Sua resposta pública" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"/>
      <button type="button" disabled={busy === "reply" || !reply.text.trim()} onClick={() => void send()} aria-label="Enviar resposta" className="rounded-lg bg-blue-600 px-2.5 text-white disabled:opacity-40">{busy === "reply" ? <Loader2 size={14} className="animate-spin"/> : <Send size={14}/>}</button></div>}
    {c.replies.map(r => item(r, true))}
  </div>;
  const tabs = <nav className="flex gap-1 border-b border-slate-200 px-4" aria-label="Comentários">{([["list", "Comentários"], ["auto", "Resposta automática"]] as const).map(([v, l]) =>
    <button key={v} type="button" onClick={() => setTab(v)} className={`border-b-2 px-3 py-2 text-sm ${tab === v ? "border-blue-600 font-semibold text-blue-700" : "border-transparent text-slate-600"}`}>{l}</button>)}</nav>;
  if (tab === "auto") return drawer(`Comentários · ${adName}`, onClose, <>{tabs}{data?.postId ? <AdAutoReply companyId={companyId} postId={data.postId} network={data.network} adName={adName}/>
    : <p className="p-4 text-sm text-slate-600">{data?.notice ?? (error || "Carregando a publicação do anúncio…")}</p>}</>);
  return drawer(`Comentários · ${adName}`, onClose, <>{tabs}<div className="flex-1 space-y-2 overflow-y-auto p-4">
    <p className="text-xs text-slate-500">Comentários da publicação deste anúncio{data ? ` no ${data.network === "instagram" ? "Instagram" : "Facebook"}` : ""}. Ocultar não apaga: a pessoa não percebe, e você pode mostrar de novo.</p>
    {notice && <p role="status" className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {!data && !error && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Buscando os comentários…</p>}
    {data?.notice && <p className="text-sm text-amber-800">{data.notice}</p>}
    {data && !data.notice && !data.comments.length && <p className="text-sm text-slate-500">Ninguém comentou ainda.</p>}
    {data?.comments.map(c => item(c))}
  </div></>);
}

/* ---------- All ad accounts side by side ("Todas as contas") ---------- */
type AccountRow = { id: string; label: string; name: string; currency: string; status: number | null; connected: boolean; error: string | null;
  metrics: { spend: number; impressions: number; clicks: number; leads: number; purchases: number; purchaseValue: number; conversations?: number; ctr: number | null; roas: number | null } | null };
const accountStatus: Record<number, string> = { 1: "Ativa", 2: "Desativada", 3: "Pagamento pendente", 7: "Em análise", 9: "Em período de carência", 100: "Fechamento pendente", 101: "Fechada" };
export function AccountsOverview({ companyId, period, onClose }: { companyId?: string; period: { since: string; until: string }; onClose: () => void }) {
  const [rows, setRows] = useState<AccountRow[] | null>(null), [error, setError] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    const q = new URLSearchParams({ view: "accounts", since: period.since, until: period.until, ...(companyId ? { companyId } : {}) });
    getJson<{ accounts: AccountRow[] }>(`/api/dashboard/meta-analytics?${q}`, abort.signal).then(d => setRows(d.accounts))
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [companyId, period.since, period.until]);
  const money = (n: number, c: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: c }).format(n);
  const num = (n: number) => n.toLocaleString("pt-BR");
  return drawer("Todas as contas", onClose, <div className="flex-1 overflow-auto p-4">
    <p className="mb-3 text-xs text-slate-500">De {new Date(period.since + "T12:00").toLocaleDateString("pt-BR")} a {new Date(period.until + "T12:00").toLocaleDateString("pt-BR")}. Cada conta na moeda dela; os totais não somam moedas diferentes.</p>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
    {!rows && !error && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={14} className="animate-spin"/>Lendo as contas…</p>}
    {rows && <table className="w-full text-left text-xs"><thead className="text-slate-500"><tr><th className="py-1.5 pr-2 font-semibold">Conta</th><th className="py-1.5 pr-2 text-right font-semibold">Valor usado</th><th className="py-1.5 pr-2 text-right font-semibold">Cliques</th><th className="py-1.5 pr-2 text-right font-semibold">Leads</th><th className="py-1.5 pr-2 text-right font-semibold">Conversas</th><th className="py-1.5 text-right font-semibold">Compras</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className="border-t border-slate-100 align-top">
        <td className="py-2 pr-2"><b className="block text-slate-800">{r.name}</b><span className="text-slate-500">{r.id.replace("act_", "")} · {r.status ? accountStatus[r.status] ?? `Situação ${r.status}` : "—"}{r.connected ? " · cria campanhas" : ""}</span>{r.error && <span className="block text-rose-700">{r.error}</span>}</td>
        <td className="py-2 pr-2 text-right tabular-nums">{r.metrics ? money(r.metrics.spend, r.currency) : "—"}</td>
        <td className="py-2 pr-2 text-right tabular-nums">{r.metrics ? num(r.metrics.clicks) : "—"}</td>
        <td className="py-2 pr-2 text-right tabular-nums">{r.metrics ? num(r.metrics.leads) : "—"}</td>
        <td className="py-2 pr-2 text-right tabular-nums">{r.metrics ? num(r.metrics.conversations ?? 0) : "—"}</td>
        <td className="py-2 text-right tabular-nums">{r.metrics ? <>{num(r.metrics.purchases)}{r.metrics.purchaseValue ? <span className="block text-slate-500">{money(r.metrics.purchaseValue, r.currency)}</span> : null}</> : "—"}</td>
      </tr>)}</tbody></table>}
    {rows && !rows.length && <p className="text-sm text-slate-500">Nenhuma conta autorizada.</p>}
  </div>);
}

/* ---------- Formula column editor ("Criar métrica personalizada") ---------- */
export function FormulaEditor({ onAdd }: { onAdd: (c: FormulaColumn) => void }) {
  const [label, setLabel] = useState(""), [expr, setExpr] = useState(""), [format, setFormat] = useState<FormulaFormat>("money");
  let problem = "";
  if (expr.trim()) { try { compileFormula(expr); } catch (e) { problem = e instanceof Error ? e.message : "Fórmula inválida."; } }
  return <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3">
    <p className="font-semibold text-slate-800">Criar métrica com fórmula</p>
    <div className="flex flex-wrap gap-1">{Object.entries(formulaVariables).map(([k, v]) => <button key={k} type="button" title={v} onClick={() => setExpr(e => `${e}${e && !/[-+*/(]\s*$/.test(e) ? " " : ""}${k}`)} className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 hover:border-blue-400">{k}</button>)}</div>
    <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
      <input value={label} maxLength={60} onChange={e => setLabel(e.target.value)} placeholder="Nome (ex.: Custo por conversa)" className="rounded-md border border-slate-300 px-2 py-1.5"/>
      <input value={expr} maxLength={200} onChange={e => setExpr(e.target.value)} placeholder="Fórmula (ex.: gasto / conversas)" className="rounded-md border border-slate-300 px-2 py-1.5 font-mono"/>
      <select value={format} onChange={e => setFormat(e.target.value as FormulaFormat)} className="rounded-md border border-slate-300 px-2 py-1.5"><option value="money">Dinheiro</option><option value="number">Número</option><option value="percent">Porcentagem</option></select>
    </div>
    {problem && <p className="text-rose-700">{problem}</p>}
    <button type="button" disabled={!label.trim() || !expr.trim() || Boolean(problem)} onClick={() => { onAdd({ id: `f:${Date.now().toString(36)}`, label: label.trim(), expr: expr.trim(), format }); setLabel(""); setExpr(""); }}
      className="rounded-md bg-blue-600 px-3 py-1.5 font-semibold text-white disabled:opacity-40">Adicionar coluna</button>
  </div>;
}

/* ---------- Frequency cap of a reach or ThruPlay ad set ---------- */
export function FrequencyFields({ current, onSave, saving }: { current: { intervalDays: number; maxFrequency: number } | null; onSave: (v: { intervalDays: number | null; maxFrequency: number | null }) => void; saving: boolean }) {
  const [on, setOn] = useState(Boolean(current)), [times, setTimes] = useState(String(current?.maxFrequency ?? 2)), [days, setDays] = useState(String(current?.intervalDays ?? 7));
  const t = Number(times), d = Number(days), valid = !on || (Number.isInteger(t) && t >= 1 && t <= 90 && Number.isInteger(d) && d >= 1 && d <= 90);
  const changed = on ? !current || current.maxFrequency !== t || current.intervalDays !== d : Boolean(current);
  return <div className="space-y-2">
    <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)}/>Limitar quantas vezes a mesma pessoa vê</label>
    {on && <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700">Até <input type="number" min={1} max={90} value={times} onChange={e => setTimes(e.target.value)} className="w-16 rounded border border-slate-300 px-2 py-1"/> vez(es) a cada <input type="number" min={1} max={90} value={days} onChange={e => setDays(e.target.value)} className="w-16 rounded border border-slate-300 px-2 py-1"/> dia(s)</p>}
    <button type="button" disabled={!changed || !valid || saving} onClick={() => onSave(on ? { intervalDays: d, maxFrequency: t } : { intervalDays: null, maxFrequency: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">{saving && <Loader2 size={12} className="animate-spin"/>}Salvar limite</button>
  </div>;
}
