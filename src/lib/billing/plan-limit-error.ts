export type ContractCapacity = {
  planCode: string | null; planName: string | null; unlimited: boolean;
  agentLimit: number | null; companyLimit: number | null; agents: number; companies: number;
  byCompany: Array<{ id: string; name: string; agents: number }>;
};

export type PlanLimitDetail = { kind: "company" | "agent"; planName: string | null; agentLimit: number | null;
  companyLimit: number | null; agents: number; companies: number; byCompany: ContractCapacity["byCompany"]; upgradeUrl: string };

const plural = (n: number | null, one: string, many: string) => `${n ?? 0} ${n === 1 ? one : many}`;

/** The plan is full. The client shows the upgrade dialog from `planLimit`. */
export class PlanLimitError extends Error {
  readonly status = 402;
  readonly detail: PlanLimitDetail;
  constructor(kind: "company" | "agent", capacity: ContractCapacity) {
    const plan = capacity.planName ? `O plano ${capacity.planName}` : "Seu plano";
    super(kind === "company"
      ? `${plan} permite ${plural(capacity.companyLimit, "empresa", "empresas")}, e todas já estão em uso. Suba de plano para criar outra empresa.`
      : `${plan} tem ${plural(capacity.agentLimit, "agente", "agentes")} para dividir entre as suas empresas, e todos já estão trabalhando. Libere um agente em outra empresa ou suba de plano.`);
    this.name = "PlanLimitError";
    this.detail = { kind, planName: capacity.planName, agentLimit: capacity.agentLimit, companyLimit: capacity.companyLimit,
      agents: capacity.agents, companies: capacity.companies, byCompany: capacity.byCompany, upgradeUrl: "/dashboard/planos" };
  }
}
