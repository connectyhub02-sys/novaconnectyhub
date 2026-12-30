"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArchiveRestore, Archive, Trash2 } from "lucide-react";
import type { ArchivedCompany } from "@/lib/admin/archived-companies";

const date = (v: string | null) => v ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(v)) : "—";

export function ArchivedCompaniesPanel({ companies }: { companies: ArchivedCompany[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function restore(c: ArchivedCompany) {
    if (!window.confirm(`Restaurar ${c.name} para ${c.ownerEmail ?? "o cliente"}? A empresa e ${c.agents} agente(s) voltam ao painel dele.`)) return;
    setBusy(c.id); setError(null);
    const res = await fetch("/api/admin/archived-companies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: c.id }) }).catch(() => null);
    setBusy(null);
    if (!res?.ok) { setError("Não foi possível restaurar agora."); return; }
    router.refresh();
  }
  async function erase(c: ArchivedCompany) {
    if (!window.confirm(`Excluir ${c.name} de vez? Todos os dados e arquivos são apagados e não dá para restaurar.`)) return;
    setBusy(c.id); setError(null);
    const res = await fetch("/api/admin/archived-companies", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: c.id, confirmation: "EXCLUIR" }) }).catch(() => null);
    const data = await res?.json().catch(() => null) as { error?: string } | null;
    setBusy(null);
    if (!res?.ok) { setError(data?.error ?? "Não foi possível excluir agora."); return; }
    router.refresh();
  }
  return <section className="mt-6 rounded-xl border border-slate-200 bg-white" aria-labelledby="archived-companies">
    <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
      <h2 id="archived-companies" className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Archive size={16} aria-hidden/>Empresas excluídas pelos clientes</h2>
      <span className="text-xs text-slate-500">Os dados ficam guardados e podem ser restaurados</span>
    </header>
    {companies.length ? <ul className="divide-y divide-slate-100">{companies.map(c => <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
      <div className="min-w-0 flex-1"><p className="font-medium text-slate-900">{c.name} <span className="ml-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">Excluída pelo cliente</span></p>
        <p className="text-xs text-slate-500">{c.ownerEmail ?? "Dono sem e-mail"} · conta {c.mainCompany ?? "—"} · {c.agents} {c.agents === 1 ? "agente arquivado" : "agentes arquivados"} · excluída em {date(c.archivedAt)}</p></div>
      <button type="button" disabled={busy === c.id} onClick={() => restore(c)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-[13px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 disabled:opacity-50">
        <ArchiveRestore size={15} aria-hidden/>{busy === c.id ? "Aguarde…" : "Restaurar"}</button>
      <button type="button" disabled={busy === c.id} onClick={() => erase(c)} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-[13px] font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50">
        <Trash2 size={15} aria-hidden/>Excluir de vez</button>
    </li>)}</ul> : <p className="px-5 py-4 text-sm text-slate-500">Nenhuma empresa excluída.</p>}
    {error ? <p role="alert" className="px-5 pb-3 text-xs text-red-600">{error}</p> : null}
  </section>;
}
