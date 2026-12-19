import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { getContractAccess } from "@/lib/billing/contract-access";
import { getOrganizationPlanLimits } from "@/lib/billing/trial";
import { PlanLimitError, type ContractCapacity } from "@/lib/billing/plan-limit-error";

export { PlanLimitError, type ContractCapacity };

const closed = ["archived", "cancelled", "canceled", "deleted"];

/**
 * One contract, one pool. The plan's agents are shared by every company of the contract,
 * and the contract may hold as many companies as the plan has agents. Credits already
 * come out of the billing organization wallet.
 */
export async function getContractCapacity(organizationId: string, client: SupabaseClient = createServiceClient()): Promise<ContractCapacity> {
  const [access, limits] = await Promise.all([getContractAccess(organizationId, client), getOrganizationPlanLimits({ organizationId, client })]);
  const billing = access.billing_organization_id;
  const { data: orgs, error } = await client.from("organizations").select("id,name,status")
    .or(`id.eq.${billing},billing_organization_id.eq.${billing}`);
  if (error) throw new Error("Não foi possível conferir as empresas do contrato.");
  const companies = (orgs ?? []).filter(o => !closed.includes(String(o.status)));
  const ids = companies.map(o => o.id as string);
  const { data: agents, error: agentError } = ids.length ? await client.from("agent_registry").select("organization_id")
    .eq("scope", "organization").in("organization_id", ids).contains("metadata", { client_created: true, agent_kind: "whatsapp" })
    .neq("status", "archived") : { data: [], error: null };
  if (agentError) throw new Error("Não foi possível conferir os agentes do contrato.");
  const unlimited = limits.agentLimit >= Number.MAX_SAFE_INTEGER;
  const { data: plan } = await client.from("billing_plans").select("name").eq("plan_code", limits.planCode ?? "").maybeSingle();
  return {
    planCode: limits.planCode, planName: plan?.name ?? null, unlimited,
    agentLimit: unlimited ? null : limits.agentLimit, companyLimit: unlimited ? null : Math.max(limits.agentLimit, 1),
    agents: agents?.length ?? 0, companies: companies.length,
    byCompany: companies.map(o => ({ id: o.id as string, name: String(o.name), agents: (agents ?? []).filter(a => a.organization_id === o.id).length })),
  };
}

export async function assertCanCreateCompany(organizationId: string, client?: SupabaseClient) {
  const capacity = await getContractCapacity(organizationId, client);
  if (capacity.companyLimit !== null && capacity.companies >= capacity.companyLimit) throw new PlanLimitError("company", capacity);
  return capacity;
}

export async function assertCanCreateAgent(organizationId: string, client?: SupabaseClient) {
  const capacity = await getContractCapacity(organizationId, client);
  if (capacity.agentLimit !== null && capacity.agents >= capacity.agentLimit) throw new PlanLimitError("agent", capacity);
  return capacity;
}
