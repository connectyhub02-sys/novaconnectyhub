"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, Lightbulb, RefreshCw } from "lucide-react";
import type { ScoreRow } from "@/lib/meta/lead-scoreboard";

type Board = { currency: string; days: number; rows: ScoreRow[]; recommendations: string[]; alerts?: { level: "warning" | "danger"; text: string }[] };
const money = (v: number | null, currency: string) => v === null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency });

/**
 * Real results: what each campaign cost against what the lead file says it brought (leads, qualified leads, sales).
 * The funnel and alerts read the same numbers.
 */
export function MetaLeadResults({ companyId }: { companyId?: string }) {
  const [days, setDays] = useState(30), [board, setBoard] = useState<Board | null>(null), [error, setError] = useState(""), [nonce, setNonce] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    const query = new URLSearchParams({ days: String(days), ...(companyId ? { companyId } : {}) });
    fetch(`/api/dashboard/meta-lead-scoreboard?${query}`, { cache: "no-store", signal: abort.signal })
      .then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Placar indisponível."); setBoard(d); setError(""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Placar indisponível."); });
    return () => abort.abort();
  }, [days, companyId, nonce]);
  const totals = board?.rows.reduce((t, r) => ({ spend: t.spend + r.spend, leads: t.leads + r.leads, qualified: t.qualified + r.qualified, sales: t.sales + r.sales, revenue: t.revenue + r.revenue }), { spend: 0, leads: 0, qualified: 0, sales: 0, revenue: 0 });
  const cur = board?.currency ?? "BRL";
  return <section aria-label="Retorno em vendas" className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-semibold text-slate-900">Retorno em vendas por campanha</h2>
        <p className="text-xs text-slate-500">Quanto cada campanha virou cliente de verdade, e não só clique.</p></div>
      <div className="flex items-center gap-1.5">{[7, 30, 90].map(d => <button key={d} type="button" onClick={() => { setBoard(null); setDays(d); }} className={`rounded-full px-3 py-1 text-xs ${days === d ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700"}`}>{d} dias</button>)}
        <button type="button" aria-label="Atualizar" onClick={() => { setBoard(null); setNonce(n => n + 1); }} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><RefreshCw size={14}/></button></div>
    </div>
    <div className="grid gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-700 sm:grid-cols-2">
      <p><b className="text-slate-900">Aba Campanhas:</b> o que a Meta conta. Cliques, conversas e cadastros que a própria Meta registra. Uma campanha pode ter muitos cadastros e nenhuma venda.</p>
      <p><b className="text-slate-900">Esta aba:</b> o que aconteceu depois, no seu CRM e na sua loja. Quantos desses contatos ficaram qualificados, quantos compraram e pagaram, quanto custou cada venda e quanto voltou do que foi investido. É aqui que se decide em qual campanha colocar mais verba.</p>
    </div>
    {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!board && !error && <p role="status" className="text-sm text-slate-500">Cruzando os anúncios com o arquivo de cada lead…</p>}
    {board && totals && <>
      <div className="grid gap-2 sm:grid-cols-5">{([["Investido", money(totals.spend, cur)], ["Leads", String(totals.leads)], ["Qualificados", String(totals.qualified)], ["Vendas", String(totals.sales)], ["Faturado", money(totals.revenue, "BRL")]] as const).map(([k, v], i) =>
        <div key={k} className="rounded-xl border border-slate-200 p-3"><p className="text-[11px] text-slate-500">{k}</p><p className="text-lg font-semibold text-slate-900">{v}</p>
          {i > 1 && i < 4 && <p className="text-[11px] text-slate-500">{i === 2 ? (totals.leads ? `${Math.round(totals.qualified / totals.leads * 100)}% dos leads` : "—") : (totals.qualified ? `${Math.round(totals.sales / totals.qualified * 100)}% dos qualificados` : "—")}</p>}</div>)}</div>
      {(board.alerts ?? []).map((a, i) => <p key={i} className={`flex items-start gap-2 rounded-lg p-3 text-sm ${a.level === "danger" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-900"}`}><AlertTriangle size={16} className="mt-0.5 shrink-0"/>{a.text}</p>)}
      {board.recommendations.map((t, i) => <p key={i} className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900"><Lightbulb size={16} className="mt-0.5 shrink-0"/>{t}</p>)}
      {board.rows.length === 0 ? <p className="text-sm text-slate-500">Nenhuma campanha com gasto ou lead neste período.</p>
        : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs">
          <thead className="text-slate-500"><tr>{["Campanha", "Investido", "Leads", "Custo por lead", "Qualificados", "Custo por qualificado", "Vendas", "Custo por venda", "Faturado", "Retorno"].map(h => <th key={h} className="px-2 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody>{board.rows.map(r => <tr key={r.campaignId} className="border-t border-slate-100">
            <td className="max-w-[220px] truncate px-2 py-2 font-medium text-slate-900" title={r.name}>{r.name}</td>
            <td className="px-2 py-2">{money(r.spend, cur)}</td>
            <td className="px-2 py-2">{r.leads}{r.estimated > 0 && <span title="Origem estimada" className="ml-1 rounded-full bg-amber-100 px-1.5 text-[10px] text-amber-900">{r.estimated} estimados</span>}</td>
            <td className="px-2 py-2">{money(r.costPerLead, cur)}</td>
            <td className="px-2 py-2">{r.qualified}</td>
            <td className="px-2 py-2">{money(r.costPerQualified, cur)}</td>
            <td className="px-2 py-2">{r.sales}</td>
            <td className="px-2 py-2 font-semibold">{money(r.costPerSale, cur)}</td>
            <td className="px-2 py-2">{money(r.revenue, "BRL")}</td>
            <td className="px-2 py-2">{r.roas === null ? "—" : `${r.roas.toLocaleString("pt-BR")}x`}</td>
          </tr>)}</tbody></table></div>}
      <p className="text-[11px] text-slate-500">Cada lead conta uma vez, na campanha de origem mais segura (confirmada antes de estimada). Venda conta só com pagamento confirmado. Leads de formulário qualificados e vendidos são informados à Meta só pelo código do lead da própria Meta, para ela buscar pessoas parecidas.</p>
    </>}
  </section>;
}
