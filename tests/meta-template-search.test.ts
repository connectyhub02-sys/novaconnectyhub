import { describe, expect, it } from "vitest";
import { templatesFor } from "@/lib/meta/campaign-templates";
import { searchTemplates } from "@/lib/meta/template-search";
import { pageNumbers } from "@/components/connectyhub-os/list-pages";

const soft = templatesFor("empresa_software"), find = (q: string, list = soft) => searchTemplates(list, q).items;
describe("pesquisa dos modelos", () => {
  it("encontra pela estrutura da campanha", () => {
    const cbo = find("cbo"), abo = find("ABO");
    expect(cbo.length).toBeGreaterThan(0);
    expect(cbo.every(t => t.budgetMode === "CAMPAIGN")).toBe(true);
    expect(abo.every(t => t.budgetMode !== "CAMPAIGN")).toBe(true);
    expect(cbo.length + abo.length).toBe(soft.length);
    expect(find("campanhas em CBO")).toEqual(cbo);
  });
  it("olha descrição, passo a passo, perguntas e formato, não só o título", () => {
    expect(find("planilha").length).toBeGreaterThan(0);
    expect(find("tamanho da equipe").some(t => t.destination === "LEAD_FORM")).toBe(true);
    expect(find("vídeo").filter(t => t.format === "video")).toHaveLength(soft.filter(t => t.format === "video").length);
    expect(find("teste").length).toBeGreaterThan(1);
  });
  it("entende acento, plural, palavra pela metade e sinônimo", () => {
    expect(find("DEMONSTRACOES".slice(0, 9)).length).toBeGreaterThan(0);
    expect(find("zap").length).toBeGreaterThan(5);
    expect(find("lookalike").length).toBeGreaterThan(0);
    expect(find("massa", templatesFor("pizzaria_delivery")).length).toBeGreaterThan(0);
  });
  it("traz primeiro quem tem a palavra no nome e avisa quando só achou parecidos", () => {
    expect(find("planilha")[0].name).toBe("Troque a planilha");
    const r = searchTemplates(soft, "planilha dinossauro");
    expect(r.partial).toBe(true); expect(r.items.length).toBeGreaterThan(0);
    expect(find("xyzabc")).toHaveLength(0); expect(find("  ")).toHaveLength(soft.length);
  });
  it("numera as páginas sem virar uma fila enorme", () => {
    expect(pageNumbers(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageNumbers(1, 10)).toEqual([1, 2, 3, 4, 5, 0, 10]);
    expect(pageNumbers(6, 10)).toEqual([1, 0, 5, 6, 7, 0, 10]);
    expect(pageNumbers(10, 10)).toEqual([1, 0, 6, 7, 8, 9, 10]);
  });
});
