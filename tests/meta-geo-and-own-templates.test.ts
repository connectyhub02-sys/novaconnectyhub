import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ upload: vi.fn(), run: vi.fn(), access: vi.fn(), posts: vi.fn(), manager: vi.fn() }));
vi.mock("@/lib/meta/organic-publishing", async original => ({ ...(await original<object>()), uploadClientMetaOrganicMedia: m.upload }));
vi.mock("@/lib/meta/ads-manager-access", () => ({ requireAdsManager: m.manager }));
vi.mock("@/lib/meta/inbox-content", () => ({ loadInboxContext: async () => ({}), readInboxPosts: m.posts, readInboxPost: vi.fn() }));
import { readFileSync } from "node:fs";
import { buildTargeting } from "@/lib/meta/ad-structure";
import { whatsappButton } from "@/lib/meta/ad-options";
import { cleanGeoItems, describeGeo, geoAudience, geoProblem, parseZips, type GeoItem } from "@/lib/meta/geo-targets";
import { cleanCampaignTemplate } from "@/lib/meta/saved-campaign-templates";
import { adImagePrompt, parseAdImageBrief } from "@/lib/meta/ai-ad-image";
import { parseAnswer } from "@/lib/meta/ai-templates";
import { GET as gallery } from "@/app/api/dashboard/meta-ads-gallery/route";

const pin: GeoItem = { kind: "pin", key: "a", name: "Pizzaria", region: "RN", radiusKm: 10, lat: -5.79, lng: -35.2 };
const city: GeoItem = { kind: "city", key: "123", name: "Natal", region: "RN", radiusKm: null };
const zip: GeoItem = { kind: "zip", key: "88330", name: "Balneário Camboriú", region: "SC", radiusKm: null };

describe("onde anunciar", () => {
  it("lê uma lista de CEPs em qualquer formato", () => {
    expect(parseZips("88330-786; 88330100\n88.331-000, 123")).toEqual({ areas: ["88330", "88331"], invalid: ["123"] });
  });
  it("monta pontos, cidades, CEPs e exclusões no formato da Meta, sem o país inteiro", () => {
    const t = buildTargeting({ countries: ["BR"] }, geoAudience([pin, city, zip, { ...city, key: "9", exclude: true }], false), false);
    expect(t.geo_locations).toEqual({ custom_locations: [{ latitude: -5.79, longitude: -35.2, radius: 10, distance_unit: "kilometer" }], cities: [{ key: "123" }], zips: [{ key: "BR:88330" }] });
    expect(t.excluded_geo_locations).toEqual({ cities: [{ key: "9" }] });
  });
  it("categoria especial amplia o raio e recusa CEP e exclusões", () => {
    const t = buildTargeting({ countries: ["BR"] }, geoAudience([pin, city], true), true);
    expect(t.geo_locations).toMatchObject({ custom_locations: [{ radius: 25 }], cities: [{ key: "123", radius: 25 }] });
    expect(geoProblem([zip], true)).toMatch(/CEP/);
    expect(geoProblem([{ ...city, exclude: true }], false)).toMatch(/Inclua/);
    expect(() => buildTargeting({ countries: ["BR"] }, { cities: [{ key: "1" }], excluded: { cities: [{ key: "2" }] } }, true)).toThrow(/excluir/);
  });
  it("descarta itens inválidos e descreve em palavras simples", () => {
    expect(cleanGeoItems([pin, pin, { kind: "pin", key: "x" }, { kind: "city", key: "abc" }, { kind: "city", key: "5", radiusKm: 3 }])).toMatchObject([{ kind: "pin" }, { kind: "city", radiusKm: 17 }]);
    expect(describeGeo([pin, city, { ...zip, exclude: true }])).toBe("Pizzaria + 10 km, Natal. Menos: CEP 88330 (Balneário Camboriú)");
  });
});

describe("botão do WhatsApp", () => {
  it("não leva link: a Meta recusa o anúncio em vídeo com ele", () => {
    expect(whatsappButton()).toEqual({ type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } });
    for (const file of ["ad-preview", "campaign-execution", "expanded-ads"]) {
      const code = readFileSync(`src/lib/meta/${file}.ts`, "utf8");
      expect(code).toContain("whatsappButton()");
      expect(code).not.toMatch(/app_destination:\s*"WHATSAPP"/);
    }
  });
});

