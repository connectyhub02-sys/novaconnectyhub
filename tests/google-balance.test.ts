import { describe, expect, it, vi } from "vitest";
import { classifyGoogleProbe, estimateGoogleBalance, googleBalanceText, googleBalanceWhatsapp } from "@/lib/billing/google-balance-model";
import { serverModuleHarness } from "./helpers/server-module-harness";

const at = "2026-12-22T03:00:00Z";
const spend = (spent: number, last24h: number, last72h = 0) => ({ spent, last24h, last72h });
describe("saldo do Google", () => {
  it("desconta o uso registrado e avisa pelo ritmo mais rápido", () => {
    expect(estimateGoogleBalance({ amount: 600, at }, spend(100, 20, 60), null)).toMatchObject({ level: "ok", remainingBrl: 500, daysLeft: 25 });
    expect(estimateGoogleBalance({ amount: 100, at }, spend(0, 10, 90), null)).toMatchObject({ level: "low", dailyBrl: 30 });
    expect(estimateGoogleBalance({ amount: 24.55, at }, spend(0, 51), null).level).toBe("critical");
    expect(estimateGoogleBalance({ amount: 10, at }, spend(12, 0), null)).toMatchObject({ level: "critical", remainingBrl: 0 });
    expect(estimateGoogleBalance({ amount: 10, at }, spend(0, 0), null).level).toBe("ok");
  });
  it("não inventa saldo quando ninguém informou, mas acusa a recusa do Google", () => {
    expect(estimateGoogleBalance(null, spend(0, 8), null)).toMatchObject({ level: "not_informed", remainingBrl: null });
    expect(estimateGoogleBalance(null, spend(0, 8), { status: "depleted", checkedAt: at }).level).toBe("depleted");
    expect(googleBalanceText(estimateGoogleBalance(null, spend(0, 8), null))).toMatch(/Informe o saldo/);
  });
  it("separa falta de saldo de limite momentâneo e instabilidade", () => {
    expect(classifyGoogleProbe(200, "{}")).toBe("ok");
    expect(classifyGoogleProbe(429, "Your prepayment credits are depleted.")).toBe("depleted");
    expect(classifyGoogleProbe(402, "Your prepayment credits are depleted.")).toBe("depleted");
    expect(classifyGoogleProbe(429, "Quota exceeded for requests per minute. Check your plan and billing details.")).toBe("unknown");
    expect(classifyGoogleProbe(503, "overloaded")).toBe("unknown");
    expect(classifyGoogleProbe(403, "API key not valid")).toBe("unknown");
  });
  it("manda o caminho do Google e do painel no WhatsApp", () => {
    const text = googleBalanceWhatsapp(estimateGoogleBalance({ amount: 10, at }, spend(0, 20), null), "https://x.test/admin/financeiro");
    expect(text).toContain("aistudio.google.com"); expect(text).toContain("https://x.test/admin/financeiro");
  });

  function setup(reply: Response, options: { enabled?: boolean; insertCode?: string; amount?: number } = {}) {
    const settings: Record<string, unknown>[] = options.amount === undefined ? [] : [{ setting_key: "google_ai_balance", value: { amount: options.amount, at } }];
    const inserts: Record<string, unknown>[] = [];
    const client = { rpc: async () => ({ data: { spent: 0, last24h: 20, last72h: 60 }, error: null }), from: (table: string) => {
      if (table === "cost_center_settings") return { select: () => ({ in: async () => ({ data: settings, error: null }) }),
        upsert: async (row: Record<string, unknown>) => { settings.push(row); return { error: null }; } };
      if (table === "organizations") { const q = { select: () => q, eq: () => q, single: async () => ({ data: { id: "sede" }, error: null }) }; return q; }
      return { insert: async (row: Record<string, unknown>) => { if (options.insertCode) return { error: { code: options.insertCode } }; inserts.push(row); return { error: null }; } };
    } };
    const lib = serverModuleHarness<typeof import("../src/lib/billing/google-balance")>("src/lib/billing/google-balance.ts", {
      "@/lib/client-os/guided-oauth": { getAppBaseUrl: () => "https://x.test" }, "@/lib/gemini/credentials": { loadGeminiCredentials: async () => ({ apiKey: "chave", model: "m" }) },
      "./account-notice-preferences": { loadOwnerNoticeDelivery: async () => ({ phone: "47999999999", enabled: options.enabled !== false }) },
      "./google-balance-model": { classifyGoogleProbe, estimateGoogleBalance, googleBalanceWhatsapp },
    }, [], { fetch: vi.fn(async () => reply) });
    return { run: () => lib.runGoogleBalanceCheck(client as never, new Date("2026-12-22T12:00:00Z")), inserts };
  }
  it("avisa o titular uma vez por dia e nível", async () => {
    const low = setup(new Response("{}"), { amount: 30 });
    expect(await low.run()).toMatchObject({ level: "low", notified: true });
    expect(low.inserts[0]).toMatchObject({ organization_id: "sede", recipient_phone: "5547999999999", dedupe_key: "google_ai_balance:low:2026-12-22" });
    expect(await setup(new Response("{}"), { amount: 30, insertCode: "23505" }).run()).toMatchObject({ notified: false });
  });
  it("fica em silêncio com saldo bom, sem saldo informado ou com avisos desligados", async () => {
    for (const quiet of [setup(new Response("{}"), { amount: 600 }), setup(new Response("{}")), setup(new Response("{}"), { amount: 5, enabled: false })]) {
      expect((await quiet.run()).notified).toBe(false); expect(quiet.inserts).toHaveLength(0);
    }
  });
  it("avisa a recusa por falta de saldo mesmo sem saldo informado", async () => {
    const empty = setup(new Response("Your prepayment credits are depleted.", { status: 429 }));
    expect(await empty.run()).toMatchObject({ level: "depleted", notified: true });
  });
});
