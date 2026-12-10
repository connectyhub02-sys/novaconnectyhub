import { describe, expect, it } from "vitest";
import { storefrontProDemoConfig } from "@/lib/storefront-pro/demo-config";
import { normalizeStorefrontProConfig } from "@/lib/storefront-pro/normalize";

describe("normalizeStorefrontProConfig", () => {
  it("mantém as alterações feitas no editor", () => {
    const input = JSON.parse(JSON.stringify(storefrontProDemoConfig));
    input.sections[0].slides[0].title = "Mudou";
    input.sections[2].enabled = false;
    input.footer.contacts[1].hidden = true;
    const out = normalizeStorefrontProConfig(input);
    expect(out.sections[0].type).toBe("hero");
    expect((out.sections[0] as { slides: Array<{ title: string }> }).slides[0].title).toBe("Mudou");
    expect(out.sections[2].enabled).toBe(false);
    expect(out.footer.contacts[1].hidden).toBe(true);
  });

  it("descarta links, imagens e cores perigosos", () => {
    const input = JSON.parse(JSON.stringify(storefrontProDemoConfig));
    input.menu[0].href = "javascript:alert(1)";
    input.logoImage = "javascript:alert(1)";
    input.theme.primary = "red;background:url(x)";
    input.theme.pageBackgroundImage = 'https://x.com/a.png") ; color:red';
    input.sections[0].slides[0].image = "data:text/html,oi";
    input.footer.socials[0].url = "https://instagram.com/loja";
    input["__proto__"] = { polluted: true };
    input.sections.push({ type: "script", id: "x" });
    const out = normalizeStorefrontProConfig(input);
    expect(out.menu[0].href).toBe("#");
    expect(out.logoImage).toBeNull();
    expect(out.theme.primary).toBe(storefrontProDemoConfig.theme.primary);
    expect(out.theme.pageBackgroundImage).toBeNull();
    expect((out.sections[0] as { slides: Array<{ image: string | null }> }).slides[0].image).toBeNull();
    expect(out.footer.socials[0].url).toBe("https://instagram.com/loja");
    expect(out.sections.some((s) => (s.type as string) === "script")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("completa campos que faltam com o modelo padrão", () => {
    const out = normalizeStorefrontProConfig({ storeName: "Loja X", footer: { contacts: [] } });
    expect(out.storeName).toBe("Loja X");
    expect(out.footer.contacts).toEqual([]);
    expect(out.footer.columns.length).toBeGreaterThan(0);
    expect(out.pages.catalog.pageSize).toBe(storefrontProDemoConfig.pages.catalog.pageSize);
    expect(out.sections.length).toBe(storefrontProDemoConfig.sections.length);
  });

  it("mantém textos de vantagens que usam a chave text", () => {
    const out = normalizeStorefrontProConfig(JSON.parse(JSON.stringify(storefrontProDemoConfig)));
    const features = out.sections.find((s) => s.type === "features") as { items: Array<{ text: string }> };
    expect(features.items[0].text).toBe("Postagem em até 24h úteis");
  });
});
