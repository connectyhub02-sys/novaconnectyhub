import { createDecipheriv, createECDH, hkdfSync, randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/security/credentials-crypto", () => ({ decryptCredentialValue: (value: string) => value }));

const { encryptWebPushPayload } = await import("@/lib/push/web-push");

/** What the browser does with the keys it created when subscribing (RFC 8291). */
function browserDecrypt(body: Buffer, browser: ReturnType<typeof createECDH>, authSecret: Buffer) {
  const salt = body.subarray(0, 16);
  const idLength = body[20];
  const serverPublicKey = body.subarray(21, 21 + idLength);
  const ciphertext = body.subarray(21 + idLength);
  const shared = browser.computeSecret(serverPublicKey);
  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), browser.getPublicKey(), serverPublicKey]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, authSecret, keyInfo, 32));
  const key = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const decipher = createDecipheriv("aes-128-gcm", key, nonce);
  decipher.setAuthTag(ciphertext.subarray(ciphertext.length - 16));
  const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  expect(plain[plain.length - 1]).toBe(2);
  return plain.subarray(0, plain.length - 1).toString("utf8");
}

describe("store push", () => {
  it("encrypts a notification that only the subscribed browser can read", () => {
    const browser = createECDH("prime256v1");
    browser.generateKeys();
    const auth = randomBytes(16);
    const payload = JSON.stringify({ title: "Pizzaria Macedo&Dias", body: "Pizza hoje cairia bem? 🍕", url: "/loja/macedo-dias" });
    const body = encryptWebPushPayload({ p256dh: browser.getPublicKey().toString("base64url"), auth: auth.toString("base64url"), payload });
    expect(body.readUInt32BE(16)).toBe(4096);
    expect(body[20]).toBe(65);
    expect(browserDecrypt(body, browser, auth)).toBe(payload);

    const stranger = createECDH("prime256v1");
    stranger.generateKeys();
    expect(() => browserDecrypt(body, stranger, auth)).toThrow();
  });

  it("refuses a malformed subscription", () => {
    expect(() => encryptWebPushPayload({ p256dh: "abc", auth: "def", payload: "x" })).toThrow("Assinatura push inválida.");
  });
});
