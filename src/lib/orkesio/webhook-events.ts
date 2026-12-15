/**
 * Pure readers for Orkesio-format webhook bodies (`{ id, type, created_at, inbox, data }`).
 * Kept free of I/O so they are easy to test.
 */
type Json = Record<string, unknown>;

const rec = (value: unknown): Json | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null);
const str = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

export type OrkesioEnvelope = {
  id: string;
  type: string;
  createdAt: string | null;
  inboxId: string | null;
  data: Json;
};

export function readOrkesioEnvelope(body: unknown): OrkesioEnvelope | null {
  const root = rec(body);
  const id = str(root?.id);
  const type = str(root?.type);
  if (!root || !id || !type) return null;
  return { id, type, createdAt: str(root.created_at), inboxId: str(rec(root.inbox)?.id), data: rec(root.data) ?? {} };
}

export type OrkesioMessageRef = {
  messageId: string;
  chatId: string | null;
  phone: string | null;
  direction: "in" | "out" | null;
  sentBy: string | null;
  sentAt: string | null;
  isGroup: boolean;
};

export function readOrkesioMessage(data: Json): OrkesioMessageRef | null {
  const message = rec(data.message);
  const messageId = str(message?.id);
  if (!message || !messageId) return null;
  const chatId = str(message.chat_id) ?? str(rec(data.chat)?.id);
  const direction = message.direction === "in" || message.direction === "out" ? message.direction : null;
  const author = rec(message.author);
  const chatPhone = chatId?.endsWith("@s.whatsapp.net") ? chatId.split("@")[0] : null;
  return {
    messageId,
    chatId,
    phone: direction === "in" ? (str(author?.phone) ?? chatPhone) : chatPhone,
    direction,
    sentBy: str(message.sent_by),
    sentAt: str(message.sent_at),
    isGroup: Boolean(chatId?.endsWith("@g.us")) || rec(data.chat)?.type === "group",
  };
}

/** Messages the legacy webhook must also have delivered: everything incoming plus replies typed on the phone or web. */
export function needsDeliveryCheck(message: OrkesioMessageRef, eventType: string) {
  if (eventType === "message.received") return message.direction !== "out";
  if (eventType === "message.sent") return message.sentBy === "phone" || message.sentBy === "web";
  return false;
}

export type OrkesioAdReferral = {
  sourceType: string | null;
  sourceId: string | null;
  sourceUrl: string | null;
  headline: string | null;
  body: string | null;
  mediaUrl: string | null;
  ctwaClid: string | null;
};

export function readOrkesioReferral(data: Json): OrkesioAdReferral | null {
  const referral = rec(rec(data.message)?.referral);
  if (!referral) return null;
  const value = {
    sourceType: str(referral.source_type),
    sourceId: str(referral.source_id),
    sourceUrl: str(referral.source_url),
    headline: str(referral.headline)?.slice(0, 200) ?? null,
    body: str(referral.body)?.slice(0, 500) ?? null,
    mediaUrl: str(referral.media_url),
    ctwaClid: str(referral.ctwa_clid),
  };
  return value.sourceId || value.sourceUrl || value.headline || value.ctwaClid ? value : null;
}

export type OrkesioInboxStatus = {
  status: string;
  reason: string | null;
  bannedUntil: string | null;
  at: string;
};

export function readOrkesioInboxStatus(data: Json, createdAt: string | null): OrkesioInboxStatus | null {
  const status = str(data.status);
  if (!status) return null;
  return {
    status,
    reason: str(data.reason),
    bannedUntil: str(data.banned_until),
    at: createdAt ?? new Date().toISOString(),
  };
}

export type OrkesioFailedMessage = { messageId: string; error: string | null; message: string | null };

export function readOrkesioFailures(type: string, data: Json): OrkesioFailedMessage[] {
  if (type === "message.failed") {
    const message = rec(data.message);
    const id = str(message?.id);
    const error = rec(message?.error);
    return id ? [{ messageId: id, error: str(error?.error), message: str(error?.message) }] : [];
  }
  if (type === "message.status" && data.status === "failed") {
    const error = rec(data.error);
    return (Array.isArray(data.messages) ? data.messages : [])
      .map((item) => str(rec(item)?.id))
      .filter((id): id is string => Boolean(id))
      .map((messageId) => ({ messageId, error: str(error?.error), message: str(error?.message) }));
  }
  return [];
}

export const orkesioWebhookEvents = ["message.received", "message.sent", "message.failed", "inbox.status"] as const;
