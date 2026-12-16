import { createHash } from "node:crypto";

/** Event names accepted by the Conversions API for Business Messaging (Meta docs, Graph v27.0). */
export const whatsappConversionEvents = [
  "Purchase", "LeadSubmitted", "InitiateCheckout", "AddToCart", "ViewContent", "OrderCreated", "OrderShipped",
  "OrderDelivered", "OrderCanceled", "OrderReturned", "CartAbandoned", "QualifiedLead", "RatingProvided", "ReviewProvided",
] as const;
export type WhatsAppConversionEvent = (typeof whatsappConversionEvents)[number];

/** Meta attributes business messaging conversions to ad interactions of the last seven days. */
export const whatsappAttributionWindowSeconds = 7 * 86400;
export const whatsappConversionPartnerAgent = "connectyhub";

export type WhatsAppConversionInput = {
  eventName: WhatsAppConversionEvent;
  eventId: string;
  eventTime: number;
  customData: { value?: number; currency?: string; order_id?: string };
};

type Raw = Record<string, unknown>;
const asRecord = (value: unknown): Raw => (value && typeof value === "object" && !Array.isArray(value) ? value as Raw : {});

/** Validates a conversion before it is stored; throws with a message safe to show to the API client. */
export function parseWhatsAppConversion(body: unknown, now = Date.now()): WhatsAppConversionInput {
  const input = asRecord(body);
  const eventName = input.event_name;
  if (typeof eventName !== "string" || !(whatsappConversionEvents as readonly string[]).includes(eventName)) {
    throw new Error(`event_name inválido. Use um destes: ${whatsappConversionEvents.join(", ")}.`);
  }
  const eventId = input.event_id;
  if (typeof eventId !== "string" || !/^[A-Za-z0-9_.:-]{1,120}$/.test(eventId)) {
    throw new Error("event_id obrigatório: até 120 letras, números, ponto, dois-pontos, traço ou sublinhado. Use o mesmo valor ao reenviar o mesmo evento.");
  }
  const nowSeconds = Math.floor(now / 1000);
  const eventTime = input.event_time === undefined ? nowSeconds : input.event_time;
  if (typeof eventTime !== "number" || !Number.isInteger(eventTime) || eventTime > nowSeconds + 60 || eventTime < nowSeconds - whatsappAttributionWindowSeconds) {
    throw new Error("event_time deve ser um horário Unix em segundos dos últimos 7 dias.");
  }
  const custom = asRecord(input.custom_data);
  const customData: WhatsAppConversionInput["customData"] = {};
  if (custom.value !== undefined) {
    if (typeof custom.value !== "number" || !Number.isFinite(custom.value) || custom.value < 0 || custom.value > 100_000_000) throw new Error("custom_data.value deve ser um número entre 0 e 100.000.000.");
    customData.value = Math.round(custom.value * 100) / 100;
  }
  if (custom.currency !== undefined) {
    if (typeof custom.currency !== "string" || !/^[A-Za-z]{3}$/.test(custom.currency)) throw new Error("custom_data.currency deve ter 3 letras, por exemplo BRL.");
    customData.currency = custom.currency.toUpperCase();
  }
  if (custom.order_id !== undefined) {
    if (typeof custom.order_id !== "string" || !/^[A-Za-z0-9_.:-]{1,120}$/.test(custom.order_id)) throw new Error("custom_data.order_id inválido.");
    customData.order_id = custom.order_id;
  }
  if (eventName === "Purchase" && (!customData.value || !customData.currency)) {
    throw new Error("Purchase exige custom_data.value maior que zero e custom_data.currency.");
  }
  if ((customData.value === undefined) !== (customData.currency === undefined) && eventName !== "Purchase") {
    throw new Error("Envie custom_data.value e custom_data.currency juntos.");
  }
  return { eventName: eventName as WhatsAppConversionEvent, eventId, eventTime, customData };
}

/** Meta matches phone numbers hashed with SHA-256 over digits only, country code included. */
export function whatsappPhoneHash(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) throw new Error("Telefone inválido para medição.");
  return createHash("sha256").update(digits).digest("hex");
}

export type AdClick = { ctwa_clid: string; clicked_at: string };

/** Latest ad click before the event and inside the attribution window; later clicks cannot cause it. */
export function pickAttributedClick(clicks: readonly AdClick[], eventTime: number) {
  let best: AdClick | null = null;
  for (const click of clicks) {
    const at = Math.floor(Date.parse(click.clicked_at) / 1000);
    if (!Number.isFinite(at) || at > eventTime || eventTime - at > whatsappAttributionWindowSeconds) continue;
    if (!best || at > Math.floor(Date.parse(best.clicked_at) / 1000)) best = click;
  }
  return best;
}

/** Click-to-WhatsApp referral carried by an inbound Cloud API message, if any. */
export function readAdReferral(message: unknown) {
  const referral = asRecord(asRecord(message).referral);
  const text = (value: unknown, max: number) => (typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null);
  const ctwaClid = text(referral.ctwa_clid, 500);
  if (!ctwaClid) return null;
  return {
    ctwa_clid: ctwaClid,
    source_id: text(referral.source_id, 100),
    source_type: text(referral.source_type, 40),
    source_url: text(referral.source_url, 1000),
    headline: text(referral.headline, 300),
  };
}

/** Event object for POST /{dataset_id}/events. The click ID wins; otherwise the hashed phone path. */
export function buildWhatsAppConversionEvent(row: {
  event_name: string; event_time: number; waba_id: string; phone_number_id: string;
  ctwa_clid: string | null; phone_hash: string | null; custom_data: Raw;
}) {
  const userData: Raw = { whatsapp_business_account_id: row.waba_id };
  if (row.ctwa_clid) userData.ctwa_clid = row.ctwa_clid;
  else if (row.phone_hash) {
    userData.ph = [row.phone_hash];
    userData.whatsapp_phone_number_id = row.phone_number_id;
  } else throw new Error("Evento sem clique de anúncio nem telefone para correspondência.");
  const custom = { ...row.custom_data };
  delete custom.order_id;
  return {
    event_name: row.event_name,
    event_time: row.event_time,
    action_source: "business_messaging",
    messaging_channel: "whatsapp",
    user_data: userData,
    ...(Object.keys(custom).length ? { custom_data: custom } : {}),
  };
}
