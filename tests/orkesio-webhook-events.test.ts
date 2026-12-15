import { describe, expect, it } from "vitest";
import { needsDeliveryCheck, readOrkesioEnvelope, readOrkesioFailures, readOrkesioInboxStatus, readOrkesioMessage, readOrkesioReferral } from "@/lib/orkesio/webhook-events";

const inbox = { id: "r0269625d29bfbd", name: "loja", phone: "5511888888888", channel: "whatsapp_web" };

describe("eventos do webhook Orkesio", () => {
  it("lê mensagem recebida com anúncio", () => {
    const env = readOrkesioEnvelope({ id: "evt_1", type: "message.received", created_at: "2026-10-17T12:00:00.000Z", inbox, data: {
      message: { id: "3EB0", chat_id: "5511999999999@s.whatsapp.net", author: { phone: "5511999999999" }, direction: "in", sent_at: "2026-10-17T12:00:00.000Z",
        referral: { source_type: "ad", source_id: "1202", source_url: "https://fb.me/x", headline: "Promoção", ctwa_clid: "ARA" } },
      chat: { id: "5511999999999@s.whatsapp.net", type: "direct" } } });
    expect(env?.inboxId).toBe("r0269625d29bfbd");
    const msg = readOrkesioMessage(env!.data)!;
    expect(msg).toMatchObject({ messageId: "3EB0", phone: "5511999999999", direction: "in", isGroup: false });
    expect(needsDeliveryCheck(msg, "message.received")).toBe(true);
    expect(readOrkesioReferral(env!.data)).toMatchObject({ sourceId: "1202", headline: "Promoção", ctwaClid: "ARA" });
  });

  it("confere só as respostas digitadas no celular, não as da API", () => {
    const api = readOrkesioMessage({ message: { id: "a", chat_id: "5511@s.whatsapp.net", direction: "out", sent_by: "api" } })!;
    const phone = readOrkesioMessage({ message: { id: "b", chat_id: "5511@s.whatsapp.net", direction: "out", sent_by: "phone" } })!;
    expect(needsDeliveryCheck(api, "message.sent")).toBe(false);
    expect(needsDeliveryCheck(phone, "message.sent")).toBe(true);
  });

  it("lê banimento e falhas", () => {
    expect(readOrkesioInboxStatus({ status: "disconnected", reason: "banned", banned_until: "2026-12-20T00:00:00Z" }, null)).toMatchObject({ reason: "banned", bannedUntil: "2026-12-20T00:00:00Z" });
    expect(readOrkesioFailures("message.status", { status: "failed", error: { error: "expired" }, messages: [{ id: "x" }, { id: "y" }] })).toHaveLength(2);
    expect(readOrkesioFailures("message.status", { status: "read", messages: [{ id: "x" }] })).toHaveLength(0);
    expect(readOrkesioEnvelope({ type: "x" })).toBeNull();
  });
});
