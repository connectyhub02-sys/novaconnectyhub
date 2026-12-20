import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ context: vi.fn(), graph: vi.fn(), MetaGraphError: class extends Error { definitive = false; } }));
vi.mock("../src/lib/meta/ads-leads-context", () => ({
  loadAdsLeadsContext: mocks.context, adsLeadsGraph: mocks.graph, MetaGraphError: mocks.MetaGraphError,
  metaRecord: (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v : {},
  requireMetaScopes: (ctx: { scopes: string[] }, s: string[]) => { if (s.some(x => !ctx.scopes.includes(x))) throw Error("Reconecte a Meta"); },
}));
import { controlCampaign, parseControlInput } from "../src/lib/meta/campaign-control";

type Campaign = { status: string; daily_budget?: string; lifetime_budget?: string; account_id?: string };
let campaign: Campaign, adsets: { status: string; daily_budget?: string }[], writes: [string, Record<string, string>][], audits: unknown[];
const client = { from: () => ({ insert: async (row: unknown) => { audits.push(row); return { error: null }; } }) } as unknown as SupabaseClient;

beforeEach(() => {
  vi.clearAllMocks();
  campaign = { status: "PAUSED", daily_budget: "5000" }; adsets = [{ status: "ACTIVE" }]; writes = []; audits = [];
  mocks.context.mockResolvedValue({ adAccountId: "act_1", scopes: ["ads_read", "ads_management"] });
  mocks.graph.mockImplementation(async (_ctx, path: string, params: Record<string, string>, _page, method) => {
    if (method === "POST") { writes.push([path, params]); if (params.status) campaign.status = params.status; if (params.daily_budget) campaign.daily_budget = params.daily_budget; return { success: true }; }
    if (path === "act_1") return { id: "act_1", currency: "BRL", account_status: 1 };
    if (path.endsWith("/adsets")) return { data: adsets };
    return { id: path, name: "Campanha", account_id: campaign.account_id ?? "1", ...campaign };
  });
});

describe("campaign control from the panel table", () => {
  it("requires an explicit confirmation to activate or change budget", () => {
    expect(() => parseControlInput({ action: "activate", campaignId: "12345", approvedMaxDailyMinor: 5000, approvedLifetimeMinor: 0 })).toThrow("Confirme");
    expect(() => parseControlInput({ action: "budget", campaignId: "12345", expectedDailyMinor: 5000, dailyBudget: 80 })).toThrow("Confirme");
    expect(() => parseControlInput({ action: "budget", campaignId: "12345", expectedDailyMinor: 5000, dailyBudget: 100001, confirm: true })).toThrow("orçamento");
    expect(() => parseControlInput({ action: "delete", campaignId: "12345" })).toThrow("inválida");
  });
  it("activates only with the exact spend read from Meta, and audits it", async () => {
    await expect(controlCampaign(client, "org-a", "user-1", { action: "activate", campaignId: "12345", approvedMaxDailyMinor: 4000, approvedLifetimeMinor: 0, confirm: true })).rejects.toThrow("mudou");
    expect(writes).toHaveLength(0);
    const r = await controlCampaign(client, "org-a", "user-1", { action: "activate", campaignId: "12345", approvedMaxDailyMinor: 5000, approvedLifetimeMinor: 0, confirm: true });
    expect(r.campaign?.status).toBe("ACTIVE"); expect(writes).toEqual([["12345", { status: "ACTIVE" }]]);
    expect(audits).toHaveLength(1); expect(JSON.stringify(audits[0])).toContain("meta_campaign_activate");
  });
  it("sums active ad set budgets when the budget is not at campaign level", async () => {
    campaign = { status: "PAUSED" }; adsets = [{ status: "ACTIVE", daily_budget: "2000" }, { status: "ACTIVE", daily_budget: "3000" }, { status: "PAUSED", daily_budget: "9900" }];
    const r = await controlCampaign(client, "org-a", "user-1", { action: "preview", campaignId: "12345" });
    expect(r.campaign).toMatchObject({ campaignDailyMinor: null, adSetDailyMinor: 5000, maxDailyMinor: 5000 });
    await expect(controlCampaign(client, "org-a", "user-1", { action: "budget", campaignId: "12345", expectedDailyMinor: 0, dailyBudget: 80, confirm: true })).rejects.toThrow("conjuntos");
  });
  it("changes the budget only from the value the owner saw", async () => {
    await expect(controlCampaign(client, "org-a", "user-1", { action: "budget", campaignId: "12345", expectedDailyMinor: 3000, dailyBudget: 80, confirm: true })).rejects.toThrow("mudou");
    await controlCampaign(client, "org-a", "user-1", { action: "budget", campaignId: "12345", expectedDailyMinor: 5000, dailyBudget: 80, confirm: true });
    expect(writes).toEqual([["12345", { daily_budget: "8000" }]]);
  });
  it("refuses campaigns of another ad account and inactive accounts", async () => {
    campaign.account_id = "999";
    await expect(controlCampaign(client, "org-a", "user-1", { action: "pause", campaignId: "12345" })).rejects.toThrow("fora da conta");
    campaign.account_id = "1";
    mocks.graph.mockImplementationOnce(async () => ({ id: "act_1", currency: "BRL", account_status: 3 }));
    await expect(controlCampaign(client, "org-a", "user-1", { action: "activate", campaignId: "12345", approvedMaxDailyMinor: 5000, approvedLifetimeMinor: 0, confirm: true })).rejects.toThrow("pagamento");
    expect(writes).toHaveLength(0);
  });
  it("pauses without extra confirmation", async () => {
    campaign.status = "ACTIVE";
    const r = await controlCampaign(client, "org-a", "user-1", { action: "pause", campaignId: "12345" });
    expect(r.campaign?.status).toBe("PAUSED");
  });
});
