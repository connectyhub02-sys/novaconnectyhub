import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountCard } from "@/components/connectyhub-os/account-kit";
import { PlanBillingConsole } from "@/components/connectyhub-os/plan-billing-console";
import { getContractCapacity } from "@/lib/billing/contract-capacity";
import { getOrganizationStorageState } from "@/lib/storage/quotas";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccountCompletionRequiredError, assertAccountComplete } from "@/lib/account/signup-completion";
import { loadPendingPlan } from "@/lib/billing/pending-plan";
import { loadPublicPricingPlans } from "@/lib/billing/public-pricing-server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { createServiceClient } from "@/lib/supabase/service";
import { loadAcceptedCustomTerms, loadCustomContract } from "@/lib/billing/custom-contracts";
import { ContractDevelopmentSummary } from "@/components/connectyhub-os/contract-development-summary";
import { CustomContractOffer } from "@/components/connectyhub-os/custom-contract-offer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Plano e faturas | ConnectyHub",
  description: "Planos, créditos inclusos, armazenamento e limites do painel ConnectyHub.",
};

export default async function DashboardPlanosPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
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
  const limits = organization ? await loadPlanLimits(client, organization.id) : null;
  const wantsPlan = Boolean((await searchParams)?.plan);

  return (
    <ConnectyShell
      activeHref="/dashboard/planos"
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization?.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      <PlanBillingConsole
        plans={pricingPlans}
        currentPlanCode={currentPlanCode}
        planName={accepted ? accepted.name : currentPlanName}
        bill={pendingPlan}
        limits={limits}
        internal={internal}
        custom={Boolean(accepted)}
        preferPlans={wantsPlan || !currentPlanCode || currentPlanCode === "trial"}
      >
        {accepted && <AccountCard title={`Plano personalizado: ${accepted.name}${accepted.custom_contract_version ? ` · versão ${accepted.custom_contract_version}` : ""}`} description={`${money(Number(accepted.price_brl))} por mês · ${Number(accepted.included_credits).toLocaleString("pt-BR")} créditos por ciclo`}>
          <ContractDevelopmentSummary scope={accepted.development_scope} />
        </AccountCard>}
        {custom && custom.id !== accepted?.custom_contract_id && <CustomContractOffer name={custom.name} price={Number(custom.monthly_price_brl)} credits={Number(custom.included_credits)} planCode={custom.base_plan_code} version={custom.version} developmentScope={custom.development_scope}/>}
        {internal && <Link href="/admin/planos" className="ch-mini w-fit">Gerenciar planos da plataforma</Link>}
      </PlanBillingConsole>
    </ConnectyShell>
  );
}

/** The limits are a help on the screen: without them the page still opens for payment. */
async function loadPlanLimits(client: ReturnType<typeof createServiceClient>, organizationId: string) {
  try {
    const [capacity, storage] = await Promise.all([getContractCapacity(organizationId, client), getOrganizationStorageState({ client, organizationId })]);
    return { agents: capacity.agents, agentLimit: capacity.agentLimit, companies: capacity.companies, companyLimit: capacity.companyLimit,
      storageUsedBytes: storage.usage.usedBytes, storageLimitBytes: storage.entitlement.totalStorageLimitBytes };
  } catch (error) {
    console.error("plan_limits_failed", { message: error instanceof Error ? error.message : "unknown" });
    return null;
  }
}

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function getCurrentPurchasablePlanCode(planCode: string | null | undefined, status: string | null | undefined) {
  const normalizedStatus = status?.trim().toLowerCase();

  if (!planCode || !normalizedStatus) {
    return null;
  }

  return ["active", "trial", "trial_pending", "internal"].includes(normalizedStatus)
    ? planCode
    : null;
}
