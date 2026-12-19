"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, Bot, X } from "lucide-react";
import type { PlanLimitDetail } from "@/lib/billing/plan-limit-error";

const watched = /\/api\/dashboard\/(agents|companies)(\?|$)/;

/**
 * Shown whenever creating a company or an agent hits the plan. The buttons stay available
 * everywhere; the server answers 402 with `planLimit` and this dialog explains the next step.
 */
export function PlanLimitDialog() {
  const [detail, setDetail] = useState<PlanLimitDetail | null>(null);
  useEffect(() => {
    const original = window.fetch;
    const patched: typeof fetch = async (input, init) => {
      const response = await original(input, init);
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (response.status === 402 && watched.test(url)) {
        response.clone().json().then(data => { if (data?.planLimit) setDetail(data.planLimit as PlanLimitDetail); }).catch(() => {});
      }
      return response;
    };
    window.fetch = patched;
    return () => { if (window.fetch === patched) window.fetch = original; };
  }, []);
  useEffect(() => {
    if (!detail) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [detail]);
  if (!detail) return null;
  const company = detail.kind === "company";
  const plan = detail.planName ? `plano ${detail.planName}` : "seu plano";
  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/45 p-4" onClick={() => setDetail(null)}>
    <div role="dialog" aria-modal="true" aria-labelledby="plan-limit-title" className="w-full max-w-md rounded-2xl bg-white p-6 text-slate-900 shadow-xl" onClick={e => e.stopPropagation()}>
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-700">{company ? <Building2 size={20}/> : <Bot size={20}/>}</span>
        <div className="min-w-0 flex-1">
          <h2 id="plan-limit-title" className="text-lg font-semibold">{company ? "Você chegou ao limite de empresas" : "Todos os seus agentes já estão trabalhando"}</h2>
          <p className="mt-1 text-sm text-slate-600">{company
            ? `O ${plan} permite até ${detail.companyLimit} ${detail.companyLimit === 1 ? "empresa" : "empresas"}. Suba de plano para abrir outra.`
            : `O ${plan} tem ${detail.agentLimit} ${detail.agentLimit === 1 ? "agente" : "agentes"} para dividir entre as suas empresas como preferir. Libere um agente em outra empresa ou suba de plano.`}</p>
        </div>
        <button type="button" onClick={() => setDetail(null)} aria-label="Fechar" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={18}/></button>
      </div>
      {detail.byCompany.length > 0 && <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
        {detail.byCompany.map(c => <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <span className="truncate">{c.name}</span><span className="shrink-0 text-slate-500">{c.agents} {c.agents === 1 ? "agente" : "agentes"}</span></li>)}
      </ul>}
      <p className="mt-3 text-xs text-slate-500">{detail.agents} de {detail.agentLimit} agentes em uso · {detail.companies} de {detail.companyLimit} empresas. Os créditos de IA e de consultas valem para todas as empresas.</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={() => setDetail(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Agora não</button>
        <Link href={detail.upgradeUrl} onClick={() => setDetail(null)} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Subir de plano agora<ArrowUpRight size={15}/></Link>
      </div>
    </div>
  </div>;
}
