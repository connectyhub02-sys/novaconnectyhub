"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { AnalyticsReport } from "@/lib/analytics/platform-analytics";
import type { AnalyticsProperty } from "@/lib/analytics/organization-analytics";
import { AnalyticsExplorerConsole } from "./analytics-explorer-console";

type AnalyticsState = { properties: AnalyticsProperty[]; propertyId: string; report: AnalyticsReport | null; reportError?: string | null; canManage: boolean };
export function ClientAnalyticsConsole({ companyId, companyName }: { companyId: string; companyName: string }) {
  const [data, setData] = useState<AnalyticsState | null>(null);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const endpoint = `/api/dashboard/analytics?companyId=${encodeURIComponent(companyId)}&setup=1`;
  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(endpoint, { cache: "no-store", signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível consultar o Analytics.");
      if (!signal?.aborted) { setData(result); setSelected(result.propertyId); setError(""); }
    } catch (err) {
      if (!signal?.aborted) { setError(err instanceof Error ? err.message : "Falha ao consultar o Analytics."); setData(null); }
    } finally { if (!signal?.aborted) setBusy(false); }
  }, [endpoint]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Não foi possível consultar o Analytics.");
        if (!controller.signal.aborted) { setData(result); setSelected(result.propertyId); }
      })
      .catch(err => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Falha ao consultar o Analytics."); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [endpoint]);
  async function save() {
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId: selected }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível selecionar a propriedade.");
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar."); setBusy(false); }
  }
  const notConnected = !busy && !data && /Conecte o Google/i.test(error);
  if (notConnected) return <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <span className="min-w-0 flex-1"><span className="block font-semibold text-slate-900">O Google ainda não está conectado em {companyName}</span><span className="mt-1 block text-sm text-slate-600">Conecte a conta Google que tem acesso ao Analytics da empresa para ver visitantes, páginas e origens das visitas.</span></span>
    <Link className="inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-600" href="/dashboard/integracoes#google-ads-guiado">Conectar Google</Link>
  </section>;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="w-full"><p className="font-semibold">Google de {companyName}</p><p className="mt-1 text-sm text-slate-600">{data?.properties.length ? `As propriedades abaixo pertencem à conta Google autorizada nesta empresa. Se aparecer outra marca, conecte a conta que tem acesso ao Analytics de ${companyName}.` : "Conta Google desta empresa."}</p></div>
      <Link className="ch-link min-h-11 inline-flex items-center" href="/dashboard/integracoes#google-ads-guiado">Gerenciar ou trocar conta Google</Link>
      <button className="ch-link disabled:opacity-50" disabled={busy} onClick={() => { setBusy(true); setError(""); void load(); }}>{busy ? "Consultando…" : "Atualizar"}</button>
      {data?.canManage && <form className="flex w-full flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); void save(); }}>
        <label className="min-w-0 flex-1 text-sm">Propriedade do Google Analytics
          <select className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3" value={selected} onChange={event => setSelected(event.target.value)} disabled={busy}>
            <option value="">Escolha a propriedade desta empresa</option>
            {data.properties.map(property => <option key={property.id} value={property.id}>{property.name} · {property.id}</option>)}
          </select>
        </label>
        <button className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm text-white disabled:opacity-50" disabled={busy || !selected || selected === data.propertyId}>Usar esta propriedade</button>
        {!data.properties.length && <p className="w-full text-sm text-slate-600">Esta conta Google não retornou propriedades GA4. Confira se ela tem acesso ao Analytics da empresa.</p>}
      </form>}
    </div>
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
    {data?.reportError && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{data.reportError}</p>}
    {data?.propertyId ? <AnalyticsExplorerConsole key={data.propertyId} endpoint={endpoint} propertyId={data.propertyId}/> : data && !data.reportError && <p className="text-sm text-slate-600">{data.canManage ? `Escolha e confirme a propriedade do Analytics de ${companyName}.` : "Um gestor da empresa precisa selecionar a propriedade do Analytics."}</p>}
  </div>;
}
