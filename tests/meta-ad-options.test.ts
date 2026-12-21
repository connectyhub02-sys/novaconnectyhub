import { describe, expect, it } from "vitest";
import { ctaAllowed, moneyFromDigits, normalizeHttps } from "@/lib/meta/ad-options";
import { adSetPayload, campaignPayload, campaignSettings, type CampaignSnapshot } from "@/lib/meta/campaign-policy";

describe("opções dos anúncios", () => {
  it("completes the https:// and refuses what is not a public address", () => {
    expect(normalizeHttps("connectyhub.com.br")).toBe("https://connectyhub.com.br/");
    expect(normalizeHttps("http://loja.com/produto")).toBe("https://loja.com/produto");
    expect(normalizeHttps("  https://www.loja.com.br/x ")).toBe("https://www.loja.com.br/x");
    for (const bad of ["", "loja", "javascript:alert(1)", "https://user:pw@loja.com"]) expect(normalizeHttps(bad)).toBe("");
  });
  it("types money from the cents and caps the daily value", () => {
    expect(moneyFromDigits("R$ 30,005")).toBe(300.05);
    expect(moneyFromDigits("3000")).toBe(30);
    expect(moneyFromDigits("30000000000000")).toBe(100000);
    expect(moneyFromDigits("abc")).toBe(0);
  });
  it("accepts only the buttons of each destination", () => {
    expect(ctaAllowed("WEBSITE", "SHOP_NOW")).toBe(true);
    expect(ctaAllowed("WHATSAPP", "SHOP_NOW")).toBe(false);
    expect(ctaAllowed("LEAD_FORM", "GET_QUOTE")).toBe(true);
  });
});

describe("gestor com WhatsApp e formulário", () => {
  const base = { country: "BR", ageMin: 18, ageMax: 65, days: 7, dailyBudget: 30, currency: "BRL", placement: "feeds", category: "NONE" };
  it("keeps old website settings and accepts WhatsApp and lead forms without a site", () => {
    expect(campaignSettings({ ...base, destination: "https://loja.com" })).toMatchObject({ destination: "https://loja.com/" });
    expect(campaignSettings({ ...base, destination: "https://loja.com" }).destinationType).toBeUndefined();
    expect(campaignSettings({ ...base, destinationType: "WHATSAPP", connectionId: "123456" })).toMatchObject({ destinationType: "WHATSAPP", connectionId: "123456", destination: "" });
    expect(() => campaignSettings({ ...base, destinationType: "WHATSAPP" })).toThrow("WhatsApp");
    expect(campaignSettings({ ...base, destinationType: "LEAD_FORM", questions: ["FULL_NAME", "PHONE"], privacyUrl: "https://loja.com/privacidade" })).toMatchObject({ destinationType: "LEAD_FORM" });
    expect(() => campaignSettings({ ...base, destinationType: "LEAD_FORM", questions: ["SSN"], privacyUrl: "https://loja.com/p" })).toThrow("perguntas");
  });
  it("uses the objective and optimization of each destination", () => {
    const snapshot = (settings: Record<string, unknown>) => ({ name: "C", pageId: "777", budgetMode: "CBO", dailyMinor: 3000, totalMinor: 21000, adSets: [{ name: "A", dailyMinor: 3000 }], targeting: {},
      settings: { ...base, destination: "", ...settings } }) as unknown as CampaignSnapshot;
    const whatsapp = snapshot({ destinationType: "WHATSAPP", whatsappPhone: "5511912345678" });
    expect(campaignPayload(whatsapp).objective).toBe("OUTCOME_ENGAGEMENT");
    expect(adSetPayload(whatsapp, "1", 0, "s", "e")).toMatchObject({ optimization_goal: "CONVERSATIONS", destination_type: "WHATSAPP" });
    expect(JSON.parse((adSetPayload(whatsapp, "1", 0, "s", "e") as Record<string, string>).promoted_object)).toEqual({ page_id: "777", whatsapp_phone_number: "5511912345678" });
    const form = snapshot({ destinationType: "LEAD_FORM" });
    expect(campaignPayload(form).objective).toBe("OUTCOME_LEADS");
    expect(adSetPayload(form, "1", 0, "s", "e")).toMatchObject({ optimization_goal: "LEAD_GENERATION", destination_type: "ON_AD" });
    expect(campaignPayload(snapshot({ destination: "https://loja.com/" })).objective).toBe("OUTCOME_TRAFFIC");
  });
});
