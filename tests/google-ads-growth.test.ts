import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/google-ads/media", () => ({ preparePlanMedia: vi.fn() }));
import { campaignAsPlan, editCampaign } from "@/lib/google-ads/actions";
import { cleanSite, saveCustomAudience } from "@/lib/google-ads/audiences";
import { listBrandLists, saveBrandList, suggestBrands } from "@/lib/google-ads/brands";
import type { GoogleAdsContext, MutateOperation, Row } from "@/lib/google-ads/client";
import { applyLabel } from "@/lib/google-ads/labels";
import { readManager, readTermGroups } from "@/lib/google-ads/manager";
import { emptyMetrics } from "@/lib/google-ads/model";
import { buildOperations, normalizePlan, planProblems } from "@/lib/google-ads/plan";
import { productAdvice } from "@/lib/google-ads/product-model";
import { readProducts, setProducts } from "@/lib/google-ads/products";
import { seasonProblem, seasonState } from "@/lib/google-ads/season-model";
import { cancelSeason, saveSeason } from "@/lib/google-ads/seasons";
import { compareSim, estimateAt } from "@/lib/google-ads/simulation-model";
import { readSimulation } from "@/lib/google-ads/simulations";
import { saveTracking } from "@/lib/google-ads/tracking";
import { cleanSuffix, linkWith, standardSuffix, suffixProblem } from "@/lib/google-ads/tracking-model";

const sent: MutateOperation[][] = [], calls: { path: string; body: Record<string, unknown> }[] = [];
let answer: (q: string) => object[] = () => [], onCall: () => Record<string, unknown> = () => ({});
const chain: Record<string, unknown> = {}; for (const k of ["select", "eq", "insert", "maybeSingle"]) chain[k] = () => Object.assign(Promise.resolve({ data: null, error: null }), chain);
const ctx = { client: { from: () => chain }, organizationId: "org", customerId: "1", scopes: [], path: (p: string) => `customers/1/${p}`, search: async (q: string) => answer(q) as Row[], mutate: async (ops: MutateOperation[]) => { sent.push(ops); return []; }, call: async (path: string, body: Record<string, unknown>) => { calls.push({ path, body }); return onCall(); } } as unknown as GoogleAdsContext;
beforeEach(() => { sent.length = 0; calls.length = 0; answer = () => []; onCall = () => ({}); });
const metrics = (p: object) => ({ ...emptyMetrics(), ...p }), json = () => JSON.stringify(sent[0]), far = "2099-01-10";

