import type { Metrics } from "./model";
/** One product of the store inside one campaign (pure code). */
export type ProductRow = { item: string; title: string; brand: string; campaignId: string; campaign: string; kind: string; metrics: Metrics; excluded: boolean; advice: "cut" | "keep" | "watch" };
/** Enough clicks, or more than one and a half sale's cost, and nothing sold. */
export function productAdvice(m: Metrics, averageCpa: number | null): ProductRow["advice"] {
  if (m.conversions >= 1) return "keep";
  return m.clicks >= 20 || (averageCpa !== null && m.clicks >= 5 && m.cost >= averageCpa * 1.5) ? "cut" : "watch";
}
