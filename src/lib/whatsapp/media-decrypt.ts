import "server-only";

import { createDecipheriv, createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

const infos = { image: "WhatsApp Image Keys", video: "WhatsApp Video Keys", document: "WhatsApp Document Keys", audio: "WhatsApp Audio Keys" } as const;
export type WhatsappMediaKind = keyof typeof infos;
const maxBytes = 32 * 1024 * 1024;

/** Decrypts a WhatsApp CDN media file with its mediaKey, checking the file's MAC first. */
export function decryptWhatsappMedia(encrypted: Buffer, mediaKeyBase64: string, kind: WhatsappMediaKind) {
  const mediaKey = Buffer.from(mediaKeyBase64, "base64");
  if (mediaKey.length !== 32 || encrypted.length <= 10) throw new Error("Mídia do WhatsApp inválida.");
  const expanded = Buffer.from(hkdfSync("sha256", mediaKey, Buffer.alloc(32), infos[kind], 112));
  const iv = expanded.subarray(0, 16), cipherKey = expanded.subarray(16, 48), macKey = expanded.subarray(48, 80);
  const file = encrypted.subarray(0, -10), mac = encrypted.subarray(-10);
  const expected = createHmac("sha256", macKey).update(iv).update(file).digest().subarray(0, 10);
  if (!timingSafeEqual(mac, expected)) throw new Error("Mídia do WhatsApp não confere.");
  const decipher = createDecipheriv("aes-256-cbc", cipherKey, iv);
  return Buffer.concat([decipher.update(file), decipher.final()]);
}

/** Only WhatsApp's own media CDN, always over HTTPS. The path comes from the message, the host never does. */
export function whatsappMediaCdnUrl(media: { directPath?: unknown; URL?: unknown }) {
  const directPath = typeof media.directPath === "string" ? media.directPath : "";
  if (directPath.startsWith("/v/") && !directPath.includes("..")) return `https://mmg.whatsapp.net${directPath}`;
  try {
    const url = new URL(typeof media.URL === "string" ? media.URL : "");
    if (url.protocol === "https:" && (url.hostname === "mmg.whatsapp.net" || url.hostname.endsWith(".whatsapp.net"))) return url.toString();
  } catch { /* no usable url */ }
  return null;
}

export async function downloadWhatsappMedia(media: { directPath?: unknown; URL?: unknown; mediaKey?: unknown }, kind: WhatsappMediaKind) {
  const url = whatsappMediaCdnUrl(media);
  if (!url || typeof media.mediaKey !== "string") throw new Error("Mídia do WhatsApp indisponível.");
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!response.ok) throw new Error(`O WhatsApp não entregou a mídia (${response.status}).`);
  if (Number(response.headers.get("content-length")) > maxBytes) throw new Error("Mídia grande demais.");
  const encrypted = Buffer.from(await response.arrayBuffer());
  if (encrypted.length > maxBytes) throw new Error("Mídia grande demais.");
  return decryptWhatsappMedia(encrypted, media.mediaKey, kind);
}
