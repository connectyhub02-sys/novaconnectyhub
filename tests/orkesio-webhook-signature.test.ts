import { describe, expect, it } from "vitest";
import { signStandardWebhook, verifyStandardWebhook } from "@/lib/orkesio/webhook-signature";

const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
const body = JSON.stringify({ id: "evt_1", type: "message.received", data: {} });

describe("assinatura do webhook Orkesio", () => {
  it("aceita a assinatura correta, inclusive entre várias", () => {
    const signature = signStandardWebhook(secret, "evt_1", "1000", body);
    expect(verifyStandardWebhook({ secret, id: "evt_1", timestamp: "1000", signature, body, nowSeconds: 1010 })).toEqual({ ok: true });
    expect(verifyStandardWebhook({ secret, id: "evt_1", timestamp: "1000", signature: `v1,AAAA ${signature}`, body, nowSeconds: 1010 }).ok).toBe(true);
  });

  it("recusa corpo alterado, segredo errado ou horário velho", () => {
    const signature = signStandardWebhook(secret, "evt_1", "1000", body);
    expect(verifyStandardWebhook({ secret, id: "evt_1", timestamp: "1000", signature, body: body + " ", nowSeconds: 1010 })).toEqual({ ok: false, reason: "bad_signature" });
    expect(verifyStandardWebhook({ secret: "whsec_" + Buffer.alloc(24, 7).toString("base64"), id: "evt_1", timestamp: "1000", signature, body, nowSeconds: 1010 }).ok).toBe(false);
    expect(verifyStandardWebhook({ secret, id: "evt_1", timestamp: "1000", signature, body, nowSeconds: 1000 + 301 })).toEqual({ ok: false, reason: "stale_timestamp" });
    expect(verifyStandardWebhook({ secret, id: null, timestamp: "1000", signature, body })).toEqual({ ok: false, reason: "missing_headers" });
  });
});
