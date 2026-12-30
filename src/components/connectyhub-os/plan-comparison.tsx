"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { PlatformOffers } from "@/components/commerce/platform-offers";
import type { PublicPricingPlan } from "@/lib/billing/public-pricing";
import { cn } from "@/lib/utils";
import { AccountCard, Chip, Notice } from "./account-kit";

export type OpenPlanBill = { subscriptionId: string; planCode: string; planName: string; amountBrl: number; renewal: boolean; inGoodStanding: boolean; checkoutUrl: string };
type Reply = { code?: string; message?: string; error?: string; checkoutUrl?: string; pendingPlanCode?: string };

const highlights = 6;

export function PlanComparison({ plans, currentPlanCode, bill }: { plans: PublicPricingPlan[]; currentPlanCode: string | null; bill: OpenPlanBill | null }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [change, setChange] = useState<{ from: string; to: PublicPricingPlan } | null>(null);
  const [full, setFull] = useState(false);
  const current = plans.find((plan) => plan.code === currentPlanCode) ?? null;
  // The trial is where people start, never something to go back to.
  const offered = plans.filter((plan) => !plan.trial);

  async function choose(plan: PublicPricingPlan, replacePending = false) {
    if (busy) return;
    setNotice(null);
    // A plan in good standing has a bill for the next month; only an unpaid choice has to be finished.
    if (!replacePending && bill && !bill.inGoodStanding && bill.planCode === plan.code) { window.location.assign(bill.checkoutUrl); return; }
    // Whoever already has a plan just changes it; only a first choice still unpaid is replaced.
    if (!replacePending && bill && !bill.renewal && !bill.inGoodStanding && bill.planCode !== plan.code) { setChange({ from: bill.planName, to: plan }); return; }
    setBusy(plan.code);
    try {
      const response = await fetch("/api/dashboard/billing/plan-intent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planCode: plan.code, replacePending }) });
      const data = (await response.json().catch(() => null)) as Reply | null;
      if (data?.code === "pending_plan_exists") { setChange({ from: plans.find((item) => item.code === data.pendingPlanCode)?.name ?? "anterior", to: plan }); return; }
      if (!response.ok) throw new Error(data?.error ?? "Não foi possível escolher este plano.");
      if (data?.checkoutUrl) { window.location.assign(data.checkoutUrl); return; }
      setNotice({ tone: "good", text: data?.message ?? "Pedido recebido. A mudança aparece aqui assim que for concluída." });
    } catch (problem) {
      setNotice({ tone: "bad", text: problem instanceof Error ? problem.message : "Não foi possível escolher este plano." });
    } finally { setBusy(null); }
  }

  function label(plan: PublicPricingPlan) {
    if (plan.code === currentPlanCode) return "Seu plano atual";
    if (bill && !bill.inGoodStanding && bill.planCode === plan.code) return "Finalizar pagamento";
    if (!current || current.trial) return `Assinar ${plan.name}`;
    return plan.priceValue > current.priceValue ? `Subir para o ${plan.name}` : `Mudar para o ${plan.name}`;
  }

  if (!offered.length) return <AccountCard><p className="text-sm text-slate-600">Não foi possível carregar os planos agora. Atualize a página para tentar de novo.</p></AccountCard>;

  return (
    <div className="space-y-4">
      {change ? (
        <AccountCard title={`Trocar para o ${change.to.name}?`} description={`A cobrança em aberto do plano ${change.from} será cancelada e você paga a do ${change.to.name}.`}>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ch-mini ch-mini-primary" onClick={() => { const plan = change.to; setChange(null); void choose(plan, true); }}>Trocar para o {change.to.name}</button>
            <button type="button" className="ch-mini" onClick={() => setChange(null)}>Manter como está</button>
          </div>
        </AccountCard>
      ) : null}
      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
      <div className="grid gap-4 md:grid-cols-3">
        {offered.map((plan) => {
          const mine = plan.code === currentPlanCode, featured = !mine && Boolean(plan.popular);
          return (
            <article key={plan.code} className={cn("ch-account-card flex min-w-0 flex-col p-5 sm:p-6", mine ? "ring-2 ring-blue-600" : "")}>
              <div className="flex min-h-6 items-center justify-between gap-2">
                <h3 className="text-base font-semibold">{plan.name}</h3>
                {mine ? <Chip tone="info">Atual</Chip> : featured ? <Chip tone="good">Mais escolhido</Chip> : null}
              </div>
              <p className="mt-3 flex items-baseline gap-1"><span className="text-3xl font-semibold tracking-tight tabular-nums">{plan.price}</span><span className="text-sm text-slate-500">{plan.period}</span></p>
              {plan.firstPurchasePrice ? <p className="mt-1 text-sm font-medium text-emerald-700">Primeira compra por {plan.firstPurchasePrice}</p> : null}
              {plan.annualDiscountPercent ? <p className="mt-1 text-xs text-slate-500">{plan.annualDiscountPercent}% de desconto no pagamento anual.</p> : null}
              <p className="mt-2 text-sm leading-5 text-slate-500">{plan.description}</p>
              <button type="button" disabled={mine || busy !== null} onClick={() => void choose(plan)} className={cn("ch-mini mt-4 w-full", mine ? "" : "ch-mini-primary")}>
                {busy === plan.code ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : null}{label(plan)}
              </button>
              <PlatformOffers planCode={plan.code} />
              <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-5 text-sm leading-5 text-slate-700">
                {[...(plan.storage ? [`${plan.storage.limitLabel} para arquivos`] : []), ...plan.included].slice(0, full ? undefined : highlights + 1).map((item) => (
                  <li key={item} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" /><span className="min-w-0">{item}</span></li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="ch-mini" aria-pressed={full} onClick={() => setFull((value) => !value)}>{full ? "Ver só o principal" : "Ver tudo que cada plano inclui"}</button>
        <p className="text-xs leading-5 text-slate-500">Recargas, consultas, mensagens oficiais do WhatsApp e anúncios são pagos à parte.</p>
      </div>
      <InvitationCard />
    </div>
  );
}

function InvitationCard() {
  return (
    <AccountCard title="Precisa de algo feito para a sua empresa?" description="Desenvolvemos um software com a sua marca, os seus recursos e as suas integrações." action={
      <Link href="/solucoes-personalizadas" className="ch-mini">Conhecer o personalizado<ArrowRight className="size-3.5" aria-hidden="true" /></Link>
    } />
  );
}
