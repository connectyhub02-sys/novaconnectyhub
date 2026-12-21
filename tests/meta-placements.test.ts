import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/meta/ads-leads-context", () => ({ adsLeadsGraph: vi.fn(), loadAdsLeadsContext: vi.fn(), metaRecord: (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v : {}, selectedMetaAsset: vi.fn() }));
vi.mock("@/lib/meta/expanded-ads", () => ({ libraryMedia: vi.fn() }));
import { buildTargeting } from "@/lib/meta/ad-structure";
import { placementSpots, placementTargeting, previewFormats, previewSpots } from "@/lib/meta/placements";
import { campaignSettings, executionSnapshot } from "@/lib/meta/campaign-policy";
import { parsePreviewInput, previewFromBody } from "@/lib/meta/ad-preview";

const fail = (m: string): never => { throw Error(m); };
const geo = { countries: ["BR"] };

describe("posicionamentos como no Gerenciador da Meta", () => {
  it("Advantage+ não envia posicionamentos: a Meta escolhe", () => {
    const t = buildTargeting(geo, { placements: { automatic: true } }, false);
    expect(t.publisher_platforms).toBeUndefined();
    expect(t.device_platforms).toBeUndefined();
  });
  it("manual envia redes, lugares, aparelho e sistema", () => {
    const t = placementTargeting({ automatic: false, positions: { instagram: ["stream", "reels"], facebook: ["marketplace"] }, devices: "mobile", os: "ios" }, fail);
    expect(t).toEqual({ publisher_platforms: ["facebook", "instagram"], facebook_positions: ["marketplace"], instagram_positions: ["stream", "reels"], device_platforms: ["mobile"], user_os: ["iOS"] });
  });
  it("Android ou iPhone exige somente celular", () => {
    expect(() => placementTargeting({ automatic: false, positions: { facebook: ["feed"] }, devices: "all", os: "android" }, fail)).toThrow(/celular/);
  });
  it("recusa lugar inexistente e lista vazia", () => {
    expect(() => placementTargeting({ automatic: false, positions: { facebook: ["inventado"] } }, fail)).toThrow(/inválido/);
    expect(() => placementTargeting({ automatic: false, positions: {} }, fail)).toThrow(/pelo menos um/);
  });
  it("a prévia mostra só os lugares escolhidos e todo formato existe na lista da Meta", () => {
    expect(previewSpots({ automatic: false, positions: { instagram: ["story"] } }).map(s => s.label)).toEqual(["Stories do Instagram"]);
    expect(previewSpots({ automatic: true })).toHaveLength(placementSpots.length);
    expect([...previewFormats]).toContain("MARKETPLACE_MOBILE");
  });
});

describe("campanha do gestor com posicionamentos", () => {
  const base = { country: "BR", ageMin: 18, ageMax: 65, days: 7, dailyBudget: 20, currency: "BRL", destination: "https://loja.exemplo.com.br/", category: "NONE" };
  const report = { campaign: { name: "C", budgetMode: "CBO", adSets: [{ name: "S" }], ads: [{ name: "A", headline: "H", primaryText: "Texto" }] } } as never;
  const assets = { accountId: "act_1", accountName: "Conta", pageId: "9", instagramId: "", media: { id: "m", url: "https://x/y.jpg", contentType: "image/jpeg" } };
  it("campanhas antigas continuam com o feed escolhido", () => {
    const s = campaignSettings({ ...base, placement: "facebook_feed" });
    expect(executionSnapshot(report, s, assets).targeting).toMatchObject({ publisher_platforms: ["facebook"], facebook_positions: ["feed"] });
  });
  it("Advantage+ funciona mesmo sem Instagram conectado", () => {
    const s = campaignSettings({ ...base, placements: { automatic: true } });
    const t = executionSnapshot(report, s, assets).targeting;
    expect(t.publisher_platforms).toBeUndefined();
  });
  it("manual só no celular Android vai para a Meta", () => {
    const s = campaignSettings({ ...base, placements: { automatic: false, positions: { facebook: ["feed", "story"] }, devices: "mobile", os: "android" } });
    expect(executionSnapshot(report, s, assets).targeting).toMatchObject({ facebook_positions: ["feed", "story"], device_platforms: ["mobile"], user_os: ["Android"] });
  });
});

describe("prévia real da Meta", () => {
  it("aceita só formatos conhecidos e exige a foto", () => {
    expect(() => parsePreviewInput({ format: "QUALQUER", mediaIds: ["a"] })).toThrow();
    expect(() => parsePreviewInput({ format: "INSTAGRAM_STORY", mediaIds: [] })).toThrow(/foto/);
    expect(parsePreviewInput({ format: "INSTAGRAM_STORY", mediaIds: ["a"], link: "http://inseguro" }).link).toBeUndefined();
  });
  it("lê o endereço da prévia devolvido pela Meta e recusa outros endereços", () => {
    const ok = previewFromBody({ data: [{ body: '<iframe src="https://www.facebook.com/ads/api/preview_iframe.php?d=1&amp;t=2" width="274" height="600"></iframe>' }] });
    expect(ok).toEqual({ src: "https://www.facebook.com/ads/api/preview_iframe.php?d=1&t=2", width: 274, height: 600 });
    expect(() => previewFromBody({ data: [{ body: '<iframe src="https://malicioso.example/x"></iframe>' }] })).toThrow();
  });
});

describe("prévia da Meta em outros domínios do Facebook", () => {
  it("aceita business.facebook.com e aspas simples", () => {
    expect(previewFromBody({ data: [{ body: "<iframe src='https://business.facebook.com/ads/api/preview_iframe.php?d=1' width='320' height='500'></iframe>" }] }).src).toContain("business.facebook.com");
  });
  it("recusa domínio parecido", () => {
    expect(() => previewFromBody({ data: [{ body: '<iframe src="https://facebook.com.evil.example/x"></iframe>' }] })).toThrow(/inesperado/);
  });
});
