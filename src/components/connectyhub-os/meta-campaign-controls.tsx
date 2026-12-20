"use client";
import { useEffect, useState } from "react";
import { Loader2, Pencil, ShieldCheck, X } from "lucide-react";

type Spend = { id: string; name: string; status: string; currency: string; campaignDailyMinor: number | null; adSetDailyMinor: number; lifetimeMinor: number; maxDailyMinor: number };
export type ControlRequest = { kind: "activate" | "pause" | "budget"; campaignId: string; name: string };

const fmt = (minor: number, currency: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: currency || "BRL" }).format(minor / 100);

/** Blue on/off switch, like the Ads Manager. It never changes anything by itself: it opens the confirmation. */
export function CampaignSwitch({ on, disabled, label, onClick }: { on: boolean; disabled?: boolean; label: string; onClick: () => void }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} title={disabled ? "Disponível na conta conectada" : label} disabled={disabled} onClick={onClick}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-blue-600" : "bg-slate-300"}`}>
    <span className={`inline-block size-4 rounded-full bg-white shadow transition ${on ? "translate-x-4" : "translate-x-0.5"}`}/></button>;
}
export function BudgetEditButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return <button type="button" aria-label="Mudar orçamento" title="Mudar orçamento" disabled={disabled} onClick={onClick} className="ml-1 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-blue-700 disabled:opacity-30"><Pencil size={12}/></button>;
}

/**
 * Confirmation for every change made from the table. The server reads the current spend from Meta (preview);
 * the owner approves exactly that, and the server refuses if it changed in between.
 */
