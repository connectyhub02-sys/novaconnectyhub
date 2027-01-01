import { expect, it } from "vitest";
import { sanitizePaymentAuditPayload } from "../src/lib/security/payment-audit";

it("keeps the ids of WhatsApp groups and people and still removes card numbers", () => {
  const ids = { chatid: "120363025246125486@g.us", sender: "123456789012345@lid", channel: "120363144038483540@newsletter", phone: "5547988887777@s.whatsapp.net" };
  expect(sanitizePaymentAuditPayload(ids)).toEqual(ids);
  expect(sanitizePaymentAuditPayload({ text: "meu cartão 4111 1111 1111 1111" })).toEqual({ text: "meu cartão [dados de cartão removidos]" });
  expect(sanitizePaymentAuditPayload("4111111111111111@gmail.com")).toBe("[dados de cartão removidos]@gmail.com");
});
