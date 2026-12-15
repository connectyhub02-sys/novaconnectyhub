import type { SupabaseClient } from "@supabase/supabase-js";
import { isOrkesioRestrictionCode } from "./errors";

/**
 * WhatsApp restrictions on starting new conversations (reachout_timelock, new_chat_limit,
 * account_restricted). While one is active, people who already talk to the number keep
 * receiving messages; only new contacts are held back, so the number is not banned.
 */
export type InstanceRestriction = { code: string; until: string | null; at: string; source: "limits" | "send" | "webhook" };

const openEndedMs = 24 * 60 * 60 * 1000;

export function readActiveRestriction(metadata: unknown, now = Date.now()): InstanceRestriction | null {
  const value = metadata && typeof metadata === "object" ? (metadata as Record<string, unknown>).orkesio_restriction : null;
  if (!value || typeof value !== "object") return null;
  const restriction = value as InstanceRestriction;
  if (!restriction.code || !restriction.at) return null;
  if (restriction.until) return Date.parse(restriction.until) > now ? restriction : null;
  return now - Date.parse(restriction.at) < openEndedMs ? restriction : null;
}

/** Reads a provider answer (Orkesio or legacy) and tells whether it is a WhatsApp restriction. */
export function detectRestriction(status: number, data: unknown): { code: string; until: string | null } | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const code = [record.error, record.code].find((value): value is string => typeof value === "string" && isOrkesioRestrictionCode(value));
  const restriction = record.restriction && typeof record.restriction === "object" ? (record.restriction as Record<string, unknown>) : null;
  const until = typeof restriction?.until === "string" ? restriction.until : typeof record.until === "string" ? record.until : null;
  if (code) return { code, until };
  if (record.provider_code === 463 || (status === 463)) return { code: "reachout_timelock", until };
  return null;
}

export async function recordInstanceRestriction(client: SupabaseClient, instanceId: string, restriction: InstanceRestriction | null) {
  const { data } = await client.from("whatsapp_instances").select("metadata").eq("id", instanceId).maybeSingle<{ metadata: Record<string, unknown> | null }>();
  const metadata = data?.metadata ?? {};
  const current = metadata.orkesio_restriction as InstanceRestriction | undefined;
  if (!restriction && !current) return;
  if (restriction && current && current.code === restriction.code && current.until === restriction.until) return;
  await client.from("whatsapp_instances").update({
    metadata: { ...metadata, orkesio_restriction: restriction, ...(restriction ? { orkesio_restriction_last: restriction } : {}) },
  }).eq("id", instanceId);
  restrictionCache.delete(instanceId);
}

const restrictionCache = new Map<string, { at: number; restriction: InstanceRestriction | null; organizationId: string | null }>();

async function cachedRestriction(client: SupabaseClient, instanceId: string) {
  const cached = restrictionCache.get(instanceId);
  if (cached && Date.now() - cached.at < 60_000) return cached;
  const { data } = await client.from("whatsapp_instances").select("organization_id, metadata").eq("id", instanceId)
    .maybeSingle<{ organization_id: string | null; metadata: Record<string, unknown> | null }>();
  const entry = { at: Date.now(), restriction: readActiveRestriction(data?.metadata), organizationId: data?.organization_id ?? null };
  restrictionCache.set(instanceId, entry);
  return entry;
}

/** True when the number is restricted and the target never wrote to it: the send would start a new conversation. */
export async function shouldHoldNewConversation(client: SupabaseClient, instanceId: string, target: string) {
  const digits = target.replace(/@.*$/, "").replace(/\D/g, "");
  if (!digits || target.endsWith("@g.us") || target.endsWith("@newsletter") || target === "status@broadcast") return null;
  const { restriction, organizationId } = await cachedRestriction(client, instanceId);
  if (!restriction) return null;
  if (organizationId) {
    const { data: lead } = await client.from("leads").select("id").eq("organization_id", organizationId)
      .eq("phone_number", digits).not("last_message_at", "is", null).limit(1).maybeSingle<{ id: string }>();
    if (lead) {
      const { data: spoke } = await client.from("conversation_messages").select("id").eq("lead_id", lead.id)
        .eq("direction", "inbound").limit(1).maybeSingle<{ id: string }>();
      if (spoke) return null;
    }
  }
  const { data } = await client
    .from("conversation_messages")
    .select("id")
    .eq("whatsapp_instance_id", instanceId)
    .eq("direction", "inbound")
    .like("provider_chat_id", `${digits}@%`)
    .limit(1)
    .maybeSingle<{ id: string }>();
  return data ? null : restriction;
}
