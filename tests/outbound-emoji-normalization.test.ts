import { describe, expect, it } from "vitest";
import { applyTextEmojiPreference, normalizeOutboundEmojis } from "@/lib/whatsapp/conversation-style";

describe("emojis dos agentes", () => {
  it("troca emoji novo demais por um compatível", () => {
    expect(normalizeOutboundEmojis("Obrigada 🫶")).toBe("Obrigada ❤️");
    expect(normalizeOutboundEmojis("Que fofo 🥹")).toBe("Que fofo 😊");
    expect(normalizeOutboundEmojis("Fechado 🫰🏽")).toBe("Fechado 👌");
  });

  it("acrescenta o marcador de cor só onde falta", () => {
    expect(normalizeOutboundEmojis("Oi ☺")).toBe("Oi ☺\uFE0F");
    expect(normalizeOutboundEmojis("Amei ❤")).toBe("Amei ❤\uFE0F");
    expect(normalizeOutboundEmojis("Amei ❤️")).toBe("Amei ❤️");
    expect(normalizeOutboundEmojis("Tudo certo 👍🏽 😊")).toBe("Tudo certo 👍🏽 😊");
    expect(normalizeOutboundEmojis("Pedido 123 #4 © ConnectyHub™")).toBe("Pedido 123 #4 © ConnectyHub™");
    expect(normalizeOutboundEmojis("👨‍👩‍👧")).toBe("👨‍👩‍👧");
  });

  it("sem emojis, remove tudo como antes", () => {
    expect(applyTextEmojiPreference("Oi 😊 ☺", { textEmojis: false })).toBe("Oi");
    expect(applyTextEmojiPreference("Oi ☺", { textEmojis: true })).toBe("Oi ☺\uFE0F");
  });
});