describe("budget simulator", () => {
  const p = (value: number, clicks: number, cost: number) => ({ value, clicks, cost, impressions: 0, conversions: 0, sales: 0 }), points = [p(20, 100, 140), p(40, 180, 280), p(80, 220, 420)];
  it("answers between two points and never outside them", () => { expect(estimateAt(points, 30)?.clicks).toBe(140); expect(estimateAt(points, 40)?.clicks).toBe(180); expect(estimateAt(points, 10)).toBeNull(); expect(estimateAt(points, 100)).toBeNull(); });
  it("tells what each extra click costs", () => { expect(compareSim(points[0], points[1])).toMatchObject({ clicks: 80, cost: 140, perClick: 1.75 }); expect(compareSim(points[1], points[0]).perClick).toBeNull(); });
  it("reads Google's points and ignores other kinds", () => {
    const s = readSimulation({ type: "BUDGET", startDate: "2026-12-10", endDate: "2026-12-16", budgetPointList: { points: [{ budgetAmountMicros: "50000000", clicks: "90", costMicros: "300000000", biddableConversions: 3 }, { budgetAmountMicros: "30000000", clicks: "60", costMicros: "200000000" }] } });
    expect(s?.points.map(x => x.value)).toEqual([30, 50]); expect(s?.points[1]).toMatchObject({ cost: 300, conversions: 3 }); expect(readSimulation({ type: "CPV_BID" })).toBeNull();
  });
});
describe("custom audience", () => {
  it("creates it with words and sites, in its own service", async () => {
    onCall = () => ({ results: [{ resourceName: "customers/1/customAudiences/55" }] }); const r = await saveCustomAudience(ctx, "u", { name: "Estética", words: ["Limpeza de Pele", "limpeza de pele"], sites: ["concorrente.com.br"], mode: "SEARCH" });
    expect(r.id).toBe("55"); expect(calls[0].path).toBe("customers/1/customAudiences:mutate"); expect(JSON.stringify(calls[0].body)).toContain('"members":[{"memberType":"KEYWORD","keyword":"limpeza de pele"},{"memberType":"URL","url":"https://concorrente.com.br/"}]');
  });
  it("refuses what is not a site or is empty", async () => { expect(cleanSite("não é site")).toBe(""); await expect(saveCustomAudience(ctx, "u", { name: "Teste", sites: ["abc"] })).rejects.toThrow("não parece um site"); await expect(saveCustomAudience(ctx, "u", { name: "Teste" })).rejects.toThrow("Inclua"); });
  it("goes into a Display campaign and never into Search", () => {
    const base = { name: "T", url: "https://a.com.br/", country: true, daily: 30, customAudiences: ["55"], businessName: "A", groups: [{ name: "A", headlines: ["Um"], descriptions: ["Dois"] }] };
    const ops = (kind: string) => JSON.stringify(buildOperations({ customerId: "1", plan: normalizePlan({ ...base, kind }), status: "PAUSED", stamp: "x", media: { landscape: [], square: [], portrait: [], logos: [] }, today: "2026-12-24", geoTargets: {} } as never));
    expect(ops("DISPLAY")).toContain('"customAudience":{"customAudience":"customers/1/customAudiences/55"}'); expect(ops("DEMAND_GEN")).toContain('"segments":[{"customAudience"'); expect(ops("SEARCH")).not.toContain("customAudience");
  });
});
describe("start date and codes in the links", () => {
  const plan = (p: object) => normalizePlan({ kind: "SEARCH", name: "T", url: "https://a.com.br/", country: true, daily: 30, days: 10, ...p }), head = (p: object) => JSON.stringify(buildOperations({ customerId: "1", plan: plan(p), status: "ENABLED", stamp: "x", media: {}, today: "2026-12-24", geoTargets: {} } as never)[1]);
  it("counts the days from the chosen start", () => { expect(head({ startDate: "2027-01-10" })).toContain('"startDateTime":"2027-01-10 00:00:00","endDateTime":"2027-01-20 23:59:59"'); });
  it("a date that has passed means now", () => { const t = head({ startDate: "2026-12-01" }); expect(t).not.toContain("startDateTime"); expect(t).toContain("2027-01-03 23:59:59"); });
  it("sends the codes and explains the wrong ones", () => {
    expect(head({ urlSuffix: "?utm_source=google" })).toContain('"finalUrlSuffix":"utm_source=google"'); expect(suffixProblem(standardSuffix)).toBeNull(); expect(suffixProblem("utm_campaign=natal 2026")).toContain("espaço"); expect(suffixProblem("utm_source")).toContain("nome e valor"); expect(suffixProblem("https://a.com")).toContain("sem o endereço");
    expect(planProblems(plan({ urlSuffix: "a b=1" })).join()).toContain("espaço"); expect(linkWith("https://a.com/?x=1", "utm_campaign={campaignid}")).toBe("https://a.com/?x=1&utm_campaign=123456"); expect(cleanSuffix(" ?a=1")).toBe("a=1");
  });
  const campaign = (c: object) => (q: string) => /FROM campaign_criterion/.test(q) ? [] : [{ campaign: { id: "7", name: "C", advertisingChannelType: "SEARCH", biddingStrategyType: "TARGET_SPEND", ...c }, campaignBudget: { amountMicros: "30000000" } }];
  it("only changes the start of what has not begun", async () => {
    answer = campaign({ startDateTime: "2099-01-01 00:00:00" }); await editCampaign(ctx, "u", "7", { startDate: far, urlSuffix: "" }); expect(json()).toContain(`"startDateTime":"${far} 00:00:00"`); expect(json()).toContain('"updateMask":"finalUrlSuffix"');
    await expect(editCampaign(ctx, "u", "7", { startDate: "2020-01-01" })).rejects.toThrow("a partir de hoje"); await expect(editCampaign(ctx, "u", "7", { startDate: far, endDate: "2099-01-05" })).rejects.toThrow("antes do término");
    answer = campaign({ startDateTime: "2024-01-01 00:00:00" }); await expect(editCampaign(ctx, "u", "7", { startDate: far })).rejects.toThrow("já começou");
  });
  it("a copy keeps the codes and forgets the old start", async () => { answer = campaign({ startDateTime: "2024-01-01 00:00:00", finalUrlSuffix: "a=1" }); const { plan: p } = await campaignAsPlan(ctx, "7"); expect(p).toMatchObject({ startDate: null, urlSuffix: "a=1" }); });
  it("saves or clears the account codes", async () => { await saveTracking(ctx, "u", "a=1"); await saveTracking(ctx, "u", ""); expect(JSON.stringify(sent)).toBe('[[{"customerOperation":{"updateMask":"finalUrlSuffix","update":{"resourceName":"customers/1","finalUrlSuffix":"a=1"}}}],[{"customerOperation":{"updateMask":"finalUrlSuffix","update":{"resourceName":"customers/1"}}}]]'); });
});
describe("products", () => {
  const head = { campaign: { id: "7", name: "Loja", advertisingChannelType: "SHOPPING" } }, G = "customers/1/adGroups/3", node = (id: string, x: object, c: object = {}) => ({ adGroup: { resourceName: G }, adGroupCriterion: { resourceName: `customers/1/adGroupCriteria/3~${id}`, criterionId: id, listingGroup: x, ...c } }), root = "customers/1/adGroupCriteria/3~1";
  const tree = (nodes: object[], kind = "SHOPPING") => (q: string) => /FROM campaign WHERE/.test(q) ? [{ campaign: { ...head.campaign, advertisingChannelType: kind } }] : /LISTING_GROUP|listing_group_filter/.test(q) ? nodes : [];
  it("splits the single group, keeping its bid", async () => {
    answer = tree([node("1", { type: "UNIT" }, { cpcBidMicros: "2000000" })]); await setProducts(ctx, "u", "7", ["abc"], false); const o = sent[0].map(x => Object.values(x)[0]) as { remove?: string; create?: Record<string, unknown> }[];
    expect(o).toHaveLength(4); expect(o[0].remove).toBe(root); expect(o[1].create).toMatchObject({ listingGroup: { type: "SUBDIVISION" } }); expect(o[2].create).toMatchObject({ negative: true, listingGroup: { type: "UNIT", parentAdGroupCriterion: o[1].create!.resourceName, caseValue: { productItemId: { value: "abc" } } } }); expect(o[3].create).toMatchObject({ cpcBidMicros: "2000000", listingGroup: { caseValue: { productItemId: {} } } });
  });
  const split = [node("1", { type: "SUBDIVISION" }), node("2", { type: "UNIT", parentAdGroupCriterion: root, caseValue: { productItemId: { value: "abc" } } }, { negative: true }), node("4", { type: "UNIT", parentAdGroupCriterion: root, caseValue: { productItemId: {} } })];
  it("adds to a group already split and puts a product back", async () => { answer = tree(split); await setProducts(ctx, "u", "7", ["xyz"], false); expect(sent[0]).toHaveLength(1); expect(json()).toContain('"value":"xyz"'); await setProducts(ctx, "u", "7", ["ABC"], true); expect(JSON.stringify(sent[1])).toBe('[{"adGroupCriterionOperation":{"remove":"customers/1/adGroupCriteria/3~2"}}]'); await expect(setProducts(ctx, "u", "7", ["abc"], false)).rejects.toThrow("Nada para mudar"); });
  it("does not touch a split made by brand", async () => { answer = tree([split[0], node("5", { type: "UNIT", parentAdGroupCriterion: root, caseValue: { productBrand: { value: "Nike" } } })]); await expect(setProducts(ctx, "u", "7", ["abc"], false)).rejects.toThrow("marca ou categoria"); expect(sent).toHaveLength(0); });
  it("works in Performance Max", async () => { answer = tree([{ assetGroup: { resourceName: "customers/1/assetGroups/9" }, assetGroupListingGroupFilter: { resourceName: "customers/1/assetGroupListingGroupFilters/9~1", id: "1", type: "UNIT_INCLUDED" } }], "PERFORMANCE_MAX"); await setProducts(ctx, "u", "7", ["abc"], false); expect(json()).toContain('"type":"UNIT_EXCLUDED"'); expect(json()).toContain('"listingSource":"SHOPPING"'); expect(json()).not.toContain("negative"); });
  it("points out what spends without selling", async () => {
    expect(productAdvice(metrics({ clicks: 25 }), null)).toBe("cut"); expect(productAdvice(metrics({ clicks: 25, conversions: 1 }), 10)).toBe("keep"); expect(productAdvice(metrics({ clicks: 3, cost: 99 }), 10)).toBe("watch"); expect(productAdvice(metrics({ clicks: 6, cost: 20 }), 10)).toBe("cut");
    answer = q => /shopping_performance_view/.test(q) ? [{ ...head, segments: { productItemId: "abc", productTitle: "Tênis" }, metrics: { clicks: "30", costMicros: "5000000" } }] : split; expect((await readProducts(ctx, "2026-12-01", "2026-12-20"))[0]).toMatchObject({ title: "Tênis", excluded: true, advice: "watch" });
  });
});
describe("brands", () => {
  const data = (q: string) => /FROM shared_set/.test(q) ? [{ sharedSet: { id: "5", name: "Minhas" } }] : /FROM shared_criterion/.test(q) ? [{ sharedSet: { id: "5" }, sharedCriterion: { criterionId: "8", brand: { entityId: "/g/111", displayName: "Nike", primaryUrl: "https://www.nike.com/" } } }] : /WHERE campaign.id = 7/.test(q) ? [{ campaignCriterion: { resourceName: "customers/1/campaignCriteria/7~99", brandList: { sharedSet: "customers/1/sharedSets/5" } } }]
    : /FROM campaign_criterion/.test(q) ? [{ campaign: { id: "7", name: "PMax" }, campaignCriterion: { brandList: { sharedSet: "customers/1/sharedSets/5" } } }] : [{ campaign: { id: "7", name: "PMax", advertisingChannelType: "PERFORMANCE_MAX" } }, { campaign: { id: "8", name: "Busca", advertisingChannelType: "SEARCH" } }, { campaign: { id: "9", name: "IA", advertisingChannelType: "SEARCH", aiMaxSetting: { enableAiMax: true } } }];
  it("knows which campaigns accept the list", async () => { answer = data; const r = await listBrandLists(ctx); expect(r.lists[0]).toMatchObject({ brands: [{ id: "/g/111", site: "nike.com" }], campaigns: [{ id: "7" }] }); expect(r.campaigns.map(c => c.accepts)).toEqual([true, false, true]); });
  it("makes the list match the screen", async () => { answer = data; await saveBrandList(ctx, "u", { id: "5", name: "Minhas", brands: ["/g/222"], campaigns: ["9"] }); const t = json(); expect(t).toContain("sharedCriteria/5~8"); expect(t).toContain('"entityId":"/g/222"'); expect(t).toContain('"remove":"customers/1/campaignCriteria/7~99"'); expect(t).toContain('"campaign":"customers/1/campaigns/9","negative":true'); });
  it("explains when a common Search campaign does not accept it", async () => { answer = data; await expect(saveBrandList(ctx, "u", { name: "Nova", brands: ["/g/222"], campaigns: ["8"] })).rejects.toThrow("não aceita lista de marcas"); await expect(saveBrandList(ctx, "u", { name: "Nova", brands: ["Nike"], campaigns: [] })).rejects.toThrow("lista do Google"); });
  it("only asks Google with two letters or more", async () => { expect(await suggestBrands(ctx, "n")).toEqual([]); expect(calls).toHaveLength(0); onCall = () => ({ brands: [{ id: "/g/1", name: "Nike", urls: ["https://www.nike.com/"], state: "ENABLED" }, { id: "/g/2", name: "X", state: "REJECTED" }] }); expect(await suggestBrands(ctx, "nike")).toEqual([{ id: "/g/1", name: "Nike", site: "nike.com" }]); expect(calls[0].path).toBe("customers/1:suggestBrands"); });
});
describe("labels", () => {
  it("creates and puts on several campaigns at once", async () => { await applyLabel(ctx, "u", { campaigns: ["7", "8"], name: "Natal", color: "#DC2626" }); expect(sent[0]).toHaveLength(3); expect(json()).toContain('"backgroundColor":"#DC2626"'); });
  it("reuses the same name and never deletes the label", async () => {
    answer = q => /FROM label/.test(q) ? [{ label: { id: "3", name: "Natal" } }] : [{ campaign: { id: "7" }, label: { id: "3" } }]; await applyLabel(ctx, "u", { campaigns: ["7", "8"], name: "natal" }); expect(json()).toBe('[{"campaignLabelOperation":{"create":{"campaign":"customers/1/campaigns/8","label":"customers/1/labels/3"}}}]');
    await applyLabel(ctx, "u", { campaigns: ["7"], id: "3", on: false }); expect(JSON.stringify(sent[1])).toBe('[{"campaignLabelOperation":{"remove":"customers/1/campaignLabels/7~3"}}]');
  });
  it("shows them in the campaign list", async () => { answer = q => /campaign_label/.test(q) ? [{ campaign: { id: "7" }, label: { id: "3", name: "Natal", textLabel: { backgroundColor: "#DC2626" } } }] : /metrics/.test(q) ? [] : [{ campaign: { id: "7", name: "A", startDateTime: "2027-01-10 00:00:00" } }]; expect((await readManager(ctx, { level: "campaign", since: "2026-12-01", until: "2026-12-20" }))[0]).toMatchObject({ startDate: "2027-01-10", labels: [{ id: "3", name: "Natal", color: "#DC2626" }] }); });
});
describe("promotion notices", () => {
  const ok = { name: "Black Friday", since: "2027-11-20", until: "2027-11-29", change: 50 }, today = "2027-11-01";
  it("follows Google's limits", () => { expect(seasonProblem(ok, today)).toBeNull(); expect(seasonProblem({ ...ok, until: "2027-12-05" }, today)).toContain("14 dias"); expect(seasonProblem({ ...ok, change: 0 }, today)).toContain("quanto"); expect(seasonProblem({ ...ok, since: "2027-10-01", until: "2027-10-05" }, today)).toContain("já passou"); expect(seasonProblem({ ...ok, until: "2027-11-31" }, today)).toContain("Informe"); });
  it("needs a clear yes and says where it applies", async () => { await expect(saveSeason(ctx, "u", { ...ok, kinds: ["SEARCH"] }, today)).rejects.toThrow("Confirme"); await expect(saveSeason(ctx, "u", { ...ok, agree: true }, today)).rejects.toThrow("quais campanhas"); await saveSeason(ctx, "u", { ...ok, agree: true, kinds: ["SEARCH", "XX"] }, today); expect(json()).toContain('"conversionRateModifier":1.5,"scope":"CHANNEL","advertisingChannelTypes":["SEARCH"]'); await saveSeason(ctx, "u", { ...ok, agree: true, campaigns: ["7"] }, today); expect(JSON.stringify(sent[1])).toContain('"scope":"CAMPAIGN","campaigns":["customers/1/campaigns/7"]'); });
  it("cancels only what is still valid, after a yes", async () => { answer = () => [{ biddingSeasonalityAdjustment: { seasonalityAdjustmentId: "4", name: "X", status: "ENABLED", conversionRateModifier: 1.5 } }]; await expect(cancelSeason(ctx, "u", "4", false)).rejects.toThrow("Confirme"); await cancelSeason(ctx, "u", "4", true); expect(json()).toContain("biddingSeasonalityAdjustments/4"); });
  it("names the moment", () => { const s = { id: "1", where: "", cancelled: false, ...ok }; expect([today, "2027-11-25", "2027-12-10"].map(d => seasonState(s, d).label)).toEqual(["Agendado", "Valendo agora", "Terminou"]); });
});
it("reads the subjects of each Performance Max campaign", async () => { answer = q => /search_term_insight/.test(q) ? [{ campaignSearchTermInsight: { id: "1", categoryLabel: "" }, metrics: { impressions: "9" } }] : [{ campaign: { id: "7", name: "PMax" } }]; expect(await readTermGroups(ctx, "2026-12-01", "2026-12-20")).toEqual([{ id: "7~1", name: "Outras buscas", campaign: "PMax", impressions: 9, clicks: 0, conversions: 0 }]); });