describe("modelos da empresa", () => {
  const base = { name: "Pizza de terça", message: "Peça a sua pizza hoje pelo WhatsApp.", headline: "Peça agora", destination: "WHATSAPP", radiusKm: 10 };
  it("completa objetivo e botão e limita valores", () => {
    expect(cleanCampaignTemplate({ ...base, budget: 99999, days: 1 })).toMatchObject({ objective: "OUTCOME_ENGAGEMENT", cta: "WHATSAPP_MESSAGE", budget: 1000, days: 3, scope: "local", radiusKm: 10, format: "image" });
    expect(cleanCampaignTemplate({ ...base, destination: "LEAD_FORM", custom: [{ label: "Quando?", options: ["Hoje", ""] }] })).toMatchObject({ objective: "OUTCOME_LEADS", questions: ["FULL_NAME", "PHONE"], custom: [{ label: "Quando?", options: ["Hoje"] }] });
    expect(cleanCampaignTemplate({ ...base, destination: "STORE", objective: "OUTCOME_TRAFFIC" })).toMatchObject({ objective: "OUTCOME_TRAFFIC", cta: "LEARN_MORE" });
  });
  it("imóveis ficam sem idade e com 25 km ou mais", () => {
    const t = cleanCampaignTemplate({ ...base, category: "HOUSING", ageMin: 30 });
    expect(t).toMatchObject({ category: "HOUSING", radiusKm: 25 }); expect(t.ageMin).toBeUndefined();
  });
  it("recusa texto vazio e resposta incompleta da IA", () => {
    expect(() => cleanCampaignTemplate({ ...base, message: "" })).toThrow(/texto/);
    expect(parseAnswer({ candidates: [{ content: { parts: [{ thought: true, text: "x" }, { text: "{\"a\":1}" }] } }] })).toEqual({ a: 1 });
    expect(() => parseAnswer({ candidates: [{ content: { parts: [{ text: "{" }] } }] })).toThrow(/incompleto/);
  });
});

describe("imagem com IA", () => {
  it("exige descrição ou referência e limita a 4 imagens", () => {
    expect(() => parseAdImageBrief({ prompt: "pizza" })).toThrow(/Descreva/);
    expect(() => parseAdImageBrief({ uploads: ["AAAA", "AAAA", "AAAA", "AAAA", "AAAA"] })).toThrow(/até 4/);
    expect(() => parseAdImageBrief({ uploads: ["https://site.com/a.jpg"] })).toThrow(/inválida/);
    expect(parseAdImageBrief({ uploads: ["AAAA"], format: "story" })).toMatchObject({ format: "story", uploads: ["AAAA"] });
  });
  it("pede fidelidade ao produto e só escreve a frase escolhida", () => {
    const company = { name: "Pizza Natal", niche: "Pizzaria", products: [{ title: "Calabresa" }] };
    expect(adImagePrompt(parseAdImageBrief({ uploads: ["AAAA"], phrase: "Peça já" }), company, 1)).toMatch(/Preserve fielmente[\s\S]*"Peça já"/);
    expect(adImagePrompt(parseAdImageBrief({ prompt: "pizza no forno" }), company, 0)).toMatch(/Não escreva nenhum texto/);
  });
});

describe("conteúdos da empresa", () => {
  const post = (id: string, caption: string, type = "image", n = 1) => ({ id, caption, timestamp: "", media: Array.from({ length: n }, () => ({ type, url: "u" })) });
  beforeEach(() => { m.posts.mockReset(); m.manager.mockResolvedValue({ client: {}, organizationId: "o" }); });
  const read = async (q: string) => (await gallery(new Request(`https://x.com/api?${q}`))).json();
  it("procura sozinho nas páginas seguintes pelo formato e pela legenda, sem ligar para acentos", async () => {
    m.posts.mockResolvedValueOnce({ posts: [post("1", "Pizza"), post("2", "Promoção", "video")], after: "p2" }).mockResolvedValueOnce({ posts: [post("3", "PROMOCAO de pizza"), post("4", "Promoção", "image", 3)], after: "" });
    const d = await read("source=instagram&kind=image&q=promoção");
    expect(d).toMatchObject({ posts: [{ id: "3" }], after: null, scanned: 4 });
    expect(m.posts).toHaveBeenCalledTimes(2);
  });
  it("para depois de 3 páginas e diz de onde continuar", async () => {
    m.posts.mockResolvedValue({ posts: [post("1", "Pizza")], after: "mais" });
    expect(await read("source=facebook&kind=video")).toMatchObject({ posts: [], after: "mais", scanned: 3 });
    expect(m.posts).toHaveBeenCalledTimes(3);
  });
});
