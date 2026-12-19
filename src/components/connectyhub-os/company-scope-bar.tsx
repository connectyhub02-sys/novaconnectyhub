"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Building2, Check, Loader2, Plus } from "lucide-react";

type Company = { id: string; name: string; logoUrl: string | null };

// Account pages belong to the whole contract, not to one company.
const accountPaths = ["/dashboard/planos", "/dashboard/creditos", "/dashboard/minha-conta", "/dashboard/meus-produtos", "/dashboard/empresa", "/dashboard/faturas"];

/**
 * With two or more companies, every company menu opens showing which company it is working on
 * and lets the client switch with one click. The choice is the same one as the top selector.
 */
export function CompanyScopeBar({ pathname }: { pathname: string }) {
  const [data, setData] = useState<{ currentId: string | null; companies: Company[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const skip = !pathname.startsWith("/dashboard") || accountPaths.some(p => pathname === p || pathname.startsWith(p + "/"));
  useEffect(() => {
    if (skip) return;
    const request = new AbortController();
    fetch("/api/dashboard/company-selection", { cache: "no-store", signal: request.signal })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d && Array.isArray(d.companies)) setData({ currentId: d.currentId ?? null, companies: d.companies }); })
      .catch(() => {});
    return () => request.abort();
  }, [skip]);
  if (skip || !data || data.companies.length < 2) return null;
  async function choose(id: string) {
    if (id === data?.currentId || busy) return;
    setBusy(id); setFailed(false);
    const res = await fetch("/api/dashboard/company-selection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: id }) }).catch(() => null);
    if (res?.ok) window.location.reload(); else { setBusy(null); setFailed(true); }
  }
  return <nav aria-label="Empresa desta área" className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface, #fff)" }}>
    <span className="mr-1 inline-flex items-center gap-1.5 text-[13px] font-medium" style={{ color: "var(--ch-muted)" }}><Building2 className="size-4" aria-hidden="true" />Trabalhando na empresa</span>
    {data.companies.map(c => {
      const on = c.id === data.currentId;
      return <button key={c.id} type="button" aria-pressed={on} disabled={Boolean(busy)} onClick={() => choose(c.id)}
        className={"inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition " + (on ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200 text-slate-700 hover:border-blue-300")}>
        {c.logoUrl ? <Image src={c.logoUrl} alt="" width={18} height={18} unoptimized className="size-[18px] rounded object-cover" /> : null}
        {c.name}
        {busy === c.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : on ? <Check className="size-4" aria-hidden="true" /> : null}
      </button>;
    })}
    <Link href="/dashboard/empresa?nova=1" className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-blue-700 hover:bg-blue-50"><Plus className="size-4" aria-hidden="true" />Nova empresa</Link>
    {failed ? <p role="alert" className="w-full text-xs text-red-600">Não foi possível trocar de empresa. Tente de novo.</p> : null}
  </nav>;
}
