import { describe, expect, it } from "vitest";
import { countNiches, NO_NICHE } from "@/lib/admin/customer-niches";
const c = (id: string, activity: string | null, status = "active", planCode = "pro") => ({ id, activity, status, planCode });

describe("clientes por ramo", () => {
  it("conta cada empresa uma vez, separa as ativas e deixa sem ramo no fim", () => {
    const result = countNiches([c("1", "pizzaria_delivery"), c("1", "pizzaria_delivery"), c("2", "imobiliaria"), c("3", "imobiliaria", "trial"), c("4", null, "trial"), c("5", null, "trial"), c("6", "ramo_antigo", "trial")]);
    expect(result.map(r => [r.id, r.total, r.active])).toEqual([["imobiliaria", 2, 1], ["pizzaria_delivery", 1, 1], [NO_NICHE, 3, 0]]);
    expect(result[0].label).toBeTruthy();
  });
  it("não conta a própria ConnectyHub nem empresas encerradas", () => {
    expect(countNiches([c("1", "imobiliaria", "active", "internal"), c("2", "imobiliaria", "archived")])).toEqual([]);
  });
});
