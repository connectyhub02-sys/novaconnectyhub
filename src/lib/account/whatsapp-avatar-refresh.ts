import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { loadAuthUserAvatarState, syncAuthUserWhatsappAvatar } from "@/lib/account/profile-avatar-sync";
import { findWhatsappAvatar } from "@/lib/account/whatsapp-avatar";
import { callUazapi, loadSignupWhatsappTransport } from "@/lib/account/signup-completion";

const page = 40;

/** Daily round over the accounts with a confirmed WhatsApp. A picture the person chose is never touched. */
export async function refreshWhatsappAvatars(client: SupabaseClient, after: string | null) {
  let query = client.from("profiles").select("id, phone_normalized").not("phone_verified_at", "is", null).not("phone_normalized", "is", null).order("id").limit(page);
  if (after) query = query.gt("id", after);
  const { data, error } = await query.returns<Array<{ id: string; phone_normalized: string }>>();
  if (error) throw new Error(`Não foi possível listar as contas: ${error.message}`);
  const total = { updated: 0, missing: 0, chosen: 0, failed: 0 };
  if (!data.length) return { ...total, next: null };

  const transport = await loadSignupWhatsappTransport(client);
  for (const profile of data) {
    try {
      const state = await loadAuthUserAvatarState(client, profile.id);
      if (!state) { total.failed += 1; continue; }
      if (state.avatarSource === "manual_upload") { total.chosen += 1; continue; }
      const image = await findWhatsappAvatar((path, body) => callUazapi(transport.credentials, path, { method: "POST", token: transport.token, body }), profile.phone_normalized);
      await syncAuthUserWhatsappAvatar({ client, userId: profile.id, image });
      if (image) total.updated += 1; else total.missing += 1;
    } catch {
      total.failed += 1;
    }
  }
  return { ...total, next: data.length === page ? data[data.length - 1].id : null };
}