export function CampaignControlDialog({ request, companyId, onClose, onDone }: { request: ControlRequest; companyId?: string; onClose: () => void; onDone: (message: string) => void }) {
  const url = "/api/dashboard/meta-campaign-control" + (companyId ? `?companyId=${encodeURIComponent(companyId)}` : "");
  const [spend, setSpend] = useState<Spend | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [agree, setAgree] = useState(false);
  const [budget, setBudget] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "preview", campaignId: request.campaignId }), signal: abort.signal })
      .then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível consultar a campanha."); setSpend(d.campaign); setBudget(d.campaign.campaignDailyMinor ? String(d.campaign.campaignDailyMinor / 100) : ""); })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Falha de conexão."); });
    return () => abort.abort();
  }, [url, request.campaignId]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); }; window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, [busy, onClose]);

  const newMinor = Math.round(Number(budget) * 100);
  async function run() {
    if (!spend) return;
    setBusy(true); setError("");
    const body = request.kind === "pause" ? { action: "pause", campaignId: spend.id }
      : request.kind === "activate" ? { action: "activate", campaignId: spend.id, approvedMaxDailyMinor: spend.maxDailyMinor, approvedLifetimeMinor: spend.lifetimeMinor, confirm: true }
      : { action: "budget", campaignId: spend.id, expectedDailyMinor: spend.campaignDailyMinor, dailyBudget: Number(budget), confirm: true };
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json(); if (!r.ok) throw Error(d.error || "Não foi possível concluir.");
      onDone(request.kind === "pause" ? `Campanha "${spend.name}" pausada.` : request.kind === "activate" ? `Campanha "${spend.name}" ativada. A Meta ainda revisa os anúncios antes de entregar.` : `Orçamento de "${spend.name}" alterado para ${fmt(newMinor, spend.currency)} por dia.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Confira a campanha no Gerenciador."); } finally { setBusy(false); }
  }
  const title = request.kind === "pause" ? "Pausar campanha" : request.kind === "activate" ? "Ativar campanha" : "Mudar orçamento diário";
  const budgetValid = Number.isFinite(Number(budget)) && Number(budget) >= 1 && Number(budget) <= 100000 && newMinor !== spend?.campaignDailyMinor;
  const ready = spend && (request.kind === "pause" || (agree && (request.kind === "activate" ? spend.maxDailyMinor > 0 || spend.lifetimeMinor > 0 : budgetValid)));

  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-4 shadow-xl">
      <div className="flex items-start justify-between gap-2"><div><h2 className="text-base font-semibold text-slate-900">{title}</h2><p className="truncate text-xs text-slate-500" title={request.name}>{request.name}</p></div>
        <button type="button" aria-label="Fechar" disabled={busy} onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X size={16}/></button></div>
      {!spend && !error && <p role="status" className="flex items-center gap-2 text-sm text-slate-500"><Loader2 size={15} className="animate-spin"/>Consultando a campanha na Meta…</p>}
      {spend && request.kind === "pause" && <p className="text-sm text-slate-700">Os anúncios param de aparecer e de gastar. Você pode ativar de novo quando quiser.</p>}
      {spend && request.kind === "activate" && <div className="space-y-2 text-sm">
        <div className="rounded-xl bg-amber-50 p-3 text-amber-950">
          {spend.maxDailyMinor > 0 && <p>Gasto máximo por dia: <b>{fmt(spend.maxDailyMinor, spend.currency)}</b>{spend.campaignDailyMinor === null ? " (soma dos conjuntos ativos)" : ""}</p>}
          {spend.lifetimeMinor > 0 && <p>Orçamento total: <b>{fmt(spend.lifetimeMinor, spend.currency)}</b></p>}
          {spend.maxDailyMinor > 0 && <p className="mt-1 text-xs">Em 30 dias, até cerca de {fmt(spend.maxDailyMinor * 30, spend.currency)}. A Meta pode gastar um pouco mais em alguns dias e menos em outros.</p>}
          {!spend.maxDailyMinor && !spend.lifetimeMinor && <p>Esta campanha não tem orçamento ativo. Defina o orçamento antes de ativar.</p>}
        </div>
        <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Revisei a campanha e autorizo a Meta a cobrar até esses valores na forma de pagamento da conta de anúncios.</label>
      </div>}
      {spend && request.kind === "budget" && (spend.campaignDailyMinor === null
        ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">O orçamento desta campanha fica em cada conjunto de anúncios. Altere pelo Gerenciador da Meta.</p>
        : <div className="space-y-2 text-sm">
          <p className="text-slate-600">Hoje: <b>{fmt(spend.campaignDailyMinor, spend.currency)}</b> por dia.</p>
          <label className="block text-xs font-medium text-slate-600">Novo orçamento por dia ({spend.currency})<input type="number" min={1} max={100000} step="0.01" value={budget} onChange={e => setBudget(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/></label>
          {budgetValid && <p className="text-xs text-slate-600">{newMinor > spend.campaignDailyMinor ? "Aumento" : "Redução"} de {fmt(Math.abs(newMinor - spend.campaignDailyMinor), spend.currency)} por dia · em 30 dias, até cerca de {fmt(newMinor * 30, spend.currency)}.{spend.status === "ACTIVE" && newMinor > spend.campaignDailyMinor * 1.2 ? " Aumentos acima de 20% de uma vez podem fazer a campanha voltar ao aprendizado." : ""}</p>}
          <label className="flex items-start gap-2 text-xs text-slate-700"><input type="checkbox" className="mt-0.5" checked={agree} onChange={e => setAgree(e.target.checked)}/>Confirmo o novo orçamento diário desta campanha.</label>
        </div>)}
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancelar</button>
        <button type="button" disabled={!ready || busy} onClick={run} className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${request.kind === "pause" ? "bg-slate-700" : request.kind === "activate" ? "bg-emerald-600" : "bg-blue-600"}`}>
          {busy && <Loader2 size={14} className="animate-spin"/>}{request.kind === "pause" ? "Pausar" : request.kind === "activate" ? "Ativar campanha" : "Salvar orçamento"}</button>
      </div>
      <p className="flex items-center gap-1.5 text-[11px] text-slate-500"><ShieldCheck size={13} className="text-emerald-600"/>A mudança fica registrada com o seu usuário.</p>
    </div>
  </div>;
}
