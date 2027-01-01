/** Shared audit boundary: never persist raw card objects, tokens or authentication headers. */
export function sanitizePaymentAuditPayload(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  // WhatsApp media addresses carry long numeric ids, not card data; mangling them makes the media unreachable.
  if (typeof value === "string" && whatsappMediaAddress.test(value)) return value;
  // The number before @g.us, @lid or @newsletter names a WhatsApp group or person, never a card.
  if (typeof value === "string") return value.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b|(?<!\d)(?:\d[ -]?){14,18}\d(?!\d)(?!@(?:g\.us|lid|newsletter|s\.whatsapp\.net)\b)/gi, match => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(match) ? match : "[dados de cartão removidos]").replace(/\b(cvv|cvc|ccv|password|senha)\s*[:=]\s*\S+/gi, "$1: [removido]");
  if (Array.isArray(value)) return value.slice(0, 100).map(entry => sanitizePaymentAuditPayload(entry, depth + 1));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !/credit.?card|card.?number|card.?token|card.?holder|\bpan\b|ccv|cvv|cvc|security.?code|access.?token|api.?key|authorization|signature|password|secret/i.test(key))
    .map(([key, entry]) => [key, sanitizePaymentAuditPayload(entry, depth + 1)]));
}

const whatsappMediaAddress = /^(?:https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.whatsapp\.net\/v\/|\/v\/t\d)[^\s]{0,2000}$/i;
