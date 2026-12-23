"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Building2, Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";

type CompanyOption = { id: string; name: string; logoUrl: string | null };

// Seletor de empresa do menu: tudo o que é operação (agentes, atendimento, loja, catálogo,
// redes sociais, automações, conexões) segue a empresa escolhida. Plano e créditos são da conta.

function CompanyMark({ company, size = 28 }: { company: CompanyOption | null; size?: number }) {
  const letter = company?.name.trim().charAt(0).toUpperCase() || "?";
  return company?.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- logotipo enviado pelo cliente, de origem variável
    <img src={company.logoUrl} alt="" width={size} height={size} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />
  ) : (
    <span data-connecty-contrast="dark" className="grid shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={{ width: size, height: size, background: "linear-gradient(135deg,#2563eb,#7c3aed)" }}>{letter}</span>
  );
}

export function CompanySwitcher({ fallbackName, operation = false }: { fallbackName?: string | null; /** Admin: ConnectyHub's own companies. */ operation?: boolean }) {
  const endpoint = operation ? "/api/admin/operation-units" : "/api/dashboard/company-selection";
  const [newName, setNewName] = useState("");
  const [companies, setCompanies] = useState<CompanyOption[] | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch(endpoint, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { currentId?: string | null; companies?: CompanyOption[] } | null) => {
        if (!alive || !data) return;
        setCompanies(data.companies ?? []);
        setCurrentId(data.currentId ?? null);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [endpoint]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!ref.current?.contains(event.target as Node)) setOpen(false); };
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (companies && companies.length === 0) return null;
  const createUnit = async () => {
    if (newName.trim().length < 2) { setError("Dê um nome à empresa."); return; }
    setSwitching("new"); setError(null);
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "create", name: newName }) }).catch(() => null);
    if (!response?.ok) { setSwitching(null); setError("Não foi possível criar a empresa. Tente de novo."); return; }
    window.location.reload();
  };
  const current = companies?.find((company) => company.id === currentId) ?? null;
  const label = current?.name ?? fallbackName ?? "Empresa";

  const choose = async (id: string) => {
    if (id === currentId) { setOpen(false); return; }
    setSwitching(id);
    setError(null);
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId: id }) }).catch(() => null);
    if (!response?.ok) {
      setSwitching(null);
      setError("Não foi possível trocar de empresa. Tente de novo.");
      return;
    }
    // Recarrega a página para todas as áreas lerem a nova empresa.
    window.location.reload();
  };

  return (
    <div ref={ref} className="relative" data-company-switcher>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Empresa: ${label}. Trocar empresa`}
        className="flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition hover:brightness-95"
        style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel, transparent)" }}
      >
        <CompanyMark company={current ?? (fallbackName ? { id: "", name: fallbackName, logoUrl: null } : null)} />
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--ch-muted)" }}>Empresa</span>
          <span className="block truncate text-[13px] font-semibold" style={{ color: "var(--ch-text)" }}>{label}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0" style={{ color: "var(--ch-muted)" }} aria-hidden="true" />
      </button>

      {open ? (
        <div role="listbox" aria-label="Empresas da conta" className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border shadow-xl" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface, #fff)" }}>
          <p className="px-3 pb-1 pt-2.5 text-[11px] leading-4" style={{ color: "var(--ch-muted)" }}>{operation ? "Empresas da ConnectyHub. Loja, catálogo, agentes e redes sociais seguem a empresa escolhida. A plataforma e os clientes continuam iguais." : "Agentes, atendimento, loja, catálogo e redes sociais seguem a empresa escolhida. Créditos e plano são da conta."}</p>
          <div className="max-h-72 overflow-y-auto py-1">
            {(companies ?? []).map((company) => (
              <button key={company.id} type="button" role="option" aria-selected={company.id === currentId} disabled={Boolean(switching)} onClick={() => choose(company.id)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] transition hover:bg-black/5 disabled:opacity-60" style={{ color: "var(--ch-text)" }}>
                <CompanyMark company={company} size={24} />
                <span className="min-w-0 flex-1 truncate">{company.name}</span>
                {switching === company.id ? <Loader2 className="size-4 animate-spin" /> : company.id === currentId ? <Check className="size-4 text-blue-600" /> : null}
              </button>
            ))}
          </div>
          {error ? <p role="alert" className="px-3 pb-2 text-xs text-red-600">{error}</p> : null}
          {operation ? <form className="flex gap-1.5 border-t p-2" style={{ borderColor: "var(--ch-border)" }} onSubmit={(event) => { event.preventDefault(); void createUnit(); }}>
            <input value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={80} placeholder="Nova empresa da ConnectyHub" aria-label="Nome da nova empresa"
              className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[13px]" style={{ borderColor: "var(--ch-border)", background: "transparent", color: "var(--ch-text)" }} />
            <button type="submit" disabled={Boolean(switching)} className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[13px] font-semibold text-white disabled:opacity-60">
              {switching === "new" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Criar</button>
          </form> : <div className="border-t p-1" style={{ borderColor: "var(--ch-border)" }}>
            <Link href="/dashboard/empresa?nova=1" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-semibold text-blue-600 hover:bg-blue-50">
              <Plus className="size-4" /> Nova empresa
            </Link>
            <Link href="/dashboard/empresa" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] hover:bg-black/5" style={{ color: "var(--ch-text)" }}>
              <Building2 className="size-4" /> Gerenciar empresas
            </Link>
          </div>}
        </div>
      ) : null}
    </div>
  );
}
