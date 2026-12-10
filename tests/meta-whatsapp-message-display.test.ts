import { expect, it } from "vitest";
import { inlineMediaType, mediaPlaceholder, templateDisplay, templateSentMediaIds, whatsappFormat } from "../src/lib/meta/whatsapp-message-display";

const carousel = {
  templatePreview: [
    { type: "BODY", text: "Olá, {{1}} ! Tudo bem?\n*Novidade* para você." },
    { type: "CAROUSEL", cards: [1, 2, 3].map(() => ({ components: [
      { type: "HEADER", format: "IMAGE" },
      { type: "BODY", text: "Cobertura Bombinhas" },
      { type: "BUTTONS", buttons: [{ type: "URL", text: "Ver imóvel", url: "https://x/{{1}}" }] },
    ] })) },
  ],
  template: { name: "t", language: { code: "pt_BR" }, components: [
    { type: "body", parameters: [{ type: "text", text: "VILMA" }] },
    { type: "carousel", cards: [11, 12, 13].map((id, card_index) => ({ card_index, components: [{ type: "header", parameters: [{ type: "image", image: { id: String(id) + "00000" } }] }] })) },
  ] },
};

it("rebuilds a sent carousel as one body bubble plus image cards instead of repeated text", () => {
  const d = templateDisplay(carousel)!;
  expect(d.body).toBe("Olá, VILMA ! Tudo bem?\n*Novidade* para você.");
  expect(d.cards).toHaveLength(3);
  expect(d.cards.map((c) => c.image)).toEqual([0, 1, 2]);
  expect(d.cards[0]).toMatchObject({ body: "Cobertura Bombinhas", buttons: [{ type: "URL", text: "Ver imóvel" }] });
  expect(templateSentMediaIds(carousel)).toEqual(["1100000", "1200000", "1300000"]);
});

it("prefers the body stored at send time and numbers header images before cards", () => {
  const d = templateDisplay({
    templatePreview: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "Oi {{1}}" }, { type: "FOOTER", text: "Responda SAIR" }, { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Quero" }] }],
    templateRender: { body: "Oi Ana", images: ["a"] },
  })!;
  expect(d).toMatchObject({ header: { kind: "image", image: 0 }, body: "Oi Ana", footer: "Responda SAIR", buttons: [{ type: "QUICK_REPLY", text: "Quero" }], imageCount: 1 });
  expect(templateDisplay({}, "x")).toBeNull();
});

it("applies WhatsApp formatting, including doubled markers", () => {
  expect(whatsappFormat("Aqui é o *Ivan* e _CRECI_ ~velho~ ```cod```")).toEqual([
    { text: "Aqui é o " }, { text: "Ivan", bold: true }, { text: " e " }, { text: "CRECI", italic: true },
    { text: " " }, { text: "velho", strike: true }, { text: " " }, { text: "cod", mono: true },
  ]);
  expect(whatsappFormat("**Estou com um novo número.**")).toEqual([{ text: "Estou com um novo número.", bold: true }]);
  expect(whatsappFormat("_Ivan - CRECI 36681/SC._")).toEqual([{ text: "Ivan - CRECI 36681/SC.", italic: true }]);
  expect(whatsappFormat("2 * 3 * 4 e email_a_b")).toEqual([{ text: "2 * 3 * 4 e email_a_b" }]);
});

it("plays only passive media types inline and hides stored placeholders", () => {
  expect(inlineMediaType("audio", "audio/ogg; codecs=opus")).toBe("audio/ogg");
  expect(inlineMediaType("image", "image/svg+xml")).toBeNull();
  expect(inlineMediaType("video", "text/html")).toBeNull();
  expect(mediaPlaceholder("[audio: enviado pelo app WhatsApp Business]")).toBe(true);
  expect(mediaPlaceholder("Bom dia")).toBe(false);
});
