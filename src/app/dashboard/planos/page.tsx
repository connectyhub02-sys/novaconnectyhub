import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PricingPlansGrid } from "@/components/connectyhub-os/pricing-plans-grid";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccountCompletionRequiredError, assertAccountComplete } from "@/lib/account/signup-completion";
import { loadPendingPlan } from "@/lib/billing/pending-plan";
import { loadPublicPricingPlans } from "@/lib/billing/public-pricing-server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { createServiceClient } from "@/lib/supabase/service";
import { loadAcceptedCustomTerms, loadCustomContract } from "@/lib/billing/custom-contracts";
import { ArrowRight, BadgeCheck, Coins, Receipt } from "lucide-react";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { ContractDevelopmentSummary } from "@/components/connectyhub-os/contract-development-summary";
import { CustomContractOffer } from "@/components/connectyhub-os/custom-contract-offer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos | ConnectyHub",
  description: "Planos, créditos inclusos, armazenamento e limites do painel ConnectyHub.",
};

export default async function DashboardPlanosPage() {
  await connection();
  const workspace = await getOperationWorkspace({ allowRestricted: true, account: true });

  if (!workspace) {
    redirect("/login?next=%2Fdashboard%2Fplanos");
  }

  const organization = workspace.organization;
  if (!organization && !workspace.profile.isPlatformAdmin) redirect("/dashboard/empresa");
  const client = createServiceClient();

  try {
    await assertAccountComplete({ userId: workspace.user.id, client });
  } catch (error) {
    if (error instanceof AccountCompletionRequiredError) {
      redirect("/dashboard/minha-conta?complete=1&next=%2Fdashboard%2Fplanos");
    }

    throw error;
  }

  const [pendingPlan, pricingPlans] = await Promise.all([
    organization ? loadPendingPlan(client, organization.id) : null,
    loadPublicPricingPlans(client),
  ]);
  const currentPlanCode = getCurrentPurchasablePlanCode(organization?.planCode, organization?.status);
  const internal = workspace.profile.isPlatformAdmin && organization?.planCode === "internal";
  const currentPlanName = internal ? "Operação interna" : currentPlanCode ? pricingPlans.find(plan => plan.code === currentPlanCode)?.name ?? currentPlanCode : null;
  const custom = organization ? await loadCustomContract(client,organization.id) : null;
  const accepted = organization ? await loadAcceptedCustomTerms(client, organization.id) : null;

  return (
    <ConnectyShell
      activeHref="/dashboard/planos"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <section className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
        <PageHeader eyebrow="Conta" title="Planos" description={internal ? "Plano de uso próprio da ConnectyHub." : accepted ? "Condições, franquia e escopo do seu plano personalizado." : "Compare créditos, armazenamento, agentes e números de WhatsApp. Troque de plano quando sua operação crescer."} />

        <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100"><BadgeCheck className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-500">Seu plano atual</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{accepted ? accepted.name : currentPlanName ?? "Nenhum plano ativo"}</h2>
              {pendingPlan && !pendingPlan.inGoodStanding
                ? <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Pagamento pendente</span>
                : internal || currentPlanCode || accepted ? <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Ativo</span> : null}
            </div>
          </div>
          <Link href="/dashboard/creditos" className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"><Coins className="size-4" />Saldo e créditos</Link>
        </section>

        {pendingPlan ? <section className={`flex flex-col gap-4 rounded-2xl border p-5 shadow-sm sm:flex-row sm:items-center sm:p-6 ${pendingPlan.inGoodStanding ? "border-slate-200 bg-white" : "border-amber-200 bg-amber-50"}`}>
          <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${pendingPlan.inGoodStanding ? "bg-slate-100 text-slate-600" : "bg-amber-100 text-amber-700"}`}><Receipt className="size-6" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-slate-900">{pendingPlan.inGoodStanding ? "Próxima mensalidade disponível" : pendingPlan.renewal ? "Regularize seu plano" : "Conclua o pagamento do plano"}</h2>
            <p className="mt-0.5 text-sm text-slate-700">{pendingPlan.planName} · {pendingPlan.amountBrl.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            <p className="mt-1 text-sm text-slate-500">{pendingPlan.inGoodStanding ? "Seu plano está ativo. Você pode pagar a próxima mensalidade agora ou até o vencimento." : accepted ? "Seu contrato já está liberado. Esta cobrança permanece pendente para o próximo vencimento." : "A liberação acontece após a confirmação do pagamento."}</p>
          </div>
          <Link href={pendingPlan.checkoutUrl} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition ${pendingPlan.inGoodStanding ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50" : "bg-blue-700 text-white shadow-lg shadow-blue-700/20 hover:bg-blue-600"}`}>{pendingPlan.inGoodStanding ? "Pagar mensalidade" : "Pagar fatura do plano"}<ArrowRight className="size-4" /></Link>
        </section> : null}

        {accepted && <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold">Plano personalizado: {accepted.name}{accepted.custom_contract_version ? ` · versão ${accepted.custom_contract_version}` : ""}</h2>
          <p className="text-sm text-slate-600">{Number(accepted.price_brl).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}/mês · {Number(accepted.included_credits).toLocaleString("pt-BR")} créditos por ciclo</p>
          <ContractDevelopmentSummary scope={accepted.development_scope} />
        </section>}
        {custom && custom.id !== accepted?.custom_contract_id && <CustomContractOffer name={custom.name} price={Number(custom.monthly_price_brl)} credits={Number(custom.included_credits)} planCode={custom.base_plan_code} version={custom.version} developmentScope={custom.development_scope}/>}

        {internal && <Link href="/admin/planos" className="ch-btn ch-btn-secondary">Gerenciar planos da plataforma</Link>}
        {!internal && !accepted && <PricingPlansGrid
          currentPlanCode={currentPlanCode}
          initialPlans={pricingPlans}
          pendingPlan={pendingPlan}
          surface="dashboard"
        />}
      </section>
    </ConnectyShell>
  );
}

function getCurrentPurchasablePlanCode(planCode: string | null | undefined, status: string | null | undefined) {
  const normalizedStatus = status?.trim().toLowerCase();

  if (!planCode || !normalizedStatus) {
    return null;
  }

  return ["active", "trial", "trial_pending", "internal"].includes(normalizedStatus)
    ? planCode
    : null;
}
