import { describe, expect, it } from "vitest";
import { canDesign, teamSectors, skills, skillsFor, teamCapacity, teamTier } from "../src/lib/client-os/team";
import { panelNavigation } from "../src/lib/ui/panel-navigation";
import { formats } from "../src/lib/client-os/creative-art";

describe("modelo da equipe digital", () => {
  it("separa as vagas dos especialistas e respeita a cota contratada", () => {
    expect(teamCapacity("starter",1)).toBe(7);
    expect(teamCapacity("pro",4)).toBe(13);
    expect(teamCapacity("scale",8)).toBe(21);
    expect(teamCapacity("pro",2)).toBe(11);
    expect(teamTier("trial")).toBe("starter");
    expect(skillsFor(teamTier("unknown"))).toEqual([]);
    expect(skillsFor("pro").map(s=>s.id)).not.toContain("design");
    expect(skillsFor("pro")).toEqual(expect.arrayContaining(skillsFor("starter")));
  });
  it("tem sete setores, identificadores únicos e destinos reconhecidos", () => {
    expect(new Set(teamSectors.map(d=>d.id)).size).toBe(7);
    expect(new Set(skills.map(s=>s.id)).size).toBe(skills.length);
    for (const s of skills) {
      if (s.href) expect(panelNavigation[s.href]).toBeTruthy();
      expect(s.steps.length).toBeGreaterThan(20);
    }
  });
  it("exige plano elegível ou concessão expressa e respeita revogação", () => {
    for (const code of [null,"unknown","trial"]) expect(canDesign(code,"paid_active")).toBe(false);
    for (const code of ["starter","pro","scale"]) {
      expect(canDesign(code,"paid_active")).toBe(true);
      expect(canDesign(code,"paid_no_credits")).toBe(true);
      expect(canDesign(code,"paid_active",{creative_studio:false})).toBe(false);
    }
    expect(canDesign("scale","paid_no_credits")).toBe(true);
    expect(canDesign("scale","paid_expired")).toBe(false);
    expect(canDesign("scale","paid_active",{creative_studio:false})).toBe(false);
    expect(canDesign("pro","paid_active",{creative_studio:true})).toBe(true);
    expect(canDesign("trial","trial_active",{creative_studio:true})).toBe(false);
    expect(formats.carousel.width).toEqual(formats.carousel.height);
  });
});
