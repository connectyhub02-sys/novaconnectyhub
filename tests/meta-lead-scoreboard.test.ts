import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { alerts, parseMoney, scoreCampaigns, type JourneyEvent } from "@/lib/meta/lead-scoreboard";
import { templatesFor } from "@/lib/meta/campaign-templates";
import { hashContact } from "@/lib/meta/audiences";

const touch = (lead: string, campaign: string, confidence: JourneyEvent["confidence"], at = "2026-12-10T10:00:00Z"): JourneyEvent => ({ lead_id: lead, event_type: "ad_touch", occurred_at: at, confidence, meta_campaign_id: campaign });

describe("arquivo do lead: placar por campanha", () => {
  it("lê valores em formatos brasileiro e americano", () => {
    expect(parseMoney("2.324,11")).toBe(232411);
    expect(parseMoney("602,96")).toBe(60296);
    expect(parseMoney("1061.87")).toBe(106187);
    expect(parseMoney("")).toBeNull();
  });

  it("conta cada lead uma vez, na origem mais segura, e recomenda por venda e não pelo lead mais barato", () => {
    const events: JourneyEvent[] = [];
    for (let i = 0; i < 20; i++) events.push(touch(`a${i}`, "111", "confirmada"));
    for (let i = 0; i < 8; i++) events.push(touch(`b${i}`, "222", "confirmada"));
    events.push(touch("a0", "222", "estimada", "2026-12-09T10:00:00Z"));
    for (let i = 0; i < 4; i++) events.push({ lead_id: `b${i}`, event_type: "sale", occurred_at: "2026-12-12T10:00:00Z", confidence: "confirmada", value_minor: 50000 });
    events.push({ lead_id: "b0", event_type: "qualified", occurred_at: "2026-12-11T10:00:00Z", confidence: "confirmada" });
    const spend = new Map([["111", { name: "Barata", spend: 100 }], ["222", { name: "Vendedora", spend: 200 }]]);
    const { rows, recommendations } = scoreCampaigns(events, spend, "2026-12-01T00:00:00Z");
    const cheap = rows.find(r => r.campaignId === "111")!, seller = rows.find(r => r.campaignId === "222")!;
    expect(cheap).toMatchObject({ leads: 20, confirmed: 20, sales: 0, costPerLead: 5 });
    expect(seller).toMatchObject({ leads: 8, sales: 4, revenue: 2000, costPerSale: 50, roas: 10, qualified: 1 });
    expect(recommendations[0]).toContain("Vendedora");
    expect(recommendations.join(" ")).toContain("Lead barato não é lead bom");
  });

  it("avisa gasto sem lead e leads que não qualificam", () => {
    const list = alerts([
      { campaignId: "1", name: "Sem lead", spend: 300, leads: 0, confirmed: 0, estimated: 0, qualified: 0, sales: 0, revenue: 0, costPerLead: null, costPerQualified: null, costPerSale: null, roas: null },
      { campaignId: "2", name: "Fria", spend: 100, leads: 12, confirmed: 12, estimated: 0, qualified: 0, sales: 0, revenue: 0, costPerLead: 8, costPerQualified: null, costPerSale: null, roas: null },
    ]);
    expect(list.map(a => a.level)).toEqual(["danger", "warning"]);
  });
});

describe("modelos e públicos", () => {
  it("mostra só os modelos do ramo e cai nos gerais quando não há", () => {
    expect(templatesFor("imobiliaria").every(t => t.category === "HOUSING")).toBe(true);
    expect(templatesFor("imobiliaria").some(t => t.custom?.some(c => c.label.includes("renda")))).toBe(true);
    expect(templatesFor("generic_sales").map(t => t.id)).toContain("general_wa");
  });
  it("criptografa telefone com 55 e e-mail em minúsculas", () => {
    const [phone, email] = hashContact("(11) 91234-5678", " Ana@Exemplo.com ");
    expect(phone).toMatch(/^[a-f0-9]{64}$/);
    expect(hashContact("5511912345678", "")[0]).toBe(phone);
    expect(email).toBe(hashContact("", "ana@exemplo.com")[1]);
    expect(hashContact("123", "sem-arroba")).toEqual(["", ""]);
  });
});
