"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import type { FormTemplate } from "@/lib/meta/form-templates";
import type { OwnTemplate } from "@/lib/meta/saved-campaign-templates";
import { adInput } from "./meta-ad-parts";

export type AiTemplateResult = { chargeCredits: number; campaigns?: OwnTemplate[]; form?: FormTemplate };
type Quote = { estimate: number; reservation: number; internal: boolean; products: number; reads: string[] };
const copy = {
  campaign: { title: "Gerar modelo para a minha empresa", text: "A IA lê o ramo, os produtos da loja, o endereço e o que você registrou sobre a empresa, e escreve 3 campanhas só suas. Nada é publicado.", ask: "Quer dar uma direção? (opcional)", hint: "Ex.: vender mais durante a semana, divulgar o serviço novo", go: "Gerar 3 modelos", wait: "Lendo a sua empresa e escrevendo os modelos…" },
  form: { title: "Gerar formulário com IA", text: "A IA lê a sua empresa e monta as perguntas certas para saber quem está pronto para comprar. Você testa e ajusta antes de usar.", ask: "O que você quer descobrir ou oferecer? (opcional)", hint: "Ex.: saber o tamanho da obra e quando quer começar", go: "Gerar formulário", wait: "Lendo a sua empresa e montando as perguntas…" },
} as const;

/** Shows what the AI will read and how many credits it costs before spending them. */
export function AiTemplateDialog({ kind, companyId, onClose, onDone }: { kind: "campaign" | "form"; companyId?: string; onClose: () => void; onDone: (r: AiTemplateResult) => void }) {
  const c = copy[kind], endpoint = `/api/dashboard/meta-ai-templates${companyId ? `?companyId=${encodeURIComponent(companyId)}` : ""}`;
  const [goal, setGoal] = useState(""), [quote, setQuote] = useState<Quote | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState("");
  // The same request id is used when trying again, so an answer already paid for is not charged twice.
  const request = useRef({ id: "", goal: "" });
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "quote", kind }), signal: abort.signal })
      .then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); setQuote(d); }).catch(e => { if (!abort.signal.aborted) setError(e instanceof Error && e.message ? e.message : "A IA está indisponível agora."); });
    return () => abort.abort();
  }, [endpoint, kind]);
  async function generate() {
    setBusy(true); setError("");
    if (!request.current.id || request.current.goal !== goal) request.current = { id: crypto.randomUUID(), goal };
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "generate", kind, goal, requestId: request.current.id }) }), d = await r.json();
      if (!r.ok) throw Error(d.error || "A IA está indisponível agora."); onDone(d);
    } catch (e) { setError(e instanceof Error ? e.message : "A IA está indisponível agora."); setBusy(false); }
  }
  return <div role="dialog" aria-modal="true" aria-label={c.title} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3" onClick={() => { if (!busy) onClose(); }}>
    <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl" onClick={e => e.stopPropagation()}>
      <header className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4"><div><h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900"><Sparkles size={18} className="text-violet-600"/>{c.title}</h3><p className="mt-1 text-sm text-slate-600">{c.text}</p></div>
        <button type="button" aria-label="Fechar" disabled={busy} onClick={onClose} className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"><X size={18}/></button></header>
      <div className="space-y-4 p-5">
        {quote && <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"><p className="font-semibold text-slate-900">O que a IA vai ler</p>{quote.reads.map(l => <p key={l}>{l}</p>)}<p>{quote.products ? `${quote.products} produto(s) da loja` : "Loja sem produtos: conte abaixo o que você vende."}</p></div>}
        <label className="block text-xs font-medium text-slate-600">{c.ask}<textarea className={adInput} rows={3} maxLength={500} placeholder={c.hint} value={goal} disabled={busy} onChange={e => setGoal(e.target.value)}/></label>
        <CreditNote quote={quote} loading={!quote && !error}/>
        {error && <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>}
        <button type="button" disabled={!quote || busy} onClick={() => void generate()} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{busy ? <><Loader2 size={16} className="animate-spin"/>{c.wait}</> : <><Sparkles size={16}/>{c.go}</>}</button>
      </div>
    </div>
  </div>;
}
/** Credits in plain words, always before spending. */
export function CreditNote({ quote, loading }: { quote: { estimate: number; reservation: number; internal: boolean } | null; loading?: boolean }) {
  if (loading) return <p role="status" className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={13} className="animate-spin"/>Calculando os créditos…</p>;
  if (!quote) return null;
  return <p className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-900">Usa cerca de <b>{quote.estimate.toLocaleString("pt-BR")} créditos</b> da sua empresa. Reservamos até {quote.reservation.toLocaleString("pt-BR")} e cobramos só o que for usado.{quote.internal ? " Conta interna: sem cobrança." : ""}</p>;
}
