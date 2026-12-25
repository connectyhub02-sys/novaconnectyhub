import "server-only";

import { loadPublicPricingPlans } from "@/lib/billing/public-pricing-server";
import type { PublicPricingPlan } from "@/lib/billing/public-pricing";

export function planLine(plan: PublicPricingPlan) {
  const price = plan.trial ? `grátis por ${plan.period.replace("/", "")}` : `${plan.price.replace(/\s/g, " ")}${plan.period.replace("/", " por ")}`;
  return `${plan.name}: ${price}. ${plan.included.slice(plan.trial ? 1 : 0, 6).join(", ")}.`;
}

/** The plans as plain text, for pages and for the files AI assistants read. Never blocks the page. */
export async function publicPlanLines() {
  try {
    return (await loadPublicPricingPlans()).filter((plan) => ["trial", "starter", "pro", "scale"].includes(plan.code)).map(planLine);
  } catch {
    return [];
  }
}
