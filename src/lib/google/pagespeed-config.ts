import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
export async function pageSpeedApiKey(client: SupabaseClient) {
  const r = await client.from("integration_credentials").select("encrypted_value").eq("scope", "platform").is("organization_id", null).eq("integration_id", "google-ads").eq("env_name", "GOOGLE_PAGESPEED_API_KEY").maybeSingle();
  if (r.error) throw new Error("Não foi possível consultar a configuração do PageSpeed.");
  if (r.data?.encrypted_value) return decryptCredentialValue(r.data.encrypted_value);
  return process.env.GOOGLE_PAGESPEED_API_KEY?.trim() || "";
}
