import "server-only";
import type { GoogleAdsContext } from "./client";
import { cleanKeyword, micros, type CampaignPlan } from "./plan";
import { researchPlaces } from "./places";

export type KeywordIdea = { text: string; searches: number; competition: "LOW" | "MEDIUM" | "HIGH" | null; low: number; high: number; months: number[] };
/** The quota at Google is shared by every company, so equal questions are answered from memory for one day. */
const memory = new Map<string, { at: number; value: unknown }>(), day = 86400000;
async function remembered<T>(key: string, run: () => Promise<T>): Promise<T> {
  const old = memory.get(key);
  if (old && Date.now() - old.at < day) return old.value as T;
  const value = await run();
  if (memory.size > 400) memory.delete(memory.keys().next().value as string);
  memory.set(key, { at: Date.now(), value });
  return value;
}
const brl = (v: unknown) => Math.round((Number(v) || 0) / 10000) / 100;

/** What people really search on Google, with monthly volume and the price range of the top of the page. Free and read-only. */
export async function keywordIdeas(ctx: GoogleAdsContext, input: { seeds: string[]; url?: string; places?: Pick<CampaignPlan, "country" | "geo"> }) {
  const seeds = [...new Set(input.seeds.map(cleanKeyword).filter(Boolean))].slice(0, 20), url = input.url && /^https:\/\//.test(input.url) ? input.url : "";
  if (!seeds.length && !url) throw Error("Escreva o que você vende ou informe a página.");
  const { ids, exact } = researchPlaces(input.places ?? { country: true, geo: [] });
  const seed = seeds.length && url ? { keywordAndUrlSeed: { url, keywords: seeds } } : seeds.length ? { keywordSeed: { keywords: seeds } } : { urlSeed: { url } };
  const ideas = await remembered(JSON.stringify(["ideas", ids, seed]), async () => {
    const data = await ctx.call(ctx.path("").replace(/\/$/, "") + ":generateKeywordIdeas", { language: "languageConstants/1014", geoTargetConstants: ids.map(i => `geoTargetConstants/${i}`), keywordPlanNetwork: "GOOGLE_SEARCH", includeAdultKeywords: false, pageSize: 300, ...seed });
    return (Array.isArray(data.results) ? data.results : []).map((r: { text?: string; keywordIdeaMetrics?: Record<string, unknown> }): KeywordIdea => {
      const m = r.keywordIdeaMetrics ?? {}, months = Array.isArray(m.monthlySearchVolumes) ? m.monthlySearchVolumes as { monthlySearches?: string }[] : [];
      return { text: cleanKeyword(r.text), searches: Number(m.avgMonthlySearches) || 0, competition: ["LOW", "MEDIUM", "HIGH"].includes(String(m.competition)) ? m.competition as KeywordIdea["competition"] : null,
        low: brl(m.lowTopOfPageBidMicros), high: brl(m.highTopOfPageBidMicros), months: months.slice(-12).map(x => Number(x.monthlySearches) || 0) };
    }).filter(k => k.text && k.text.length <= 80 && k.text.split(" ").length <= 10);
  });
  return { ideas, exact };
}
/** Clicks and cost Google expects for these keywords in 30 days. An estimate, never a promise. */
export async function keywordForecast(ctx: GoogleAdsContext, plan: CampaignPlan) {
  const { ids, exact } = researchPlaces(plan), groups = plan.groups.map(g => ({ keywords: g.keywords.map(k => ({ text: k.text, matchType: k.match })) })).filter(g => g.keywords.length);
  if (!groups.length) return null;
  const date = (n: number) => new Date(Date.now() + n * day).toISOString().slice(0, 10);
  const body = { currencyCode: "BRL", forecastPeriod: { startDate: date(1), endDate: date(30) }, campaign: { languageConstants: ["languageConstants/1014"], geoTargetConstants: ids.map(i => `geoTargetConstants/${i}`), adGroups: groups,
    biddingStrategy: { maximizeClicksBiddingStrategy: { dailyTargetSpendMicros: micros(plan.daily), ...(plan.maxCpc ? { maxCpcBidCeilingMicros: micros(plan.maxCpc) } : {}) } } } };
  const m = await remembered(JSON.stringify(["forecast", body]), async () => {
    const data = await ctx.call(ctx.path("").replace(/\/$/, "") + ":generateKeywordForecastMetrics", body);
    return (data.campaignForecastMetrics ?? {}) as Record<string, unknown>;
  });
  const clicks = Math.round(Number(m.clicks) || 0), cost = brl(m.costMicros);
  return { clicks, cost, cpc: clicks ? Math.round(cost / clicks * 100) / 100 : 0, exact };
}
