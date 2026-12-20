import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ context: vi.fn(), graph: vi.fn(), pixel: vi.fn() }));
vi.mock("../src/lib/meta/ads-leads-context", () => ({ loadAdsLeadsContext: mocks.context, adsLeadsGraph: mocks.graph, metaRecord: (v: unknown) => v && typeof v === "object" ? v : {}, selectedMetaAsset: () => "" }));
vi.mock("../src/lib/meta/pixel-conversions", () => ({ pixelConfiguration: mocks.pixel, websitePixelProblem: () => null }));
import { getMetaAdsAnalytics } from "../src/lib/meta/ads-analytics";

function database(failTable = "") {
  const queries: { table: string; filters: unknown[][] }[] = [];
  const from = (table: string) => {
    const entry = { table, filters: [] as unknown[][] }; queries.push(entry);
    const q: Record<string, unknown> = {};
    for (const method of ["select", "eq", "gte", "lt", "is", "not", "in", "order", "limit"]) q[method] = (...args: unknown[]) => { entry.filters.push([method, ...args]); return q; };
    const result = () => ({ error: table === failTable ? { message: "error" } : null, count: 3,
      data: table === "organization_integrations" ? { metadata: { ad_accounts: [{ id: "act_1", label: "Own" }, { id: "act_2", label: "Another authorized account" }] } } : [] });
    q.single = async () => result();
    q.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve);
    return q;
  };
  return { client: { from } as unknown as SupabaseClient, queries };
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.context.mockResolvedValue({ organizationId: "org-a", integrationId: "integration-a", adAccountId: "act_1", pageId: "page-a", scopes: ["ads_read", "ads_mcp_management"] });
  mocks.pixel.mockResolvedValue({ pixel_id: "pixel-a", pixel_name: "Own pixel", ad_account_id: "act_1", enabled: true, test_event_code: "TEST_PRIVATE" });
  mocks.graph.mockImplementation(async (_ctx, path, params) => path.endsWith("/insights") ? { data: params.level === "campaign" ? [{ campaign_id: "c1", campaign_name: "Own campaign", spend: "100", clicks: "20", impressions: "1000" }] : [] } : { id: path, name: "Own", currency: "BRL", timezone_name: "America/Sao_Paulo" });
});
describe("unified report sources", () => {
  it("scopes every DB read to the same tenant, keeps CRM separate and hides secrets", async () => {
    const db = database(); const r = await getMetaAdsAnalytics(db.client, "org-a");
    expect(r.status).toBe("ready"); expect(r.totals?.spend).toBe(100); expect(r.totals?.leads).toBe(0); expect(r.totals?.cpl).toBeNull(); expect(r.crm?.imported).toBe(3);
    expect(r.pixel?.counts?.test).toBe(3); expect(r.pixel?.testMode).toBe(true); expect(JSON.stringify(r)).not.toContain("TEST_PRIVATE");
    // The company row is read by its own id; the Agent School formation is a shared catalog, not tenant data.
    for (const q of db.queries.filter(q => q.table === "organizations")) expect(q.filters).toContainEqual(["eq", "id", "org-a"]);
    for (const q of db.queries.filter(q => !["organizations", "agent_school_formations"].includes(q.table))) expect(q.filters).toContainEqual(["eq", "organization_id", "org-a"]);
    for (const q of db.queries.filter(q => q.table === "meta_conversion_events")) expect(q.filters).toContainEqual(["eq", "pixel_id", "pixel-a"]);
    for (const q of db.queries.filter(q => q.table === "meta_lead_deliveries")) expect(q.filters).toContainEqual(["eq", "page_id", "page-a"]);
    expect(mocks.context).toHaveBeenCalledWith(db.client, "org-a");
  });
  it("keeps metrics available when a local source fails without inventing zero counts", async () => {
    const r = await getMetaAdsAnalytics(database("meta_lead_deliveries").client, "org-a");
    expect(r.status).toBe("ready"); expect(r.crm).toBeNull(); expect(r.errors[0]).toContain("CRM");
  });
  it("keeps Graph failures distinct from valid empty responses", async () => {
    mocks.graph.mockImplementation(async (_ctx, path) => { if (path.endsWith("/insights")) throw new Error("Denied"); return { id: "act_1", timezone_name: "UTC" }; });
    const r = await getMetaAdsAnalytics(database().client, "org-a");
    expect(r.status).toBe("error"); expect(r.totals).toBeNull(); expect(r.errors.filter(e => !e.startsWith("Lista de campanhas"))).toHaveLength(2);
    mocks.graph.mockImplementation(async (_ctx, path) => path.endsWith("/insights") ? { data: [] } : { id: "act_1", timezone_name: "UTC" });
    const empty = await getMetaAdsAnalytics(database().client, "org-a"); expect(empty.status).toBe("empty"); expect(empty.totals?.spend).toBe(0);
  });
  it("does not join the connected Pixel to a different selected ad account", async () => {
    const db = database(); const r = await getMetaAdsAnalytics(db.client, "org-a", { accountId: "act_2" });
    expect(r.selectedAccountId).toBe("act_2"); expect(r.connectedAccountId).toBe("act_1");
    expect(r.pixel).toMatchObject({ matches: false, enabled: false, counts: null });
    expect(db.queries.some(q => q.table === "meta_conversion_events")).toBe(false);
  });
  it("rejects account injection before Graph or Pixel calls", async () => {
    await expect(getMetaAdsAnalytics(database().client, "org-a", { accountId: "act_999" })).rejects.toThrow("autorizada");
    expect(mocks.graph).not.toHaveBeenCalled(); expect(mocks.pixel).not.toHaveBeenCalled();
  });
  it("limits reviewers to the selected test account despite broader USER OAuth inventory", async () => {
    const db = database();
    const r = await getMetaAdsAnalytics(db.client, "org-a", { selectedAccountOnly: true });
    expect(r.accounts).toEqual([{ id: "act_1", label: "Own" }]);
    mocks.graph.mockClear();
    await expect(getMetaAdsAnalytics(db.client, "org-a", { selectedAccountOnly: true, accountId: "act_2" })).rejects.toThrow("autorizada");
    expect(mocks.graph).not.toHaveBeenCalled();
  });
});

it("distinguishes an unavailable payment signal from a funding reference without disclosing it",async()=>{
  const read=()=>getMetaAdsAnalytics(database().client, "org-a");
  expect((await read()).adsPayment?.state).toBe("unknown");
  mocks.graph.mockImplementation(async(_ctx,path,params)=>path.endsWith("/insights")?{data:[]}:
    {id:path,account_status:1,is_prepay_account:false,funding_source:"4567111888",secret:params.fields});
  const report=await read();
  expect(report.adsPayment?.state).toBe("on_file");
  expect(JSON.stringify(report)).not.toContain("4567111888");
});

it.each([
  [{id:"act_1",account_status:1,is_prepay_account:true}, "prepaid"],
  [{id:"act_1",account_status:2,funding_source:"123"}, "restricted"],
  [{id:"act_2",account_status:1,funding_source:"123"}, "unknown"],
  [{id:"act_1",account_status:1,funding_source:"0"}, "unknown"],
])("treats the payment signal independently of the report for %o",async (payment,state)=>{
  mocks.graph.mockImplementation(async (_ctx,path,params) => path.endsWith("/insights") ? {data:[]} :
    params.fields.includes("funding_source") ? payment : {id:path,account_status:1});
  const report=await getMetaAdsAnalytics(database().client,"org-a");
  expect(report.status).toBe("empty");
  expect(report.adsPayment?.state).toBe(state);
});
