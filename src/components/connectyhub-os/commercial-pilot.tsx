"use client";

import { useState } from "react";
import { Activity, ChevronDown } from "lucide-react";
import type { BillingPlan } from "@/lib/billing/plans";
import { estimateRecharge, type Recharge, compareUsage, limitsFor, pilotCodes, pilotLabels, pilotVersion, type PilotUsage } from "@/lib/billing/commercial-pilot";
import matrix from "@/lib/billing/commercial-matrix.json";

const areas = Array.from(new Set(matrix.map(row => row[0])));
const brl = new Intl.NumberFormat("pt-BR", {style:"currency",currency:"BRL"});
const storage = (bytes: number) => (bytes >= 2 ** 30
  ? (bytes / 2 ** 30).toLocaleString("pt-BR")+" GB"
  : (bytes / 2 ** 20).toLocaleString("pt-BR")+" MB");
const card = "min-w-0 rounded-2xl border bg-white p-5 shadow-sm";

export function CommercialPilot({plans}:{plans:BillingPlan[]}) {
  const [usage,setUsage] = useState<PilotUsage[] | null>(null);
  const [packs,setPacks] = useState<Recharge[] | null>(null);
  const [need,setNeed] = useState(15000);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function measure() {
    setBusy(true);
    setError("");
    setUsage(null);
    setPacks(null);
    try {
      const res = await fetch("/api/admin/billing/plans/pilot", {cache:"no-store"});
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.rows)) throw Error();
      setUsage(data.rows);
      setPacks(data.packs);
    } catch {
      setError("Medição indisponível. Verifique o acesso administrativo e a instalação do piloto.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-5 text-slate-900">
    <div>
      <p className="text-xs font-semibold text-blue-700">Simulação · versão {pilotVersion}</p>
      <h2 className="mt-1 text-xl font-semibold">Capacidade por contrato</h2>
      <p className="mt-1 text-sm text-slate-600">As empresas compartilham a franquia do pagador. Os novos limites estão em avaliação e não alteram contratos ou cobranças.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {pilotCodes.map(code => {
        const plan = plans.find(p => p.planCode === code && p.status === "active");
        const limits = plan && limitsFor(plan);
        if (!plan || !limits) return <div key={code} className={card}>{code} · indisponível no catálogo</div>;
        return <article key={code} className={card}>
          <h3 className="font-semibold text-blue-700">{plan.name}</h3>
          <p className="my-2 text-xl font-semibold">{code === "trial" ? plan.trialDays+" dias" : brl.format(plan.monthlyPriceBrl)}</p>
          <dl className="divide-y text-sm">{Object.entries({
            "Empresas / lojas": limits.companies, Agentes: limits.agents, WhatsApps: limits.whatsapp, Usuários: limits.users,
            "Perfis sociais": limits.profiles, [code === "trial"?"Posts no teste":"Posts por mês"]: limits.posts,
            "IA e voz": plan.includedCredits.toLocaleString("pt-BR")+" créditos",
            "Espaço": storage(plan.storageLimitBytes),
          }).map(([label,value])=><div className="flex justify-between gap-2 py-2" key={label}><dt>{label}</dt><dd className="font-semibold">{value ?? "—"}</dd></div>)}</dl>
        </article>;
      })}
    </div>
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Impacto nos contratos atuais</h3>
        <button type="button" className="ch-btn ch-btn-primary" onClick={measure} disabled={busy}><Activity size={16}/>{busy?"Consultando…":"Simular uso atual"}</button>
      </div>
      <p className="my-3 max-w-3xl text-sm text-slate-600">Mês atual em Brasília ou sete dias do teste. Cada post conta uma vez, mesmo em várias redes. Agendamentos e envios em confirmação reservam uma vaga. Contratos personalizados e internos ficam fora da simulação.</p>
      {error && <p role="alert">{error}</p>}
      {usage && <div className="max-h-80 overflow-auto">
        <p className="text-sm" role="status">{usage.length} contratos. Alertas a partir de 80%. A sugestão considera apenas as seis cotas operacionais.</p>
        {usage.map((row,i)=>{
          const comparison = compareUsage(row,plans);
          return <div key={i} className="mt-3 border-t pt-3 text-sm">
            <strong>{row.name} · {plans.find(p=>p.planCode===row.code)?.name ?? row.code}</strong>
            <p>{row.published} posts publicados · {row.reserved} reservados · {row.deliveries} entregas registradas</p>
            {!comparison ? <p>Plano indisponível para comparação.</p> : comparison.alerts.length ?
              <div className="flex flex-wrap gap-2 pt-2">{comparison.alerts.map(a=><span key={a.key} className={a.exceeded?"text-red-700":"text-amber-700"}>{pilotLabels[a.key]} {a.used}/{a.cap}</span>)}
              {comparison.suggested && <strong>Opção por capacidade · {comparison.suggested}</strong>}</div> : <p className="text-emerald-700">Abaixo de 80% das cotas medidas</p>}
          </div>;
        })}
      </div>}
    </div>
    {usage && <div className={card}>
      <h3 className="font-semibold">Recarga ou mudança de plano?</h3>
      <p className="my-2 text-sm text-slate-600">Estimativa para um mês sem saldo anterior, promoções ou taxas externas. Compare quando a única necessidade adicional for IA e voz.</p>
      <label className="flex flex-wrap items-center gap-3 text-sm">Créditos necessários
        <input type="number" min={0} max={1000000} className="rounded-lg border px-3 py-2" value={need} onChange={e=>setNeed(Math.min(1000000,Math.max(0,Math.ceil(Number(e.target.value)))))}/>
      </label>
      {!packs?.length && <p>Sem pacotes disponíveis para simular recargas.</p>}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">{plans.filter(p=>p.status==="active" && p.billingCycle==="recurring" && p.billingInterval==="month" && ["starter","pro","scale"].includes(p.planCode)).map(p=>{
        const extra = estimateRecharge(need-p.includedCredits,packs??[]);
        return <div key={p.id} className="rounded-xl bg-slate-50 p-3 text-sm"><strong>{p.name} · {extra===null?"Indisponível":brl.format(p.monthlyPriceBrl+extra)}</strong>
          <p>{brl.format(p.monthlyPriceBrl)} de plano{extra!==null && " + "+brl.format(extra)+" de recarga"}</p></div>;
      })}</div>
    </div>}
    <div className={card}>
      <h3 className="font-semibold">Distribuição proposta · {matrix.length} recursos</h3>
      <p className="mb-3 mt-1 text-sm text-slate-600">Proposta de 17/12/2026. Os cartões acima refletem os valores do catálogo atual. Itens em validação dependem de homologação.</p>
      {areas.map(area=><details key={area} className="group border-t">
        <summary className="flex cursor-pointer items-center justify-between py-3 font-medium">{area}<ChevronDown size={16} className="group-open:rotate-180"/></summary>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
          <thead><tr>{["Recurso","Start","Pro","Scale","Condição"].map(s=><th key={s} className="bg-slate-50 p-2">{s}</th>)}</tr></thead>
          <tbody>{matrix.filter(r=>r[0]===area).map(([,name,...cells])=><tr key={name} className="border-b">
            <th scope="row" className="w-1/3 p-2 font-medium">{name}</th>{cells.map((cell,i)=><td className="p-2" key={i}>{cell}</td>)}
          </tr>)}</tbody>
        </table></div>
      </details>)}
    </div>
  </section>;
}
