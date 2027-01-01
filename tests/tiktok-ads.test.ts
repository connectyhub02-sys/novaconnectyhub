import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/meta/expanded-ads", () => ({ libraryMedia: vi.fn(async () => ({ url: "https://files.example.com/v.mp4", contentType: "video/mp4" })), scannedPhone: vi.fn(async () => "5547900000000") }));
import { emptyMetrics } from "@/lib/google-ads/model";
import { ruleTargets } from "@/lib/google-ads/automation-model";
import { changeBudget, setStatus } from "@/lib/tiktok-ads/actions";
import { findAlerts, readAlertSettings, ruleExamples } from "@/lib/tiktok-ads/automation-model";
import { readIdentities, readPosts } from "@/lib/tiktok-ads/assets";
import { callTikTok, TikTokAdsError, tiktokContext } from "@/lib/tiktok-ads/client";
import { answerComment } from "@/lib/tiktok-ads/comments";
import { parseCsv, parseLeads } from "@/lib/tiktok-ads/lead-file";
import { readManager } from "@/lib/tiktok-ads/manager";
import { dayWindows, emptyVideo, stateOf, type ManagerRow } from "@/lib/tiktok-ads/model";
import { operationNavigation } from "@/lib/ui/panel-navigation";
import { adBody, groupBody, normalizePlan, planProblems } from "@/lib/tiktok-ads/plan";
import { publishCampaign } from "@/lib/tiktok-ads/publish";

type Json = Record<string, unknown>;
const org = randomUUID(), user = randomUUID(), advertiser = "7000000000000000001";
/** The few database calls used here, over one table kept in memory. */
function fakeDb() {
  const tables: Record<string, Json[]> = {};
  const client = { from(name: string) {
    const list = tables[name] ??= []; let op = "select", values: Json = {}; const tests: ((r: Json) => boolean)[] = [];
    const run = () => { if (op === "insert") { list.push({ status: "draft", progress: {}, ...values }); return [list.at(-1)!]; } const hit = list.filter(r => tests.every(t => t(r))); if (op === "update") hit.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(values)))); return hit; };
    const q: Json = { select: () => q, insert: (v: Json) => { op = "insert"; values = v; return q; }, update: (v: Json) => { op = "update"; values = v; return q; }, upsert: (v: Json) => { op = "insert"; values = v; return q; }, eq: (k: string, v: unknown) => { tests.push(r => r[k] === v); return q; }, in: (k: string, v: unknown[]) => { tests.push(r => v.includes(r[k])); return q; }, or: () => { tests.push(r => ["draft", "failed", "uncertain"].includes(String(r.status))); return q; }, maybeSingle: async () => ({ data: run()[0] ?? null, error: null }), then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok) };
    return q;
  } };
  return { client: client as never, tables };
}
type Call = { method: string; path: string; body: Json };
/** A TikTok that answers what each test needs and remembers what it was asked. */
function fakeTikTok(answers: Record<string, (c: Call) => unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: URL | string, init: RequestInit = {}) => {
    const url = new URL(String(input)), path = url.pathname.replace("/open_api/v1.3/", "").replace(/\/$/, ""), body = init.method === "POST" ? JSON.parse(String(init.body)) as Json : Object.fromEntries([...url.searchParams].map(([k, v]) => { try { return [k, /^\d+$/.test(v) ? v : JSON.parse(v)]; } catch { return [k, v]; } }));
    const call = { method: init.method ?? "GET", path, body }; calls.push(call); const a = answers[path]?.(call); if (a instanceof Error) throw a;
    return Response.json(a && typeof a === "object" && "code" in a ? a : { code: 0, message: "OK", data: a ?? {} });
  }));
  return calls;
}
const ctxOf = (client: never) => tiktokContext(client, org, advertiser, "Conta", "token");
afterEach(() => vi.unstubAllGlobals());

