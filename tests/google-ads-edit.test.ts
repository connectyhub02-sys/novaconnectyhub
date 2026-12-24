import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/google-ads/media", () => ({ preparePlanMedia: vi.fn(async (_c: unknown, _o: unknown, p: { images: string[]; logos: string[] }) => ({ landscape: p.images.map(() => "L"), square: p.images.map(() => "S"), portrait: [], logos: p.logos.map(() => "G") })) }));
import { editCampaign, groupHours } from "@/lib/google-ads/actions";
import { readHashedContacts } from "@/lib/google-ads/audiences";
import type { GoogleAdsContext, MutateOperation, Row } from "@/lib/google-ads/client";
import { addExtras, creativeProblem, saveCreative, toggleExtra } from "@/lib/google-ads/creatives";
import { googleEmail } from "@/lib/google-ads/customer-file";
import { parsePlace, saveBlockList } from "@/lib/google-ads/exclusions";
import { compareArms, startTest, variantAds } from "@/lib/google-ads/experiments";
import { placementBlock } from "@/lib/google-ads/insights";
import { interestFits, interests } from "@/lib/google-ads/interests";
import { emptyMetrics, lossAdvice, shareText } from "@/lib/google-ads/model";
import { buildOperations, extraProblems, normalizePlan, planProblems } from "@/lib/google-ads/plan";

const sent: MutateOperation[][] = [], calls: { path: string; body: Record<string, unknown> }[] = [];
let answer: (q: string) => Row[] = () => [], onCall: (path: string) => Record<string, unknown> = () => ({});
const chain: Record<string, unknown> = {}; for (const k of ["select", "eq", "insert", "update", "upsert", "maybeSingle", "limit"]) chain[k] = () => Object.assign(Promise.resolve({ data: null, error: null }), chain);
const ctx = { client: { from: () => chain }, organizationId: "org", customerId: "1", scopes: [], path: (p: string) => `customers/1/${p}`, search: async (q: string) => answer(q), mutate: async (ops: MutateOperation[]) => { sent.push(ops); return []; }, call: async (path: string, body: Record<string, unknown>) => { calls.push({ path, body }); return onCall(path); } } as unknown as GoogleAdsContext;
beforeEach(() => { sent.length = 0; calls.length = 0; answer = () => []; onCall = () => ({}); });
const campaign = (kind: string, extra: object = {}): Row => ({ campaign: { id: "7", name: "Clínica", status: "ENABLED", advertisingChannelType: kind, resourceName: "customers/1/campaigns/7", biddingStrategyType: "TARGET_SPEND", ...extra }, campaignBudget: { id: "9", amountMicros: "30000000", explicitlyShared: false } }) as unknown as Row;
const criteria = (list: object[]) => (q: string) => /FROM campaign_criterion/.test(q) ? list.map(c => ({ campaignCriterion: c }) as unknown as Row) : [campaign("SEARCH")];

