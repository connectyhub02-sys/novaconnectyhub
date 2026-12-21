import { describe, expect, it } from "vitest";
import { accountAlerts, adAlerts, alertWhatsapp, budgetAlerts, readAlertSettings, spikeAlert } from "@/lib/meta/ads-alerts-model";
import { fillLeadText, leadPhone, parseLeadMessage, readLeadMessage } from "@/lib/meta/lead-message-model";
import { adLibraryPageUrl, adLibraryUrl, nicheKeyword } from "@/lib/meta/niche-model";
import { competitorPrompt, parseTrendBrief } from "@/lib/meta/trend-policy";

const account = { id: "act_123", name: "Loja", status: 1, disableReason: 0, spendCap: 0, amountSpent: 50, currency: "BRL" };

describe("Meta Ads alerts", () => {
  it("flags blocked accounts, failed payments and the spending limit", () => {
    expect(accountAlerts(account)).toEqual([]);
    expect(accountAlerts({ ...account, status: 2 })[0]).toMatchObject({ kind: "account_blocked", severity: "critical" });
    expect(accountAlerts({ ...account, status: 3 })[0]).toMatchObject({ kind: "payment_failed" });
    expect(accountAlerts({ ...account, status: 9 })[0].title).toContain("carência");
    expect(accountAlerts({ ...account, spendCap: 100, amountSpent: 85 })).toEqual([]);
    expect(accountAlerts({ ...account, spendCap: 100, amountSpent: 92 })[0]).toMatchObject({ kind: "spend_limit", severity: "warning" });
    expect(accountAlerts({ ...account, spendCap: 100, amountSpent: 100 })[0]).toMatchObject({ severity: "critical" });
  });
  it("alerts on rejected ads and lifetime budgets almost used", () => {
    const ads = adAlerts([{ id: "1", name: "A", status: "ACTIVE", reason: null }, { id: "2", name: "B", status: "DISAPPROVED", reason: "Texto com promessa" }]);
    expect(ads).toHaveLength(1);
    expect(ads[0].message).toContain("Texto com promessa");
    expect(ads[0].dedupe).toBe("ad_rejected:2:DISAPPROVED");
    expect(budgetAlerts([{ id: "9", name: "C", lifetime: 1000, remaining: 80, currency: "BRL" }, { id: "8", name: "D", lifetime: 1000, remaining: 500, currency: "BRL" }])).toHaveLength(1);
  });
  it("only calls a cost spike with real spend and enough history", () => {
    const base = { id: "5", name: "Camp", currency: "BRL", label: "Lead", date: "2026-12-21", weekSpend: 700, weekResults: 70 };
    expect(spikeAlert({ ...base, todaySpend: 5, todayResults: 0 }, 2)).toBeNull();
    expect(spikeAlert({ ...base, todaySpend: 60, todayResults: 2 }, 2)).not.toBeNull();
    expect(spikeAlert({ ...base, todaySpend: 30, todayResults: 2 }, 2)).toBeNull();
    expect(spikeAlert({ ...base, todaySpend: 25, todayResults: 0 }, 2)?.message).toContain("sem nenhum");
    expect(spikeAlert({ ...base, weekResults: 2, todaySpend: 100, todayResults: 0 }, 2)).toBeNull();
  });
  it("reads settings with safe defaults and builds a short WhatsApp", () => {
    const s = readAlertSettings({ kinds: { cost_spike: false }, spikeFactor: 9 });
    expect(s.kinds.cost_spike).toBe(false);
    expect(s.kinds.ad_rejected).toBe(true);
    expect(s.spikeFactor).toBe(2);
    const msg = alertWhatsapp("Empresa", Array.from({ length: 7 }, (_, i) => ({ title: `T${i}`, message: "m" })), "https://x");
    expect(msg).toContain("mais 2 aviso");
  });
});

describe("first WhatsApp message to form leads", () => {
  it("normalizes Brazilian phones", () => {
    expect(leadPhone("(11) 98765-4321")).toBe("5511987654321");
    expect(leadPhone("+55 11 98765-4321")).toBe("5511987654321");
    expect(leadPhone("011987654321")).toBe("5511987654321");
    expect(leadPhone("123")).toBeNull();
  });
  it("fills the first name and company", () => {
    expect(fillLeadText("Oi, {nome}! Aqui é da {empresa}.", { name: "Maria Souza", company: "Casa Boa" })).toBe("Oi, Maria! Aqui é da Casa Boa.");
  });
  it("requires the consent note and the message before turning on", () => {
    expect(readLeadMessage({}).enabled).toBe(false);
    expect(() => parseLeadMessage({ enabled: true, consentNote: "" })).toThrow();
    expect(() => parseLeadMessage({ enabled: true, channel: "official", consentNote: "Tela final avisa o WhatsApp" })).toThrow(/modelo/);
    expect(parseLeadMessage({ enabled: true, channel: "scanned", consentNote: "Tela final avisa o WhatsApp", text: "Olá {nome}, tudo bem?" }).enabled).toBe(true);
    expect(readLeadMessage({ forms: ["123456", "x"] }).forms).toEqual(["123456"]);
  });
});

describe("niche and competitors", () => {
  it("turns the activity into a keyword and Ad Library links", () => {
    expect(nicheKeyword("Pizzaria e delivery")).toBe("Pizzaria");
    expect(nicheKeyword("Imobiliária")).toBe("Imobiliária");
    const url = new URL(adLibraryUrl("Imobiliária"));
    expect(url.hostname).toBe("www.facebook.com");
    expect(url.searchParams.get("country")).toBe("BR");
    expect(url.searchParams.get("q")).toBe("Imobiliária");
    expect(() => adLibraryPageUrl("abc")).toThrow();
  });
  it("accepts a competitor brief with region and keeps fields as data", () => {
    const b = parseTrendBrief({ niche: "Imobiliária", country: "Brasil", platform: "Instagram", kind: "competitors", region: "Campinas" });
    expect(b).toMatchObject({ kind: "competitors", region: "Campinas" });
    expect(parseTrendBrief({ niche: "Imobiliária", country: "Brasil", platform: "Instagram" }).kind).toBeUndefined();
    expect(competitorPrompt(b, "2026-12-21")).toContain("Não invente gasto");
  });
});
