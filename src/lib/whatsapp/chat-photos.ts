import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { downloadAvatar } from "@/lib/account/whatsapp-avatar";
import { deleteR2Object, loadR2Config, putR2Object } from "@/lib/storage/r2";
import { fetchWhatsappGroupPhotoUrl, type WhatsappOperationalContext } from "@/lib/whatsapp/channel-operations";
import { channelPhotoUrl } from "@/lib/whatsapp/chat-photo-model";

type Target = { id: string; target_type: string; provider_jid: string; photo_key: string | null; metadata: unknown };
const staleAfter = 7 * 24 * 3600_000, batch = 8;

/** Brings a few photos at a time; the screen calls again while there is something left. */
export async function refreshChatPhotos(client: SupabaseClient, context: WhatsappOperationalContext, organizationId: string, now = Date.now()) {
  const { data, error, count } = await client.from("whatsapp_channel_targets").select("id, target_type, provider_jid, photo_key, metadata", { count: "exact" })
    .eq("whatsapp_instance_id", context.instance.id).or(`photo_checked_at.is.null,photo_checked_at.lt.${new Date(now - staleAfter).toISOString()}`)
    .order("photo_checked_at", { ascending: true, nullsFirst: true }).order("id").limit(batch);
  if (error) throw new Error("Não foi possível consultar as fotos dos grupos.");
  const targets = (data ?? []) as Target[];
  if (!targets.length) return { pending: 0 };
  const r2 = await loadR2Config(client);
  if (!r2.ok) throw new Error("Não foi possível guardar as fotos dos grupos agora.");
  await Promise.all(targets.map(async target => {
    const changes: Record<string, unknown> = { photo_checked_at: new Date(now).toISOString() };
    let old: string | null = null;
    try {
      const url = target.target_type === "newsletter" ? channelPhotoUrl(target.metadata) : await fetchWhatsappGroupPhotoUrl(context, target.provider_jid);
      const image = url ? await downloadAvatar(url) : null;
      if (image) {
        const key = `organizations/${organizationId}/whatsapp-chats/${context.instance.id}/${target.id}-${image.hash.slice(0, 16)}.${image.extension}`;
        if (key !== target.photo_key) {
          const saved = await putR2Object(r2.config, key, image.bytes, image.contentType);
          if (saved.ok) { Object.assign(changes, { photo_url: saved.publicUrl, photo_key: saved.objectKey }); old = target.photo_key; }
        }
      }
      // No photo now keeps the last one: WhatsApp also answers empty when it is only slow.
    } catch (reason) { console.warn("[ChatPhotos]", reason instanceof Error ? reason.message : reason); }
    const saved = await client.from("whatsapp_channel_targets").update(changes).eq("id", target.id).eq("whatsapp_instance_id", context.instance.id);
    if (saved.error) throw new Error("Não foi possível guardar as fotos dos grupos agora.");
    if (old) await deleteR2Object(r2.config, old).catch(() => undefined);
  }));
  return { pending: Math.max(0, (count ?? targets.length) - targets.length) };
}