describe("prices, promotions and ready audiences in a new campaign", () => {
  const url = "https://clinica.com.br/", price = (header: string) => ({ header, description: "Consulta", value: 100, unit: "", url });
  const plan = normalizePlan({ kind: "SEARCH", name: "Teste", url, country: true, daily: 30, bidding: "CLICKS", prices: [price("Limpeza"), price("Clareamento"), price("Implante")], pricesFrom: true, promotion: { target: "Clareamento", kind: "percent", amount: 10, code: "SORRIA", url }, interests: ["80546", "999"], groups: [{ name: "A", keywords: [{ text: "dentista", match: "PHRASE" }], headlines: ["Dentista", "Clínica", "Agende"], descriptions: ["Marque a consulta.", "Atendimento hoje."] }] });
  it("sends them in the shape Google accepted", () => {
    expect(planProblems(plan)).toEqual([]); const text = JSON.stringify(buildOperations({ customerId: "1", plan, status: "ENABLED", stamp: "abcd1234", media: { landscape: [], square: [], portrait: [], logos: [] }, places: [] } as never));
    expect(text).toContain('"languageCode":"pt-BR"'); expect(text).toContain('"percentOff":"100000"'); expect(text).toContain('"priceQualifier":"FROM"'); expect(text).toContain("userInterests/80546"); expect(text).not.toContain("userInterests/999"); expect(text).toContain('"targetRestrictions":[{"targetingDimension":"AUDIENCE","bidOnly":true}]');
  });
  it("explains what is missing", () => {
    expect(extraProblems({ prices: plan.prices.slice(0, 2), promotion: null })[0]).toContain("3 preços"); expect(extraProblems({ prices: [], promotion: { ...plan.promotion!, minimum: 100 } })[0]).toContain("cupom"); expect(extraProblems({ prices: [], promotion: { ...plan.promotion!, amount: 0 } })[0]).toContain("1%");
  });
  it("only offers audiences that work in the campaign type", () => { expect(interests.length).toBeGreaterThan(200); expect(new Set(interests.map(i => i.id)).size).toBe(interests.length); expect(interestFits("80546", "SEARCH")).toBe(true); expect(interestFits("90119", "SEARCH")).toBe(false); expect(interestFits("80546", "SHOPPING")).toBe(false); });
});
describe("changing a campaign that is running", () => {
  it("groups days with the same hours", () => { expect(groupHours([{ day: 1, start: 8, end: 18 }, { day: 0, start: 8, end: 18 }, { day: 5, start: 8, end: 12 }])).toEqual([{ days: [0, 1], start: 8, end: 18 }, { days: [5], start: 8, end: 12 }]); });
  it("replaces the hours in one request and refuses overlaps", async () => {
    answer = criteria([{ criterionId: "44", type: "AD_SCHEDULE", adSchedule: { dayOfWeek: "MONDAY", startHour: 8, endHour: 18 } }]);
    await editCampaign(ctx, "u", "7", { schedule: [{ days: [0, 1], start: 9, end: 12 }] }); const ops = sent[0].map(o => Object.values(o)[0] as Record<string, unknown>);
    expect(ops[0].remove).toBe("customers/1/campaignCriteria/7~44"); expect(ops.filter(o => o.create)).toHaveLength(2);
    await expect(editCampaign(ctx, "u", "7", { schedule: [{ days: [0], start: 8, end: 12 }, { days: [0], start: 10, end: 14 }] })).rejects.toThrow("cruzam");
  });
  it("updates the device that already has a row and creates the others", async () => {
    answer = criteria([{ criterionId: "30001", type: "DEVICE", device: { type: "MOBILE" }, bidModifier: 1.2 }]);
    await editCampaign(ctx, "u", "7", { devices: { MOBILE: 0, DESKTOP: -100, TABLET: 0 } }); expect(sent[0]).toHaveLength(2); expect(JSON.stringify(sent[0][0])).toContain('"bidModifier":1'); expect(JSON.stringify(sent[0][1])).toContain('"device":{"type":"DESKTOP"},"bidModifier":0');
    await expect(editCampaign(ctx, "u", "7", { devices: { MOBILE: -100, DESKTOP: -100, TABLET: -100 } })).rejects.toThrow("pelo menos um");
  });
  it("only switches devices on or off in Performance Max", async () => { answer = q => /FROM campaign_criterion/.test(q) ? [] : [campaign("PERFORMANCE_MAX")]; await expect(editCampaign(ctx, "u", "7", { devices: { MOBILE: 20, DESKTOP: 0, TABLET: 0 } })).rejects.toThrow("ligar ou desligar"); });
  it("swaps the audiences and keeps other targeting rules", async () => {
    answer = q => /FROM campaign_criterion/.test(q) ? [{ campaignCriterion: { criterionId: "5", type: "USER_LIST", userList: { userList: "customers/1/userLists/11" } } } as unknown as Row] : [campaign("SEARCH", { targetingSetting: { targetRestrictions: [{ targetingDimension: "TOPIC", bidOnly: true }] } })];
    await editCampaign(ctx, "u", "7", { audiences: { lists: [], interests: ["80546"], only: true } }); const text = JSON.stringify(sent[0]);
    expect(text).toContain("campaignCriteria/7~5"); expect(text).toContain('"campaign":"customers/1/campaigns/7","userInterest":{"userInterestCategory":"customers/1/userInterests/80546"}'); expect(text).toContain('{"targetingDimension":"TOPIC","bidOnly":true},{"targetingDimension":"AUDIENCE","bidOnly":false}');
  });
  it("includes extras with the same checks of a new campaign and only turns them off", async () => {
    answer = () => [campaign("SEARCH")]; await expect(addExtras(ctx, "u", "7", {})).rejects.toThrow("pelo menos um recurso"); await expect(addExtras(ctx, "u", "7", { phone: "123" })).rejects.toThrow();
    await addExtras(ctx, "u", "7", { callouts: ["Aberto sábado"], phone: "47999990000" }); expect(sent[0].map(o => Object.keys(o)[0])).toEqual(["assetOperation", "assetOperation", "campaignAssetOperation", "campaignAssetOperation"]);
    await toggleExtra(ctx, "u", "customers/1/campaignAssets/7~8~SITELINK", false); expect(JSON.stringify(sent[1])).toContain('"status":"PAUSED"'); await expect(toggleExtra(ctx, "u", "customers/2/campaignAssets/7~8~SITELINK", false)).rejects.toThrow();
  });
});
describe("editing visual ads in place", () => {
  const link = (field: string, id: string, asset: object) => ({ campaign: { id: "7" }, assetGroup: { id: "3", name: "Grupo", status: "ENABLED", finalUrls: ["https://a.com/"] }, assetGroupAsset: { resourceName: `customers/1/assetGroupAssets/3~${id}~${field}`, fieldType: field }, asset: { id, ...asset } }) as unknown as Row, text = (field: string, id: string, t: string) => link(field, id, { textAsset: { text: t } }), img = (field: string, id: string) => link(field, id, { imageAsset: { fullSize: { url: "https://img" } } });
  const group = [text("HEADLINE", "1", "Um"), text("HEADLINE", "2", "Dois"), text("HEADLINE", "3", "Três"), text("LONG_HEADLINE", "4", "Longo"), text("DESCRIPTION", "5", "Primeira"), text("DESCRIPTION", "6", "Segunda"), text("BUSINESS_NAME", "7", "Clínica"), img("MARKETING_IMAGE", "8"), img("SQUARE_MARKETING_IMAGE", "9"), img("LOGO", "10")];
  const same = { url: "https://a.com/", headlines: ["Um", "Dois", "Três"], longHeadlines: ["Longo"], descriptions: ["Primeira", "Segunda"], businessName: "Clínica", keepImages: ["8", "9"], keepLogos: ["10"], addImages: [], addLogos: [], videos: [] };
  it("changes only what is different in Performance Max", async () => {
    answer = q => /FROM asset_group_asset/.test(q) ? group : [];
    await saveCreative(ctx, "u", "7", "group~3", { ...same, headlines: ["Um", "Dois", "Quatro"] }); const ops = sent[0]; expect(ops.map(o => Object.keys(o)[0])).toEqual(["assetOperation", "assetGroupAssetOperation", "assetGroupAssetOperation"]);
    expect(JSON.stringify(ops[1])).toContain("assetGroupAssets/3~3~HEADLINE"); expect(JSON.stringify(ops[2])).toContain('"fieldType":"HEADLINE"');
    await expect(saveCreative(ctx, "u", "7", "group~3", same)).rejects.toThrow("Nada para mudar");
  });
  it("never leaves the ad without what Google requires", async () => {
    answer = q => /FROM asset_group_asset/.test(q) ? group : []; await expect(saveCreative(ctx, "u", "7", "group~3", { ...same, keepImages: ["8"] })).rejects.toThrow("deitada e uma quadrada"); await expect(saveCreative(ctx, "u", "7", "group~3", { ...same, keepLogos: [] })).rejects.toThrow("logotipo"); await expect(saveCreative(ctx, "u", "7", "group~99", same)).rejects.toThrow("não está mais"); expect(sent).toHaveLength(0);
    expect(creativeProblem({ kind: "PERFORMANCE_MAX", type: "group", businessName: null }, { ...same, headlines: ["Um"] })).toContain("3 títulos");
  });
  it("sends the full lists of a display ad", async () => {
    const ad = { id: "77", type: "RESPONSIVE_DISPLAY_AD", finalUrls: ["https://a.com/"], responsiveDisplayAd: { headlines: [{ text: "Um" }], longHeadline: { text: "Longo" }, descriptions: [{ text: "Primeira" }], businessName: "Clínica", marketingImages: [{ asset: "customers/1/assets/8" }], squareMarketingImages: [{ asset: "customers/1/assets/9" }] } };
    answer = q => /FROM ad_group_ad/.test(q) ? [{ campaign: { id: "7", advertisingChannelType: "DISPLAY" }, adGroup: { id: "4" }, adGroupAd: { status: "ENABLED", ad } } as unknown as Row] : [];
    await saveCreative(ctx, "u", "7", "ad~4~77", { ...same, headlines: ["Novo"], keepLogos: [] }); const op = (sent[0].at(-1) as { adOperation: { updateMask: string; update: { responsiveDisplayAd: Record<string, unknown> } } }).adOperation;
    expect(op.updateMask).toContain("responsiveDisplayAd.headlines"); expect(op.update.responsiveDisplayAd.headlines).toEqual([{ text: "Novo" }]); expect(op.update.responsiveDisplayAd.marketingImages).toEqual([{ asset: "customers/1/assets/8" }]);
  });
});
describe("blocks", () => {
  it("understands what people paste", () => { expect(parsePlace("https://www.jogos.com/x/")).toEqual({ kind: "site", value: "jogos.com/x" }); expect(parsePlace("https://play.google.com/store/apps/details?id=com.jogo.x&hl=pt")).toEqual({ kind: "app", value: "2-com.jogo.x" }); expect(parsePlace("https://apps.apple.com/br/app/x/id123")).toEqual({ kind: "app", value: "1-123" }); expect(() => parsePlace("https://youtube.com/@canal")).toThrow("canal"); expect(() => parsePlace("qualquer coisa")).toThrow(); });
  it("only offers to block what can be blocked", () => { expect(placementBlock("MOBILE_APPLICATION", "mobileapp::2-com.x")).toEqual({ kind: "app", value: "2-com.x" }); expect(placementBlock("GOOGLE_PRODUCTS", "x")).toBeNull(); });
  it("makes the list match the screen", async () => {
    answer = q => /FROM shared_set/.test(q) ? [{ sharedSet: { id: "2", name: "Lista" } } as unknown as Row] : /FROM shared_criterion/.test(q) ? [{ sharedSet: { id: "2" }, sharedCriterion: { criterionId: "20", keyword: { text: "grátis" } } }, { sharedSet: { id: "2" }, sharedCriterion: { criterionId: "21", keyword: { text: "vaga" } } }] as unknown as Row[] : [{ sharedSet: { id: "2" }, campaign: { id: "7", name: "A" } } as unknown as Row];
    await saveBlockList(ctx, "u", { id: "2", name: "Lista", words: ["Grátis", "curso"], campaigns: ["8"] }); const text = JSON.stringify(sent[0]); expect(sent[0]).toHaveLength(4); expect(text).toContain("sharedCriteria/2~21"); expect(text).toContain("campaignSharedSets/7~2"); expect(text).toContain('"text":"curso"'); expect(text).not.toContain("2~20");
  });
});
describe("customer list", () => {
  it("matches Google's e-mail rule and refuses anything not encrypted", () => { expect(googleEmail("ana.lima+x@gmail.com")).toBe("analima@gmail.com"); expect(googleEmail("ana.lima@empresa.com")).toBe("ana.lima@empresa.com"); expect(readHashedContacts([["a".repeat(64), ""]])).toEqual([[{ phoneNumber: "a".repeat(64) }]]); expect(() => readHashedContacts([["5547999990000", ""]])).toThrow("criptografada"); });
});
describe("A/B tests", () => {
  const m = (p: object) => ({ ...emptyMetrics(), ...p });
  it("names a winner only with enough evidence", () => { expect(compareArms(m({ impressions: 100, clicks: 9 }), m({ impressions: 100, clicks: 1 })).winner).toBeNull(); expect(compareArms(m({ impressions: 20000, clicks: 400 }), m({ impressions: 20000, clicks: 600 })).winner).toBe("b"); expect(compareArms(m({ impressions: 20000, clicks: 400 }), m({ impressions: 20000, clicks: 405 })).winner).toBeNull(); expect(compareArms(m({ clicks: 1000, conversions: 60, cost: 600 }), m({ clicks: 1000, conversions: 20, cost: 600 })).winner).toBe("a"); });
  const adRow = (group: string) => ({ campaign: { id: "7" }, adGroup: { resourceName: "customers/1/adGroups/1", name: group }, adGroupAd: { resourceName: "customers/1/adGroupAds/1~2", ad: { finalUrls: ["https://a.com/"], responsiveSearchAd: { headlines: [{ text: "Um" }], descriptions: [{ text: "D" }] } } } }) as unknown as Row;
  it("creates new ads in the version B and pauses the copies", () => { const ops = variantAds([adRow("A"), adRow("B")], { kind: "page", url: "https://b.com/" }); expect(ops).toHaveLength(4); expect(JSON.stringify(ops[0])).toContain("https://b.com/"); expect(variantAds([adRow("A"), adRow("B")], { kind: "texts", group: "A", headlines: ["X"], descriptions: ["Y"] })).toHaveLength(2); });
  const flow = (q: string) => /in_design_campaigns/.test(q) ? [{ experimentArm: { inDesignCampaigns: ["customers/1/campaigns/70"] } } as unknown as Row] : /FROM ad_group_ad/.test(q) ? [adRow("A")] : [campaign("SEARCH")];
  it("needs the confirmation before anything reaches Google", async () => { answer = flow; await expect(startTest(ctx, "u", { campaignId: "7", change: "page", url: "https://b.com/" })).rejects.toThrow("Confirme"); await expect(startTest(ctx, "u", { campaignId: "7", change: "page", url: "https://a.com/", agree: true })).rejects.toThrow("igual"); expect(calls).toHaveLength(0); });
  it("prepares, changes only the draft and schedules", async () => {
    answer = flow; onCall = p => /experiments:mutate/.test(p) ? { results: [{ resourceName: "customers/1/experiments/5" }] } : {};
    await startTest(ctx, "u", { campaignId: "7", change: "bidding", bidding: "CONVERSIONS", agree: true }); expect(calls.map(c => c.path)).toEqual(["customers/1/experiments:mutate", "customers/1/experimentArms:mutate", "customers/1/experiments/5:scheduleExperiment"]); expect(JSON.stringify(sent)).toContain("campaigns/70"); expect(JSON.stringify(sent)).not.toContain('campaigns/7"');
  });
  it("takes the unfinished test away when Google refuses", async () => { answer = q => /in_design_campaigns/.test(q) ? [] : flow(q); onCall = p => /experiments:mutate/.test(p) ? { results: [{ resourceName: "customers/1/experiments/5" }] } : {}; await expect(startTest(ctx, "u", { campaignId: "7", change: "bidding", bidding: "CONVERSIONS", agree: true })).rejects.toThrow("versão B"); expect(calls.at(-1)?.body).toEqual({ operations: [{ remove: "customers/1/experiments/5" }] }); });
});
describe("lost showings", () => {
  it("reads Google's limits as less than and more than", () => { expect(shareText(9.99)).toBe("menos de 10%"); expect(shareText(90.01)).toBe("mais de 90%"); expect(shareText(45.4)).toBe("45%"); expect(shareText(null)).toBe("—"); });
  it("points to the main reason", () => { expect(lossAdvice({ budget: 40, rank: 10 })?.text).toContain("verba"); expect(lossAdvice({ budget: 5, rank: 40 })?.text).toContain("Posição"); expect(lossAdvice({ budget: null, rank: null })).toBeNull(); });
});
