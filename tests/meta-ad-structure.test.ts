import { describe, expect, it } from "vitest";
import { buildTargeting, describeStart, findGoal, objectiveChoices, parseSchedule } from "@/lib/meta/ad-structure";

describe("estrutura de campanha como no Gerenciador", () => {
  it("aceita só objetivos que o destino entrega e acha a meta de otimização", () => {
    expect(objectiveChoices.WHATSAPP.map(c => c.objective)).not.toContain("OUTCOME_AWARENESS");
    expect(findGoal("WEBSITE", "OUTCOME_SALES", "OFFSITE_CONVERSIONS", "PURCHASE")).toMatchObject({ pixelEvent: "PURCHASE" });
    expect(findGoal("WEBSITE", "OUTCOME_TRAFFIC")).toMatchObject({ value: "LANDING_PAGE_VIEWS" });
    expect(findGoal("LEAD_FORM", "OUTCOME_LEADS", "QUALITY_LEAD")).toMatchObject({ value: "QUALITY_LEAD" });
    expect(findGoal("WHATSAPP", "OUTCOME_TRAFFIC")).toBeNull();
    expect(findGoal("WEBSITE", "OUTCOME_TRAFFIC", "CONVERSATIONS")).toBeNull();
  });

  it("monta idade, gênero, interesses, públicos, CEPs e posicionamentos", () => {
    const t = buildTargeting({ countries: ["BR"] }, {
      ageMin: 25, ageMax: 45, genders: [2], interests: [{ id: "6003", name: "Academia" }], customAudiences: ["111"], excludedAudiences: ["222"],
      zips: ["01310-100"], advantageAudience: true, placements: { automatic: false, positions: { instagram: ["reels", "story"] } },
    }, false);
    expect(t).toMatchObject({ age_min: 25, age_max: 45, genders: [2], flexible_spec: [{ interests: [{ id: "6003", name: "Academia" }] }],
      custom_audiences: [{ id: "111" }], excluded_custom_audiences: [{ id: "222" }], publisher_platforms: ["instagram"], instagram_positions: ["reels", "story"],
      targeting_automation: { advantage_audience: 1 } });
    expect(t.geo_locations).toEqual({ zips: [{ key: "BR:01310" }] });
  });

  it("respeita as regras de imóveis, emprego e crédito", () => {
    expect(() => buildTargeting({ countries: ["BR"] }, { ageMin: 30 }, true)).toThrow(/não podem limitar/);
    expect(() => buildTargeting({ countries: ["BR"] }, { zips: ["01310-100"] }, true)).toThrow(/CEP/);
    expect(() => buildTargeting({ countries: ["BR"] }, { places: [{ latitude: -23.5, longitude: -46.6, radiusKm: 5 }] }, true)).toThrow(/25 km/);
    const t = buildTargeting({ countries: ["BR"] }, { customAudiences: ["111"] }, true);
    expect(t).not.toHaveProperty("age_min");
    expect(t.targeting_automation).toEqual({ advantage_audience: 0 });
  });

  it("agenda início futuro, exige término na verba total e escreve a data por extenso", () => {
    const now = Date.parse("2026-12-20T12:00:00Z");
    expect(parseSchedule("2026-12-21T03:00:00Z", "2026-12-28T03:00:00Z", false, now)).toMatchObject({ start: Date.parse("2026-12-21T03:00:00Z"), days: 7 });
    expect(() => parseSchedule(undefined, undefined, true, now)).toThrow(/término/);
    expect(() => parseSchedule("2026-12-01T00:00:00Z", undefined, false, now)).toThrow(/início/);
    expect(describeStart("2026-12-21T03:00:00Z")).toBe("às 00:00 de segunda-feira, 21/12/2026 (horário de Brasília)");
  });
});
