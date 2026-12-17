import type { BillingPlan } from "./plans";

export const pilotVersion = "2026-12-17";
export const pilotLimits = {
  trial: { companies: 1, profiles: 1, posts: 3 },
  starter: { companies: 1, profiles: 3, posts: 30 },
  pro: { companies: 2, profiles: 10, posts: 120 },
  scale: { companies: 5, profiles: 25, posts: 300 },
} as const;
export type PilotCode = keyof typeof pilotLimits;
export const pilotCodes = Object.keys(pilotLimits) as PilotCode[];
export function isPilotCode(code: string): code is PilotCode {
  return Object.hasOwn(pilotLimits, code);
}

export const publishingBenefit = "Publicação e agendamento nas redes sociais";
export const pilotLabels = {
  companies: "Empresas", agents: "Agentes", whatsapp: "WhatsApps", users: "Usuários",
  profiles: "Perfis sociais", posts: "Posts e reservas",
};
export type PilotResource = keyof typeof pilotLabels;
export const resources = Object.keys(pilotLabels) as PilotResource[];
export type PilotUsage = Record<PilotResource, number> & {
  name: string; code: string; published: number; reserved: number; deliveries: number;
};

export function limitsFor(plan: BillingPlan) {
  if (!isPilotCode(plan.planCode)) return null;
  return { ...pilotLimits[plan.planCode], agents: plan.agentLimit, whatsapp: plan.whatsappInstanceLimit, users: plan.userLimit };
}

export function compareUsage(row: PilotUsage, catalog: BillingPlan[]) {
  const candidates = catalog.filter(p => p.status === "active" && isPilotCode(p.planCode));
  const current = candidates.find(p => p.planCode === row.code);
  const limits = current && limitsFor(current);
  if (!limits) return null;
  const alerts = resources.flatMap(key => {
    const cap = limits[key];
    if (cap == null || row[key] < cap * 0.8) return [];
    return [{ key, used: row[key], cap, exceeded: row[key] > cap }];
  });
  const next = candidates.filter(p => {
    const values = limitsFor(p);
    return values && p.planCode !== "trial" && resources.every(k => values[k] != null && row[k] <= values[k]);
  }).sort((a,b) => a.monthlyPriceBrl - b.monthlyPriceBrl)[0];
  return { alerts, suggested: alerts.some(a => a.exceeded) ? next?.name ?? "Sob medida" : null };
}

export type Recharge = { credits:number; amount:number };

// Minimum cost to cover a deficit. Round currency to cents, never credits to a package.
export function estimateRecharge(deficit: number, offers: Recharge[]) {
  if (deficit <= 0) return 0;
  if (!Number.isFinite(deficit) || deficit > 1_000_000) return null;
  const valid = offers.filter(o => Number.isSafeInteger(o.credits) && o.credits > 0 && Number.isFinite(o.amount) && o.amount > 0);
  if (!valid.length) return null;
  const gcd = (a:number, b:number):number => b === 0 ? a : gcd(b,a%b);
  const step = valid.reduce((unit,p)=>gcd(unit,p.credits),0);
  const costs = new Float64Array(Math.ceil(deficit / step) + 1).fill(Infinity);
  costs[0]=0;
  for (const offer of valid) {
    const size = offer.credits / step;
    const cents = Math.round(offer.amount * 100);
    for (let i=1;i<costs.length;i++) {
      costs[i]=Math.min(costs[i],costs[Math.max(0,i-size)]+cents);
    }
  }
  return costs[costs.length-1] / 100;
}
