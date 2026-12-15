import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { platformWhatsappOrganizationSlug } from "@/lib/whatsapp/conversation-panel-scope";

// Never derive platform access from a browser flag, an agent id or the actor alone.
export async function internalSocialCompany(client: SupabaseClient) {
  const {data,error} = await client.from("organizations").select("id")
    .eq("slug",platformWhatsappOrganizationSlug).eq("plan_code","internal").eq("status","active").maybeSingle();
  if (error) throw new Error("Falha ao verificar a empresa interna.");
  return data?.id as string | undefined;
}

export async function isInternalSocialCompany(client: SupabaseClient, organizationId: string) {
  return Boolean(organizationId) && organizationId === await internalSocialCompany(client);
}

export const internalAgentMetadata = {connectyhub_internal:true,agent_kind:"whatsapp"};