const basePlan = { kind: "whatsapp", name: "Pizza de sexta", daily: 60, days: 15, whatsappId: randomUUID(), identityId: "abc-123", media: [{ kind: "library", id: randomUUID(), name: "forno" }], texts: ["Sua pizza quentinha 🍕 hoje"] };
const good = { "advertiser/info": () => ({ list: [{ name: "Conta", status: "STATUS_ENABLE", currency: "BRL", balance: 10 }] }), "identity/get": () => ({ identity_list: [{ identity_id: "abc-123", identity_type: "BC_AUTH_TT", identity_authorized_bc_id: "99", display_name: "Loja", can_push_video: true, can_pull_video: true, available_status: "AVAILABLE" }] }), "file/video/ad/upload": () => [{ video_id: "v1" }], "file/video/suggestcover": () => ({ list: [{ id: "img1" }] }), "creative/cta/recommend": () => ({ recommend_assets: [{ asset_ids: ["1", "2"], asset_content: "Learn more" }] }), "creative/portfolio/create": () => ({ creative_portfolio_id: "cta1" }), "search/region": () => ({ region_list: [{ region_id: "3469034", region_name: "Brazil", region_level: "COUNTRY", country_code: "BR" }] }), "smart_plus/campaign/create": () => ({ campaign_id: "111" }), "smart_plus/adgroup/create": () => ({ adgroup_id: "222" }), "smart_plus/ad/create": () => ({ smart_plus_ad_id: "333" }) };

