import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { compileFormula, readFormulaColumns } from "@/lib/meta/ads-formula";
import { windowMetrics } from "@/lib/meta/ads-manager-model";
import { parseManagerAction } from "@/lib/meta/ads-manager-actions";
import { parseConversionInput } from "@/lib/meta/pixel-insights";

const vars = { gasto: 100, impressoes: 5000, alcance: 3000, cliques: 50, cliques_link: 40, resultados: 8, leads: 4, compras: 2, valor_compras: 300, conversas: 10, thruplays: 0 };
describe("formula columns", () => {
  it("computes with precedence, parentheses and accents", () => {
    expect(compileFormula("gasto / conversas")(vars)).toBe(10);
    expect(compileFormula("(valor_compras - gasto) / gasto")(vars)).toBe(2);
    expect(compileFormula("cliques_link / impressões * 1000")(vars)).toBe(8);
    expect(compileFormula("-gasto + 2,5 * 4")(vars)).toBe(-90);
  });
  it("shows nothing on a division by zero and refuses anything else", () => {
    expect(compileFormula("gasto / thruplays")(vars)).toBeNull();
    expect(() => compileFormula("gasto / receita")).toThrow(/não é uma métrica/);
    expect(() => compileFormula("alert(1)")).toThrow();
    expect(() => compileFormula("(gasto")).toThrow(/parêntese/);
    expect(() => compileFormula("gasto gasto")).toThrow(/Sobrou/);
  });
  it("reads back only valid saved columns", () => {
    expect(readFormulaColumns([{ id: "f:abc", label: "CPA", expr: "gasto/leads", format: "money" }, { id: "x", label: "y", expr: "gasto", format: "money" }, { id: "f:z", label: "z", expr: "bad(", format: "number" }]))
      .toEqual([{ id: "f:abc", label: "CPA", expr: "gasto/leads", format: "money" }]);
  });
});

describe("attribution windows", () => {
  it("takes each action by its window key", () => {
    const row = { spend: "50", actions: [{ action_type: "lead", value: "9", "1d_click": "3", "7d_click": "7", "1d_view": "2" }], action_values: [] };
    expect(windowMetrics(row, "1d_click").leads).toBe(3);
    expect(windowMetrics(row, "7d_click").leads).toBe(7);
    expect(windowMetrics(row, "28d_click").leads).toBe(0);
  });
});

describe("frequency cap and custom conversions", () => {
  it("validates the frequency cap", () => {
    expect(parseManagerAction({ action: "frequency", level: "adset", id: "123456", intervalDays: 7, maxFrequency: 2, confirm: true })).toMatchObject({ intervalDays: 7, maxFrequency: 2 });
    expect(parseManagerAction({ action: "frequency", level: "adset", id: "123456", intervalDays: null, confirm: true })).toMatchObject({ intervalDays: null });
    expect(() => parseManagerAction({ action: "frequency", level: "adset", id: "123456", intervalDays: 91, maxFrequency: 2, confirm: true })).toThrow(/90/);
    expect(() => parseManagerAction({ action: "frequency", level: "ad", id: "123456", intervalDays: 7, maxFrequency: 2, confirm: true })).toThrow(/conjunto/);
  });
  it("validates a custom conversion", () => {
    expect(parseConversionInput({ name: "Pedido confirmado", url: "/pedido/confirmado", type: "PURCHASE", value: "49.9" })).toEqual({ name: "Pedido confirmado", url: "/pedido/confirmado", type: "PURCHASE", value: 49.9 });
    expect(parseConversionInput({ name: "Ok", url: "obrigado", type: "HACK" }).type).toBe("OTHER");
    expect(() => parseConversionInput({ name: "Ok", url: "<script>" })).toThrow(/endereço/);
  });
});
