import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { hashContacts, normalizeEmail, normalizePhone, readContacts } from "@/lib/meta/audience-file";
import { parseManagerAction } from "@/lib/meta/ads-manager-actions";

describe("customer spreadsheet", () => {
  it("normalizes phones and e-mails like Meta asks", () => {
    expect(normalizePhone("(11) 99999-0000")).toBe("5511999990000");
    expect(normalizePhone("+55 11 3333-4444")).toBe("551133334444");
    expect(normalizePhone("123")).toBe("");
    expect(normalizeEmail("  Maria@Email.COM ")).toBe("maria@email.com");
    expect(normalizeEmail("sem-arroba")).toBe("");
  });
  it("reads any column order and drops repeats and empty lines", () => {
    const r = readContacts("nome;telefone;email\nMaria;(11) 99999-0000;maria@x.com\nMaria;(11) 99999-0000;maria@x.com\n\nJoão,joao@x.com\nsó texto");
    expect(r.rows).toEqual([["5511999990000", "maria@x.com"], ["", "joao@x.com"]]);
    expect(r.skipped).toBe(2);
  });
  it("hashes with SHA-256 hex, the same as Meta's example", async () => {
    expect(await hashContacts([["15559876543", ""]])).toEqual([["1ef970831d7963307784fa8688e8fce101a15685d62aa765fed23f3a2c576a4e", ""]]);
  });
});

describe("new editing actions", () => {
  it("accepts a media swap only on ads, confirmed", () => {
    expect(parseManagerAction({ action: "media", level: "ad", id: "123456", kind: "image", mediaId: "abcdef0123456789", receipt: "r", confirm: true }))
      .toEqual({ action: "media", level: "ad", id: "123456", kind: "image", mediaId: "abcdef0123456789", receipt: "r" });
    expect(() => parseManagerAction({ action: "media", level: "adset", id: "123456", kind: "image", mediaId: "abcdef0123456789", confirm: true })).toThrow(/anúncio/);
    expect(() => parseManagerAction({ action: "media", level: "ad", id: "123456", kind: "video", mediaId: "abc", confirm: true })).toThrow(/Envie/);
    expect(() => parseManagerAction({ action: "media", level: "ad", id: "123456", kind: "image", mediaId: "abcdef0123456789" })).toThrow(/Confirme/);
  });
  it("checks goal and bid changes", () => {
    expect(parseManagerAction({ action: "delivery", level: "adset", id: "123456", goal: "LINK_CLICKS", confirm: true })).toMatchObject({ goal: "LINK_CLICKS", bidAmount: null });
    expect(parseManagerAction({ action: "delivery", level: "campaign", id: "123456", bidStrategy: "COST_CAP", bidAmount: 12.5, confirm: true })).toMatchObject({ bidStrategy: "COST_CAP", bidAmount: 12.5 });
    expect(() => parseManagerAction({ action: "delivery", level: "adset", id: "123456", bidStrategy: "COST_CAP", confirm: true })).toThrow(/valor/);
    expect(() => parseManagerAction({ action: "delivery", level: "adset", id: "123456", bidStrategy: "MAGIC", confirm: true })).toThrow(/inválida/);
    expect(() => parseManagerAction({ action: "delivery", level: "ad", id: "123456", goal: "REACH", confirm: true })).toThrow(/conjunto/);
    expect(() => parseManagerAction({ action: "delivery", level: "adset", id: "123456", confirm: true })).toThrow(/Nada/);
  });
});
