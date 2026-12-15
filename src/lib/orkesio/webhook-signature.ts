import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Standard Webhooks verification, as Orkesio signs deliveries:
 * HMAC-SHA256 over `<Webhook-Id>.<Webhook-Timestamp>.<raw body>`, key = base64 part after `whsec_`,
 * header `Webhook-Signature` = space-separated `v1,<base64>` entries, 5 minutes of tolerance.
 */
export type WebhookSignatureCheck =
  | { ok: true }
  | { ok: false; reason: "missing_headers" | "bad_secret" | "stale_timestamp" | "bad_signature" };

export const webhookToleranceSeconds = 5 * 60;

export function signStandardWebhook(secret: string, id: string, timestamp: string, body: string) {
  const key = decodeSecret(secret);
  if (!key) throw new Error("Segredo de webhook inválido.");
  return `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")}`;
}

export function verifyStandardWebhook(input: {
  secret: string;
  id: string | null;
  timestamp: string | null;
  signature: string | null;
  body: string;
  nowSeconds?: number;
}): WebhookSignatureCheck {
  if (!input.id || !input.timestamp || !input.signature) return { ok: false, reason: "missing_headers" };
  const key = decodeSecret(input.secret);
  if (!key) return { ok: false, reason: "bad_secret" };
  const timestamp = Number(input.timestamp);
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > webhookToleranceSeconds) {
    return { ok: false, reason: "stale_timestamp" };
  }
  const expected = createHmac("sha256", key).update(`${input.id}.${input.timestamp}.${input.body}`).digest();
  for (const entry of input.signature.split(" ")) {
    const [version, value] = entry.split(",", 2);
    if (version !== "v1" || !value) continue;
    const given = Buffer.from(value, "base64");
    if (given.length === expected.length && timingSafeEqual(given, expected)) return { ok: true };
  }
  return { ok: false, reason: "bad_signature" };
}

function decodeSecret(secret: string) {
  const raw = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  if (!raw || !/^[A-Za-z0-9+/=]+$/.test(raw)) return null;
  const key = Buffer.from(raw, "base64");
  return key.length >= 16 ? key : null;
}
