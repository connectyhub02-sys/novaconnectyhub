"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { GoogleAdsAccount } from "@/lib/google/ads-accounts";
import { formatGoogleAdsCustomerId } from "@/lib/google/customer-selection";

/** Choose which Google Ads account feeds the dashboards when the login reaches several. */
export function GoogleAccountPicker({ companyId, accessible, selected, onSelected }: { companyId: string; accessible: string[]; selected: string | null; onSelected?: () => void }) {
  const router = useRouter();
  const [current, setCurrent] = useState(selected);
  const [choice, setChoice] = useState(selected ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [accounts, setAccounts] = useState<GoogleAdsAccount[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard/integrations/google/accounts?companyId=${encodeURIComponent(companyId)}`, { cache: "no-store" })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; })
      .then(d => { if (active) { setAccounts(d.accounts); if (d.notices?.length) setNotice({ ok: false, text: d.notices.join(" ") }); } })
      .catch(e => { if (active) setNotice({ ok: false, text: e.message || "Não foi possível consultar as contas." }); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [companyId]);
  const selectable = accounts.find(a => a.id === choice && a.available && !a.manager && a.status === "ENABLED");

  async function save() {
    setBusy(true); setNotice(null);
    try {
      const r = await fetch("/api/dashboard/integrations/oauth/select", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, providerId: "google-growth", selection: { customerId: choice } }),
      });
      const d = await r.json().catch(() => null);
      if (!r.ok) throw new Error(d?.error || "Não foi possível salvar a conta.");
      setNotice({ ok: true, text: `Conta ${formatGoogleAdsCustomerId(choice)} selecionada.` });
      setCurrent(choice);
      onSelected?.();
      router.refresh();
    } catch (error) {
      setNotice({ ok: false, text: error instanceof Error ? error.message : "Não foi possível salvar a conta." });
    } finally { setBusy(false); }
  }

  return (
    <section className="mb-4 rounded-2xl border p-4" style={{ background: "var(--ch-surface)", borderColor: current ? "var(--ch-border)" : "rgba(var(--ch-warning-rgb),0.45)" }}>
      <h2 className="text-[14px] font-semibold" style={{ color: "var(--ch-text)" }}>Conta Google Ads deste painel</h2>
      <p className="mt-1 text-[12px] text-slate-500">
        Escolha a conta anunciante desta operação. Administradoras organizam outras contas; cadastros incompletos precisam ser concluídos no Google.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={choice} onChange={e => setChoice(e.target.value)} className="h-9 rounded-lg border px-2 text-[13px]" style={{ background: "var(--ch-surface-2)", borderColor: "var(--ch-border)", color: "var(--ch-text)" }}>
          <option value="" disabled>Escolha a conta</option>
          {loading ? accessible.map(id => <option key={id} value={id} disabled>{formatGoogleAdsCustomerId(id)} · consultando</option>) : accounts.map(a => <option key={a.id} value={a.id} disabled={!a.available || a.manager || a.status !== "ENABLED"}>{a.name} · {formatGoogleAdsCustomerId(a.id)} · {a.manager ? "administradora" : a.available ? "anunciante" : "indisponível"}{a.id === current ? " (atual)" : ""}</option>)}
        </select>
        <button type="button" disabled={!selectable || choice === current || busy || loading} onClick={save} className="inline-flex h-9 items-center gap-2 rounded-xl bg-emerald-700 px-3 text-[13px] font-semibold text-white disabled:opacity-50">
          {busy || loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Usar esta conta
        </button>
        {notice ? <span role="status" className={`text-[12px] ${notice.ok ? "text-emerald-700" : "text-rose-700"}`}>{notice.text}</span> : null}
      </div>
    </section>
  );
}
