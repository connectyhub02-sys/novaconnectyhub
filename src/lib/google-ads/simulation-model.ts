/** Reading of the numbers Google gives for other budgets and bids (pure code). */
export type SimPoint = { value: number; cost: number; clicks: number; impressions: number; conversions: number; sales: number };
export type Simulation = { kind: "BUDGET" | "CPC_BID" | "TARGET_CPA" | "TARGET_ROAS"; since: string; until: string; points: SimPoint[] };
/** Between two points Google calculated; outside them there is no answer, so nothing is invented. */
export function estimateAt(points: SimPoint[], value: number): SimPoint | null {
  const list = [...points].sort((a, b) => a.value - b.value); if (!list.length || value < list[0].value || value > list[list.length - 1].value) return null;
  const i = list.findIndex(p => p.value >= value), b = list[i]; if (b.value === value || i === 0) return { ...b, value };
  const a = list[i - 1], t = (value - a.value) / (b.value - a.value), mix = (k: keyof SimPoint) => a[k] + (b[k] - a[k]) * t;
  return { value, cost: mix("cost"), clicks: mix("clicks"), impressions: mix("impressions"), conversions: mix("conversions"), sales: mix("sales") };
}
/** What changes from one amount to the other, and what each extra click costs. */
export function compareSim(now: SimPoint, next: SimPoint) {
  const clicks = Math.round(next.clicks) - Math.round(now.clicks), cost = next.cost - now.cost, conversions = next.conversions - now.conversions;
  return { clicks, cost, conversions, perClick: clicks > 0 && cost > 0 ? cost / clicks : null };
}
