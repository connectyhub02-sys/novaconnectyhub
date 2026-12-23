import { describe, expect, it } from "vitest";
import { readCompetitorReport, verifiedSite } from "@/lib/meta/competitor-report";
import { adLibraryUrl, interestSubjects, sameSubject } from "@/lib/meta/niche-model";
import { competitorPrompt, parseTrendBrief, searchTool } from "@/lib/meta/trend-policy";
import { activityPresets } from "@/lib/whatsapp/activity-presets";

const tagged = `RESUMO: O mercado vende rapidez. [1]
EMPRESA: Zaia
SITE: zaia.app [1]
INSTAGRAM: @zaia.app
O QUE VENDE: Agentes de atendimento [1] [2].
PREÇO: não informado
OFERTA: "Teste grátis por 7 dias" [1]
BRECHA: Não mostra preço no site.
EMPRESA: GPT Maker
SITE: gptmaker.ai
O QUE VENDE: Criação de agentes sem código.
PADRÃO: Todas prometem atender 24 horas.
IDEIA: Mostre o preço | Anuncie o valor na primeira linha.
LIMITE: Não vimos os anúncios.`;
const older = `**Pré-Análise de Concorrentes: Software**

**Limitações metodológicas:** Só páginas públicas [1].

---

### Concorrentes Reais Encontrados

1. **Zaia**
* **Site / Perfil:** zaia.app [4]
* **O que oferece:** Plataforma de agentes [4].

2. **VersyAI**
* **Site / Perfil:** versyai.com [1]
* **Ofertas e CTAs visíveis:** "Ver demonstração" [1].

---

### Padrões Comuns do Nicho

* **Promessas repetitivas:** Quase todos destacam 24/7 [6].

### 3 Ideias Concretas de Diferenciação em Anúncios

1. **Anti-alucinação:** Mostre telas reais.
2. **Teste na hora:** Convide a testar.`;

describe("competitor report", () => {
  it("reads the labelled answer into cards and skips missing facts", () => {
    const r = readCompetitorReport(tagged)!;
    expect(r.rivals.map(x => x.name)).toEqual(["Zaia", "GPT Maker"]);
    expect(r.rivals[0]).toMatchObject({ site: "zaia.app", instagram: "zaia.app" });
    expect(r.rivals[0].facts.map(f => f.label)).toEqual(["O que vende", "Oferta e chamada", "Brecha para você"]);
    expect(r.rivals[0].facts[0].value).toEqual({ text: "Agentes de atendimento.", refs: [1, 2] });
    expect(r.ideas).toEqual([{ title: "Mostre o preço", how: { text: "Anuncie o valor na primeira linha.", refs: [] } }]);
    expect([r.summary.length, r.patterns.length, r.limits.length]).toEqual([1, 1, 1]);
  });
  it("also reads analyses made before the new format", () => {
    const r = readCompetitorReport(older)!;
    expect(r.rivals.map(x => [x.name, x.site, x.facts.length])).toEqual([["Zaia", "zaia.app", 1], ["VersyAI", "versyai.com", 1]]);
    expect(r.ideas.map(i => i.title)).toEqual(["Anti-alucinação", "Teste na hora"]);
    expect(r.summary).toEqual([]);
    expect(r.patterns).toHaveLength(1);
    expect(r.limits[0].text).toBe("Só páginas públicas.");
    expect(readCompetitorReport("Não encontrei nada.")).toBeNull();
  });
  it("links only sites Google returned as sources", () => {
    const s = [{ title: "zaia.app", url: "https://x.test" }];
    expect(verifiedSite("www.zaia.app", s)).toBe("https://www.zaia.app");
    expect(verifiedSite("inventado.com", s)).toBeNull();
  });
});
describe("competitor filters", () => {
  it("keeps valid filters, drops unknown ones and sends the period to Google", () => {
    const b = parseTrendBrief({ niche: "Agente de IA", country: "Brasil", platform: "Todos os canais", kind: "competitors", period: "quarter", profile: "x", focus: ["offers", "y"], count: 8, only: "", exclude: "Zaia" });
    expect(b).toEqual({ niche: "Agente de IA", country: "Brasil", platform: "Todos os canais", kind: "competitors", period: "quarter", focus: ["offers"], count: 8, exclude: "Zaia" });
    expect(searchTool(b, new Date("2026-12-23T00:00:00Z")).google_search).toEqual({ timeRangeFilter: { startTime: "2026-09-24T00:00:00.000Z", endTime: "2026-12-23T00:00:00.000Z" } });
    expect(searchTool({ niche: "x", country: "Brasil", platform: "Instagram" })).toEqual({ google_search: {} });
    const p = competitorPrompt(b, "2026-12-23");
    expect(p).toContain("até 8 empresas"); expect(p).toContain('Não inclua: "Zaia"'); expect(p.split("\n").length).toBeGreaterThan(12);
    expect(() => parseTrendBrief({ niche: "Academias", country: "Brasil", platform: "Todos os canais" })).toThrow();
  });
});
describe("audience subjects and library", () => {
  it("has subjects for every activity", () => {
    for (const key of Object.keys(activityPresets).filter(k => k !== "generic_sales")) expect(interestSubjects("x", key).length, key).toBeGreaterThan(1);
    expect(interestSubjects("agentes de IA")).toContain("Inteligência artificial");
    expect(interestSubjects("pescaria")).toEqual(["pescaria"]);
  });
  it("rejects loose matches from Meta", () => {
    expect(sameSubject("Lei", "Leitura")).toBe(false);
    expect(sameSubject("Pizza", "Pizza (comidas e bebidas)")).toBe(true);
  });
  it("builds the filtered library address", () => {
    const u = new URL(adLibraryUrl("agente de IA", "BR", { media: "video", place: "instagram", exact: true })).searchParams;
    expect([u.get("media_type"), u.get("publisher_platforms[0]"), u.get("search_type"), u.get("sort_data[mode]")]).toEqual(["video", "instagram", "keyword_exact_phrase", "total_impressions"]);
  });
});
