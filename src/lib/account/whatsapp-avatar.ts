import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deleteR2Object, loadR2Config, putR2Object } from "@/lib/storage/r2";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";

export type WhatsappAvatarImage = { bytes: Uint8Array; contentType: string; extension: string; hash: string; source: string };
export type StoredWhatsappAvatar = { url: string; key: string; hash: string; source: string };
type Call = (path: string, body: Record<string, unknown>) => Promise<{ ok: boolean; data: unknown }>;

const maxBytes = 5 * 1024 * 1024;
const attempts = [
  { source: "chat_details", path: "/chat/details", body: { preview: false } },
  { source: "chat_details_preview", path: "/chat/details", body: { preview: true } },
  { source: "contact_avatar", path: "/contact/avatar", body: {} },
];

/** WhatsApp's own links expire in days and the provider may answer with a dead one, so only a downloaded picture counts. */
export async function findWhatsappAvatar(call: Call, phoneNormalized: string): Promise<WhatsappAvatarImage | null> {
  const tried = new Set<string>();
  for (const attempt of attempts) {
    const response = await call(attempt.path, { number: phoneNormalized, ...attempt.body }).catch(() => null);
    const url = response?.ok ? readWhatsappInstanceProfileImageUrl(response.data) : null;
    if (!url || tried.has(url)) continue;
    tried.add(url);
    const image = await downloadAvatar(url);
    if (image) return { ...image, source: attempt.source };
  }
  return null;
}

export async function downloadAvatar(url: string): Promise<Omit<WhatsappAvatarImage, "source"> | null> {
  if (!/^https:\/\//i.test(url)) return null;
  try {
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > maxBytes) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = bytes.byteLength <= maxBytes ? imageType(bytes) : null;
    return type && { bytes, ...type, hash: createHash("sha256").update(bytes).digest("hex") };
  } catch {
    return null;
  }
}

function imageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { contentType: "image/jpeg", extension: "jpg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { contentType: "image/png", extension: "png" };
  const text = String.fromCharCode(...bytes.slice(0, 12));
  return text.startsWith("RIFF") && text.endsWith("WEBP") ? { contentType: "image/webp", extension: "webp" } : null;
}

export async function storeWhatsappAvatar(client: SupabaseClient, userId: string, image: WhatsappAvatarImage): Promise<StoredWhatsappAvatar> {
  const r2 = await loadR2Config(client);
  if (!r2.ok) throw new Error(r2.error);
  const saved = await putR2Object(r2.config, `profiles/avatars/${userId}/whatsapp-${image.hash.slice(0, 20)}.${image.extension}`, image.bytes, image.contentType);
  if (!saved.ok) throw new Error(saved.error);
  return { url: saved.publicUrl, key: saved.objectKey, hash: image.hash, source: image.source };
}

export async function removeWhatsappAvatar(client: SupabaseClient, userId: string, key: string) {
  if (!key.startsWith(`profiles/avatars/${userId}/whatsapp-`)) return;
  const r2 = await loadR2Config(client);
  if (r2.ok) await deleteR2Object(r2.config, key);
}
