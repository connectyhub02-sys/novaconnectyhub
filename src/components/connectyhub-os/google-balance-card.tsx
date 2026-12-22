"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, WalletCards } from "lucide-react";
import { googleBalanceText, googleBalanceUrl, type GoogleBalance } from "@/lib/billing/google-balance-model";

const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const when = (value: string) => new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
const tones = { ok: "border-emerald-200 bg-emerald-50 text-emerald-900", not_informed: "border-slate-200 bg-slate-50 text-slate-800", low: "border-amber-300 bg-amber-50 text-amber-900",
  critical: "border-red-300 bg-red-50 text-red-900", depleted: "border-red-300 bg-red-50 text-red-900" };

/** Google AI credits. The home shows it only when it needs attention; Financeiro always shows it with the form. */
export function GoogleBalanceCard({ balance, compact = false }: { balance: GoogleBalance | null; compact?: boolean }) {
  const router = useRouter();
  const [amount, setAmount] = useState(""), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  if (compact && (!balance || balance.level === "ok")) return null;
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/billing/cost-center", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ googleBalance: { amount } }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Não foi possível salvar.");
      setAmount(""); setMessage("Saldo atualizado."); router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  const urgent = balance && ["low", "critical", "depleted"].includes(balance.level);
  return (
    <section aria-label="Saldo do Google" className={`mb-6 rounded-xl border p-4 ${tones[balance?.level ?? "not_informed"]}`}>
      <div className="flex flex-wrap items-center gap-3">
        {urgent ? <AlertTriangle size={20} aria-hidden /> : <WalletCards size={20} aria-hidden />}
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="text-sm font-semibold">Saldo do Google (IA)</h2>
          <p role={urgent ? "alert" : undefined} className="text-sm">{balance ? googleBalanceText(balance) : "Não foi possível conferir agora. Atualize a página."}</p>
        </div>
        {compact ? <a href="/admin/financeiro" className="rounded-lg border border-current px-3 py-2 text-sm font-medium">Abrir Financeiro</a> : null}
        <a href={googleBalanceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-current px-3 py-2 text-sm font-medium">Abrir Google AI Studio <ExternalLink size={14} aria-hidden /></a>
      </div>
      {!compact && balance ? <>
        <p className="mt-3 text-xs">Gasto por dia: {brl(balance.dailyBrl)}.{balance.informedAt ? ` Saldo informado em ${when(balance.informedAt)}: ${brl(balance.informedBrl ?? 0)}. Uso registrado desde então: ${brl(balance.spentBrl)}.` : ""}
          {" "}O Google não envia o saldo para a ConnectyHub. O valor é uma estimativa; atualize quando recarregar.</p>
        <form onSubmit={save} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium">Saldo que aparece no Google (R$)
            <input value={amount} onChange={event => setAmount(event.target.value)} inputMode="decimal" placeholder="Ex.: 600,00" className="mt-1 block h-10 w-44 placeholder:text-slate-400 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" /></label>
          <button disabled={busy || !amount.trim()} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Salvando…" : "Atualizar saldo"}</button>
          {message ? <span role="status" className="text-sm">{message}</span> : null}
        </form></> : null}
    </section>
  );
}
