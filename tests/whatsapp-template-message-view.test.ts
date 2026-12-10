import { createCipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { templateMessageView, templatePartMedia } from "../src/lib/whatsapp/template-message-view";
import { decryptWhatsappMedia, whatsappMediaCdnUrl } from "../src/lib/whatsapp/media-decrypt";

const image = (n: number) => ({ ImageMessage: { URL: `https://mmg.whatsapp.net/v/t62/${n}.enc?x=1`, directPath: `/v/t62/${n}.enc?x=1`, mediaKey: Buffer.alloc(32, n).toString("base64"), mimetype: "image/jpeg", width: 1080, height: 1350, JPEGThumbnail: "/9j/4AAQSkZJRgABAQAAAQABAAD" } });
const unnamed = [{ name: null, buttonParamsJSON: null }, { name: null, buttonParamsJSON: null }];
const carousel = { templateID: "1", Format: { InteractiveMessageTemplate: { body: { text: "Olá *Vilma*" }, header: { Media: null, title: "" }, InteractiveMessage: { CarouselMessage: { cards: [1, 2].map(n => ({ body: { text: `Cobertura ${n}` }, header: { Media: image(n) }, InteractiveMessage: { NativeFlowMessage: { buttons: unnamed } } })) } } } } };

it("rebuilds a carousel with thumbnails, card parts and the official button labels", () => {
  const view = templateMessageView(carousel, { buttons: [], cards: [["Quero conhecer", "Sair da lista"], ["Quero conhecer", "Sair da lista"]] })!;
  expect(view.body).toBe("Olá *Vilma*");
  expect(view.cards).toHaveLength(2);
  expect(view.cards[1].media).toMatchObject({ kind: "image", part: "card:2", width: 1080 });
  expect(view.cards[0].media?.thumbnail).toMatch(/^data:image\/jpeg;base64,/);
  expect(view.cards[0].buttons.map(b => b.text)).toEqual(["Quero conhecer", "Sair da lista"]);
  expect(templateMessageView(carousel)!.cards[0].buttons).toEqual([]);
  expect(templatePartMedia(carousel, "card:2")?.media.mediaKey).toBe(Buffer.alloc(32, 2).toString("base64"));
  expect(templatePartMedia(carousel, "card:9")).toBeNull();
  expect(templatePartMedia(carousel, "header")).toBeNull();
});

it("reads hydrated templates and named native flow buttons", () => {
  const hydrated = templateMessageView({ hydratedTemplate: { Title: image(3), hydratedContentText: "Plano anual", hydratedFooterText: "Digite sair", hydratedButtons: [{ index: 0, HydratedButton: { QuickReplyButton: { displayText: "Quero começar" } } }] } })!;
  expect(hydrated).toMatchObject({ body: "Plano anual", footer: "Digite sair", header: { kind: "image", part: "header" }, buttons: [{ text: "Quero começar", kind: "reply" }] });
  const native = templateMessageView({ Format: { InteractiveMessageTemplate: { body: { text: "Oi" }, InteractiveMessage: { NativeFlowMessage: { buttons: [{ name: "cta_url", buttonParamsJSON: JSON.stringify({ display_text: "Acessar", url: "https://x" }) }] } } } } })!;
  expect(native.buttons).toEqual([{ text: "Acessar", kind: "url" }]);
  expect(templateMessageView({ text: "x" })).toBeNull();
});

it("decrypts WhatsApp media only with a matching MAC and only from WhatsApp's CDN", () => {
  const key = randomBytes(32), plain = Buffer.from("jpeg bytes ".repeat(20));
  const expanded = Buffer.from(hkdfSync("sha256", key, Buffer.alloc(32), "WhatsApp Image Keys", 112));
  const iv = expanded.subarray(0, 16), cipher = createCipheriv("aes-256-cbc", expanded.subarray(16, 48), iv);
  const file = Buffer.concat([cipher.update(plain), cipher.final()]);
  const mac = createHmac("sha256", expanded.subarray(48, 80)).update(iv).update(file).digest().subarray(0, 10);
  expect(decryptWhatsappMedia(Buffer.concat([file, mac]), key.toString("base64"), "image").equals(plain)).toBe(true);
  expect(() => decryptWhatsappMedia(Buffer.concat([file, Buffer.alloc(10)]), key.toString("base64"), "image")).toThrow();
  expect(whatsappMediaCdnUrl({ directPath: "/v/t62/a.enc?x=1" })).toBe("https://mmg.whatsapp.net/v/t62/a.enc?x=1");
  expect(whatsappMediaCdnUrl({ URL: "https://evil.example/v/a.enc" })).toBeNull();
  expect(whatsappMediaCdnUrl({ URL: "http://mmg.whatsapp.net/v/a.enc" })).toBeNull();
  expect(whatsappMediaCdnUrl({ directPath: "/v/../x" })).toBeNull();
});

it("keeps WhatsApp media addresses intact while still removing card numbers", async () => {
  const { sanitizePaymentAuditPayload } = await import("../src/lib/security/payment-audit");
  const url = "https://mmg.whatsapp.net/v/t62.7118-24/809118122_1234567890123456_6543210987654321_n.enc?ccb=11-4&oe=6B41";
  const out = sanitizePaymentAuditPayload({ URL: url, directPath: "/v/t62.7118-24/809118122_1234567890123456_n.enc", text: "cartão 4111 1111 1111 1111", fake: "https://evil.example/4111111111111111", spaced: `${url} 4111111111111111` }) as Record<string, string>;
  expect(out.URL).toBe(url);
  expect(out.directPath).toContain("1234567890123456");
  expect(out.text).not.toContain("4111");
  expect(out.fake).not.toContain("4111111111111111");
  expect(out.spaced).not.toContain("4111111111111111");
});
