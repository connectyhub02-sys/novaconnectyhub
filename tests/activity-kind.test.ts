import { describe, expect, it } from "vitest";
import { activityPresets } from "@/lib/whatsapp/activity-presets";

describe("Ramos de atuação", () => {
  it("separa profissional e empresa nos ramos parecidos", () => {
    expect(activityPresets.eletricista.kind).toBe("professional");
    expect(activityPresets.empresa_eletrica.kind).toBe("company");
    expect(activityPresets.empresa_software.kind).toBe("company");
  });
});
