import "server-only";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMetaGuidedOAuthConfig } from "@/lib/client-os/guided-oauth";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";

const clean = (v: unknown) => typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 100) || null : null;

export async function loadPrivateProfile(client: SupabaseClient, organizationId: string,
  channel: string, senderId: string, accountId: string, selection: Record<string, unknown> | null) {
  const instagram = channel === "instagram_direct";
  if (!instagram && channel !== "facebook_messenger") return null;
  const key = instagram ? "selected_instagram_business_id" : "selected_facebook_page_id";
  if (!/^\d+$/.test(senderId) || !accountId || selection?.[key] !== accountId || senderId === accountId) return null;
  const {data, error} = await client.from("integration_credentials").select("encrypted_value")
    .eq("scope","organization").eq("organization_id",organizationId)
    .eq("integration_id","meta").eq("env_name","FACEBOOK_PAGE_ACCESS_TOKEN").maybeSingle();
  if (error || !data?.encrypted_value) return null;
  const token = decryptCredentialValue(data.encrypted_value);
  const config = await loadMetaGuidedOAuthConfig({client});
  const url = new URL("https://graph.facebook.com/" + config.graphVersion + "/" + senderId);
  url.searchParams.set("fields", instagram ? "id,name,username,profile_pic" : "id,first_name,last_name,profile_pic");
  url.searchParams.set("appsecret_proof",createHmac("sha256",config.appSecret).update(token).digest("hex"));
  const response = await fetch(url, { headers:{Authorization:"Bearer " + token}, redirect:"error", cache:"no-store", signal:AbortSignal.timeout(2200) });
  if (!response.ok) return null;
  const profile = await response.json();
  if (String(profile.id) !== senderId) return null;
  const username = instagram ? clean(profile.username) : null;
  const name = instagram ? clean(profile.name) : [clean(profile.first_name),clean(profile.last_name)].filter(Boolean).join(" ") || null;
  const picture = typeof profile.profile_pic === "string" && /^https:\/\/(?:[a-z0-9-]+\.)+(?:fbcdn\.net|cdninstagram\.com|facebook\.com)\//i.test(profile.profile_pic)
    ? profile.profile_pic : null;
  return { name, username, picture };
}
