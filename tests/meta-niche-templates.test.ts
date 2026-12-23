import { describe, expect, it } from "vitest";
import { allTemplateNiches, templatesFor } from "@/lib/meta/campaign-templates";
import { nicheProfiles } from "@/lib/meta/campaign-niches";
import { activityPresets } from "@/lib/whatsapp/activity-presets";

const niches = [...new Set([...allTemplateNiches, ...nicheProfiles.flatMap(p => p.niches)])];
describe("modelos por ramo", () => {
  it("dá pelo menos 40 modelos diferentes a cada ramo, com texto que cabe no anúncio", () => {
    for (const niche of niches) {
      const list = templatesFor(niche);
      expect(list.length, niche).toBeGreaterThanOrEqual(40);
      expect(list.filter(t => t.special).length, niche).toBeGreaterThanOrEqual(10);
      expect(new Set(list.map(t => t.message)).size, niche).toBe(list.length);
      expect(new Set(list.map(t => t.id)).size, niche).toBe(list.length);
      expect(new Set(list.map(t => t.name)).size, niche).toBe(list.length);
      for (const t of list) {
        expect(t.id).toMatch(/^[a-z0-9_]{2,40}$/);
        expect(t.headline.length, t.id).toBeLessThanOrEqual(40);
        expect(t.message.length, t.id).toBeLessThanOrEqual(600);
        expect(t.message + t.why + t.name).not.toMatch(/undefined|null|—/);
        expect(t.how!.length).toBeGreaterThanOrEqual(3);
        for (const c of t.custom ?? []) expect(c.label.length).toBeLessThanOrEqual(80);
      }
    }
  });
  it("negócio local anuncia perto do endereço, nunca no Brasil inteiro", () => {
    const pizza = templatesFor("pizzaria_delivery");
    expect(pizza.filter(t => !t.again).every(t => t.scope === "local" && t.radiusKm! <= 10 && !/Brasil/.test(t.area!))).toBe(true);
    expect(pizza.some(t => t.name === "Pizzas para festas e empresas")).toBe(true);
    expect(templatesFor("empresa_software").some(t => t.scope === "country")).toBe(true);
  });
  it("imóveis seguem a categoria especial e os conselhos profissionais não recebem promoção", () => {
    expect(templatesFor("imobiliaria").every(t => t.category === "HOUSING" && t.ageMin === undefined && t.radiusKm! >= 25)).toBe(true);
    for (const niche of ["advogado", "dentista", "psicologo", "contador", "nutricionista"])
      expect(templatesFor(niche).some(t => /_(first|combo|last|quiet|friend|proof)$/.test(t.id) || (t.offer && /_x\d+$/.test(t.id))), niche).toBe(false);
  });
  it("todo ramo do cadastro da empresa tem palavras próprias", () => {
    const own = nicheProfiles.flatMap(p => p.niches);
    expect(Object.keys(activityPresets).filter(id => !own.includes(id))).toEqual([]);
  });
});
