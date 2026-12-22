import { activityLabel } from "@/lib/whatsapp/activity-profile";
import { activityPresets, type AgentActivityId } from "@/lib/whatsapp/activity-presets";

export const NO_NICHE = "sem_ramo";
export type CustomerCompany = { id: string; activity: string | null; status: string; planCode: string };
export type NicheCount = { id: string; label: string; total: number; active: number };

const closed = ["archived", "cancelled", "canceled", "deleted"];
/** Our own companies and closed ones are not customers. */
export const isCustomerCompany = (company: CustomerCompany) => company.planCode !== "internal" && !closed.includes(company.status);
export const nicheId = (activity: string | null) => activity && Object.hasOwn(activityPresets, activity) ? activity : NO_NICHE;

/** Counts each company once, even with several people in it. Companies without a niche come last. */
export function countNiches(companies: CustomerCompany[]): NicheCount[] {
  const niches = new Map<string, NicheCount>();
  for (const company of new Map(companies.filter(isCustomerCompany).map(item => [item.id, item])).values()) {
    const id = nicheId(company.activity);
    const item = niches.get(id) ?? { id, label: id === NO_NICHE ? "Sem ramo informado" : activityLabel(id as AgentActivityId) ?? id, total: 0, active: 0 };
    item.total++; if (company.status === "active") item.active++;
    niches.set(id, item);
  }
  return [...niches.values()].sort((a, b) => Number(a.id === NO_NICHE) - Number(b.id === NO_NICHE) || b.total - a.total || a.label.localeCompare(b.label, "pt-BR"));
}