describe("plan", () => {
  it("cleans what TikTok refuses and explains what is missing", () => {
    const p = normalizePlan(basePlan); expect(p.texts).toEqual(["Sua pizza quentinha hoje"]); expect(planProblems(p)).toEqual([]);
    expect(planProblems(normalizePlan({ kind: "site", siteGoal: "convert", daily: 20 })).length).toBeGreaterThan(4);
    expect(normalizePlan({ kind: "site", url: "http://x.com" }).url).toBe("");
  });
  it("builds each destination with the goal TikTok expects and never turns the audience into minors", () => {
    const start = new Date("2027-01-02T12:00:00Z"), x = { campaignId: "1", start, country: "3469034", phone: "5547900000000" };
    expect(groupBody(normalizePlan(basePlan), x)).toMatchObject({ messaging_app_type: "WHATSAPP", optimization_goal: "CLICK", billing_event: "CPC", phone_info: { phone_number: "47900000000", phone_region_calling_code: "+55" }, targeting_spec: { location_ids: ["3469034"], spc_audience_age: "OVER_EIGHTEEN" }, schedule_start_time: "2027-01-02 12:00:00", schedule_end_time: "2027-01-17 12:00:00", targeting_optimization_mode: "AUTOMATIC" });
    expect(groupBody(normalizePlan({ ...basePlan, kind: "site", siteGoal: "convert", pixelId: "55", pixelEvent: "SHOPPING", gender: "GENDER_FEMALE", days: 0 }), x)).toMatchObject({ promotion_type: "WEBSITE", optimization_goal: "CONVERT", pixel_id: "55", targeting_optimization_mode: "MANUAL", schedule_type: "SCHEDULE_FROM_NOW", targeting_spec: { gender: "GENDER_FEMALE" } });
    const ad = adBody(normalizePlan({ ...basePlan, kind: "form", formId: "77" }), { groupId: "2", identity: { id: "i", type: "TT_USER", bcId: null }, cta: "c", media: [{ kind: "post", id: "9", photo: false }] }); expect(ad).toMatchObject({ page_list: [{ page_id: "77" }] }); expect(ad).not.toHaveProperty("ad_text_list");
  });
});
describe("publishing", () => {
  it("creates everything paused first, turns on last and never publishes the same campaign twice", async () => {
    const calls = fakeTikTok(good), { client, tables } = fakeDb(), ctx = ctxOf(client), id = randomUUID();
    await expect(publishCampaign(ctx, user, id, basePlan, 50)).rejects.toThrow("Confirme a verba"); expect(calls).toHaveLength(0);
    expect(await publishCampaign(ctx, user, id, basePlan, 60, async () => undefined)).toMatchObject({ campaignId: "111", already: false });
    const writes = calls.filter(c => c.path.startsWith("smart_plus/")); expect(writes.map(c => c.path)).toEqual(["smart_plus/campaign/create", "smart_plus/adgroup/create", "smart_plus/ad/create", "smart_plus/campaign/status/update"]);
    expect(writes[0].body).toMatchObject({ operation_status: "DISABLE", budget: 60, advertiser_id: advertiser }); expect(String(writes[0].body.request_id)).toMatch(/^\d{1,19}$/); expect(writes[3].body).toMatchObject({ operation_status: "ENABLE", campaign_ids: ["111"] });
    expect(writes[2].body).toMatchObject({ creative_list: [{ creative_info: { video_info: { video_id: "v1" }, image_info: [{ web_uri: "img1" }], identity_authorized_bc_id: "99", dark_post_status: "ON" } }], ad_configuration: { call_to_action_id: "cta1" } });
    const before = calls.length; expect(await publishCampaign(ctx, user, id, basePlan, 60)).toMatchObject({ already: true }); expect(calls.length).toBe(before); expect(tables.tiktok_ads_campaigns[0].status).toBe("published");
  });
  it("continues after a lost answer with the very same request", async () => {
    let drop = true; const calls = fakeTikTok({ ...good, "smart_plus/adgroup/create": () => { if (drop) { drop = false; return new Error("network"); } return { adgroup_id: "222" }; } }), { client, tables } = fakeDb(), ctx = ctxOf(client), id = randomUUID(), now = async () => undefined;
    await expect(publishCampaign(ctx, user, id, basePlan, 60, now)).rejects.toThrow("não respondeu"); expect(tables.tiktok_ads_campaigns[0].status).toBe("uncertain");
    await expect(publishCampaign(ctx, user, id, { ...basePlan, daily: 90 }, 90, now)).rejects.toThrow("sem mudar a campanha");
    await publishCampaign(ctx, user, id, basePlan, 60, now);
    const groups = calls.filter(c => c.path === "smart_plus/adgroup/create"); expect(groups).toHaveLength(2); expect(groups[0].body).toEqual(groups[1].body); expect(calls.filter(c => c.path === "smart_plus/campaign/create")).toHaveLength(1); expect(calls.filter(c => c.path === "file/video/ad/upload")).toHaveLength(1);
  });
  it("starts over, without leftovers, when the plan is corrected after a refusal", async () => {
    let refuse = true; const calls = fakeTikTok({ ...good, "smart_plus/ad/create": () => refuse ? { code: 40002, message: "ad text invalid" } : { smart_plus_ad_id: "333" } }), { client, tables } = fakeDb(), ctx = ctxOf(client), id = randomUUID(), now = async () => undefined;
    await expect(publishCampaign(ctx, user, id, basePlan, 60, now)).rejects.toThrow("O TikTok recusou"); expect(tables.tiktok_ads_campaigns[0].status).toBe("failed"); expect(calls.some(c => c.body.operation_status === "ENABLE" && c.path.startsWith("smart_plus/campaign"))).toBe(false);
    refuse = false; await publishCampaign(ctx, user, id, { ...basePlan, texts: ["Outro texto"] }, 60, now);
    const campaign = calls.filter(c => c.path === "smart_plus/campaign/create"); expect(campaign).toHaveLength(2); expect(campaign[0].body.request_id).not.toBe(campaign[1].body.request_id); expect(calls.some(c => c.path === "smart_plus/campaign/status/update" && c.body.operation_status === "DELETE")).toBe(true);
  });
  it("refuses a blocked account before creating anything", async () => {
    const calls = fakeTikTok({ ...good, "advertiser/info": () => ({ list: [{ status: "STATUS_LIMIT", currency: "BRL" }] }) }), { client } = fakeDb();
    await expect(publishCampaign(ctxOf(client), user, randomUUID(), basePlan, 60)).rejects.toThrow("punida"); expect(calls.some(c => c.method === "POST")).toBe(false);
  });
});
describe("management", () => {
  const campaign = (x: Json = {}) => ({ campaign_id: "11", campaign_name: "Sexta", objective_type: "LEAD_GENERATION", operation_status: "DISABLE", secondary_status: "CAMPAIGN_STATUS_DISABLE", campaign_automation_type: "UPGRADED_SMART_PLUS", budget: 60, budget_mode: "BUDGET_MODE_DYNAMIC_DAILY_BUDGET", ...x });
  it("only turns on with the amount TikTok has now, at the right address", async () => {
    const calls = fakeTikTok({ "campaign/get": () => ({ list: [campaign()] }) }), { client } = fakeDb(), ctx = ctxOf(client);
    await expect(setStatus(ctx, user, "campaign", ["11"], "ENABLED", { "11": 50 })).rejects.toThrow("Confirme a verba"); expect(calls.some(c => c.method === "POST")).toBe(false);
    await setStatus(ctx, user, "campaign", ["11"], "ENABLED", { "11": 60 }); expect(calls.at(-1)).toMatchObject({ path: "smart_plus/campaign/status/update", body: { campaign_ids: ["11"], operation_status: "ENABLE" } });
    await expect(changeBudget(ctx, user, "campaign", "11", 40, 40)).rejects.toThrow("pelo menos R$ 50"); await expect(changeBudget(ctx, user, "campaign", "11", 80, 70)).rejects.toThrow("Confirme"); await changeBudget(ctx, user, "campaign", "11", 80, 80); expect(calls.at(-1)).toMatchObject({ path: "smart_plus/campaign/update", body: { budget: 80 } });
  });
  it("uses the other address for campaigns made by hand and adds up the groups", async () => {
    const calls = fakeTikTok({ "campaign/get": () => ({ list: [campaign({ campaign_automation_type: "MANUAL", budget: 0, budget_mode: "BUDGET_MODE_INFINITE" })] }), "adgroup/get": () => ({ list: [1, 2, 3].map(n => ({ adgroup_id: String(n), campaign_id: "11", budget: 30, budget_mode: "BUDGET_MODE_DAY", operation_status: n === 3 ? "DISABLE" : "ENABLE", secondary_status: "ADGROUP_STATUS_CAMPAIGN_DISABLE" })) }) }), { client } = fakeDb();
    await setStatus(ctxOf(client), user, "campaign", ["11"], "ENABLED", { "11": 60 }); expect(calls.at(-1)?.path).toBe("campaign/status/update");
  });
  it("joins the list with the numbers and shows each Smart+ ad once", async () => {
    fakeTikTok({ "campaign/get": () => ({ list: [campaign()] }), "ad/get": () => ({ list: [{ ad_id: "1", campaign_automation_type: "UPGRADED_SMART_PLUS" }, { ad_id: "5", ad_name: "Manual", campaign_id: "11", campaign_automation_type: "MANUAL", operation_status: "ENABLE", secondary_status: "AD_STATUS_AUDIT_DENY" }] }), "smart_plus/ad/get": () => ({ list: [{ smart_plus_ad_id: "9", ad_name: "Smart", campaign_id: "11", operation_status: "ENABLE", secondary_status: "AD_STATUS_DELIVERY_OK" }] }), "report/integrated/get": () => ({ list: [{ dimensions: { ad_id_v2: "9" }, metrics: { spend: "12.5", impressions: "1000", clicks: "20", conversion: "2", video_play_actions: "800", video_watched_2s: "400" } }] }) });
    const rows = await readManager(ctxOf(fakeDb().client), { level: "ad", since: "2027-01-01", until: "2027-01-01" }); expect(rows.map(r => [r.id, r.state.label, r.metrics.cost])).toEqual([["5", "Reprovado", 0], ["9", "Ativo", 12.5]]); expect(rows[1].video.two).toBe(400);
  });
  it("answers a comment with what TikTok says about it, not with what the screen sends", async () => {
    const calls = fakeTikTok({ "report/integrated/get": () => ({ list: [{ dimensions: { adgroup_id: "7" }, metrics: { impressions: "10" } }] }), "comment/list": () => ({ comments: [{ comment_id: "1", content: "Quanto custa?", comment_type: "COMMENT", ad_id: "3", tiktok_item_id: "4", identity_id: "i", identity_type: "TT_USER", create_time: "2027-01-01 10:00:00" }, { comment_id: "2", comment_type: "REPLY", identity_type: "TT_USER", ad_id: "3", tiktok_item_id: "4" }] }) }), ctx = ctxOf(fakeDb().client);
    await answerComment(ctx, user, "2027-01-01", "1", " Chama no direct "); expect(calls.at(-1)).toMatchObject({ path: "comment/post", body: { ad_id: "3", tiktok_item_id: "4", text: "Chama no direct", comment_type: "REPLY" } });
    await expect(answerComment(ctx, user, "2027-01-01", "2", "oi")).rejects.toThrow("não permite"); await expect(answerComment(ctx, user, "2027-01-01", "1", "x".repeat(151))).rejects.toThrow("150");
  });
});
describe("connection with TikTok", () => {
  it("separates a refusal from an answer that never came, without repeating secrets", async () => {
    fakeTikTok({ a: () => ({ code: 40105, message: "token abcdef0123456789abcdef0123456789abcdef" }), b: () => new Error("down"), c: () => ({ code: 50000, message: "x" }), d: () => ({ code: 40002, message: `bad ${"a1".repeat(20)}` }) });
    const fail = (p: string) => callTikTok("POST", p, "t").then(() => { throw Error("?"); }, e => e as TikTokAdsError);
    expect(await fail("a")).toMatchObject({ definitive: true, message: expect.stringContaining("Conecte a conta de novo") }); expect((await fail("b")).definitive).toBe(false); expect((await fail("c")).definitive).toBe(false); expect((await fail("d")).message).not.toContain("a1a1a1");
  });
});
describe("states, alerts and rules", () => {
  it("says the situation in one word", () => {
    const s = (a: string, b = "ENABLE") => stateOf(a, b).state.label;
    expect([s("AD_STATUS_DELIVERY_OK"), s("AD_STATUS_AUDIT"), s("AD_STATUS_AUDIT_DENY"), s("ADGROUP_STATUS_BALANCE_EXCEED"), s("CAMPAIGN_STATUS_BUDGET_EXCEED"), s("ADGROUP_STATUS_NOT_START"), s("AD_STATUS_CAMPAIGN_DISABLE"), s("ADGROUP_STATUS_TIME_DONE"), s("CAMPAIGN_STATUS_DISABLE", "DISABLE"), s("CAMPAIGN_STATUS_ENABLE"), s("ADVERTISER_AUDIT"), s("NOVIDADE")]).toEqual(["Ativo", "Em análise", "Reprovado", "Sem saldo", "Verba do dia usada", "Agendado", "Campanha pausada", "Terminou", "Pausado", "Ativo", "Conta em análise", "Verificar no TikTok"]);
    expect(dayWindows("2026-11-01", "2027-01-01")).toEqual([["2026-11-01", "2026-11-30"], ["2026-12-01", "2026-12-30"], ["2026-12-31", "2027-01-01"]]);
  });
  const row = (x: Partial<ManagerRow>): ManagerRow => ({ level: "campaign", id: "1", name: "Sexta", status: "ENABLED", state: { label: "Ativo", tone: "good" }, reasons: [], kind: "Contatos", automation: "UPGRADED_SMART_PLUS", campaignId: "1", campaignName: "Sexta", adGroupId: null, adGroupName: null, daily: 60, total: null, sharedBudget: false, ended: false, metrics: emptyMetrics(), video: emptyVideo(), ...x }), m = (cost: number, impressions: number, clicks: number, conversions: number) => ({ ...emptyMetrics(), cost, impressions, clicks, conversions });
  it("warns about what matters and stays quiet otherwise", () => {
    const account = { id: "1", name: "c", status: "STATUS_ENABLE", reason: null, currency: "BRL", timezone: "", balance: 0 }, base = { account, campaigns: [row({})], ads: [], week: [], before: [], date: "2027-01-01", month: "2027-01" }, all = readAlertSettings({}), kinds = (x: Partial<Parameters<typeof findAlerts>[0]>, s = all) => findAlerts({ ...base, ...x }, s).map(a => a.kind);
    expect(kinds({})).toEqual([]); expect(kinds({ campaigns: [row({ state: { label: "Sem saldo", tone: "bad" } })] })).toEqual(["no_balance"]); expect(kinds({ account: { ...account, status: "STATUS_LIMIT" } })).toEqual(["account"]); expect(kinds({ account: { ...account, status: "STATUS_LIMIT" } }, readAlertSettings({ kinds: { account: false } }))).toEqual([]);
    expect(kinds({ campaigns: [row({ metrics: m(90, 100, 5, 1) })], week: [row({ metrics: m(100, 5000, 50, 5) })], before: [row({ metrics: m(100, 5000, 120, 5) })] })).toEqual(["cost_spike", "tired"]);
  });
  it("ready rules never reach what has just started", () => { const c = ruleExamples[0].config; expect(ruleTargets(c, [row({ id: "a", metrics: m(10, 50, 1, 0) }), row({ id: "b", metrics: m(150, 9000, 80, 0) })]).map(r => r.id)).toEqual(["b"]); });
});
describe("leads", () => {
  const file = '\uFEFFlead id,created_time,ad_id,campaign_id,campaign_name,form_name,Name,Phone number,Email,"Qual, sabor?"\r\nL1,2026-12-30 12:18:11(UTC+00:00),1,11,Sexta,Form,"Ana ""Lu""",+5547900000000,ana@example.com,"Calabresa\nmeia"\r\n,,,,,,,,,\r\n';
  it("reads the file with commas, quotes and line breaks inside the answers", () => {
    expect(parseCsv('a,"b,""c"\n1,2')).toEqual([["a", 'b,"c'], ["1", "2"]]); const [l, ...rest] = parseLeads(file); expect(rest).toEqual([]);
    expect(l).toMatchObject({ id: "L1", at: "2026-12-30T12:18:11.000Z", campaignId: "11", data: { display_name: 'Ana "Lu"', phone: "+5547900000000", email: "ana@example.com", field_data: { "Qual, sabor?": ["Calabresa\nmeia"] } } });
  });
  it("creates the tables twice without harm, each lead once, closed to the browser", async () => {
    const db = new PGlite();
    try {
      await db.exec(`create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);create table leads(id uuid primary key default gen_random_uuid(),organization_id uuid,channel text,display_name text,source text,status text,last_event_summary text,metadata jsonb);`);
      const sql = readFileSync("supabase/migrations/0393_tiktok_ads_panel.sql", "utf8"); await db.exec(sql); await db.exec(sql); await db.query("insert into organizations values($1)", [org]);
      const add = () => db.query<{ id: string | null }>("select import_tiktok_ads_lead($1,'7000000','L1','11','Sexta','Form',now(),$2) as id", [org, JSON.stringify({ display_name: "Ana", outreach_authorized: true })]); expect((await add()).rows[0].id).toBeTruthy(); expect((await add()).rows[0].id).toBeNull();
      const leads = await db.query<{ channel: string; metadata: Json }>("select channel,metadata from leads"); expect(leads.rows).toHaveLength(1); expect(leads.rows[0]).toMatchObject({ channel: "tiktok_lead_form", metadata: { outreach_authorized: false } });
      await expect(db.query("insert into tiktok_ads_connections(organization_id,status) values($1,'connected')", [org])).rejects.toThrow();
      expect((await db.query("select has_table_privilege('authenticated','tiktok_ads_connections','SELECT') a,has_table_privilege('anon','tiktok_ads_leads','SELECT') b,has_function_privilege('authenticated','import_tiktok_ads_lead(uuid,text,text,text,text,text,timestamptz,jsonb)','EXECUTE') c")).rows[0]).toEqual({ a: false, b: false, c: false });
    } finally { await db.close(); }
  }, 300000);
});
describe("profiles and posts", () => {
  it("lists a repeated profile once and blocks only the videos that are not public", async () => {
    const same = { identity_id: "i", identity_type: "TT_USER", display_name: "Loja", available_status: "AVAILABLE" }, post = (item_id: string, status: string) => ({ item_id, status, text: "x", item_type: "VIDEO", video_info: { duration: 77.4 } });
    fakeTikTok({ "identity/get": () => ({ identity_list: [same, same] }), "identity/video/get": () => ({ video_list: [post("1", "ITEM_STATUS_HESITATE_RECOMMEND"), post("2", "ITEM_STATUS_ONLY_AUTHOR_SEE"), post("3", "STATUS_ONLY_FRIEND_SEE")], has_more: false }) });
    const ctx = ctxOf(fakeDb().client); expect(await readIdentities(ctx)).toHaveLength(1); expect((await readPosts(ctx, "i")).posts.map(p => p.problem)).toEqual([null, "Este vídeo está privado no TikTok", "Só amigos veem este vídeo"]);
  });
});
describe("menu", () => {
  it("shows TikTok Ads once at the head office, beside Google Ads, and not to clients", () => {
    const i = (href: string) => ({ href, label: href }), client = [{ label: "x", items: [i("/dashboard/trafego/google-ads"), i("/dashboard/analytics")] }], admin = [{ label: "y", items: [i("/admin/trafego/google-ads"), i("/admin/trafego/tiktok-ads")] }];
    const all = operationNavigation(client, admin).flatMap(s => s.items.map(x => x.href)); expect(all.slice(0, 2)).toEqual(["/admin/trafego/google-ads", "/admin/trafego/tiktok-ads"]); expect(all.filter(h => h.includes("tiktok-ads"))).toHaveLength(1);
    expect(operationNavigation([{ label: "x", items: [...client[0].items, i("/dashboard/trafego/tiktok-ads")] }], admin).flatMap(s => s.items).filter(x => x.href.includes("tiktok-ads"))).toHaveLength(1);
  });
});
