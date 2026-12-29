import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { resolveWhatsappBehavior } from "./activity-setup";
import { loadUazapiCredentials } from "./uazapi-credentials";

type JsonRecord = Record<string, unknown>;
type Instance = { id: string; organization_id: string | null; instance_token_encrypted: string | null; metadata: JsonRecord | null };
type Agent = { id: string; status: string; metadata: JsonRecord | null };

const record = (value: unknown): JsonRecord => value && typeof value === "object" && !Array.isArray(value) ? value as JsonRecord : {};

/** Whether this number must appear online all the time: an active agent configured as "sempre online". */
export function keepsNumberOnline(instance: Pick<Instance, "metadata">, agent: Agent | undefined) {
  if (!agent || ["archived", "paused", "disabled"].includes(agent.status)) return false;
  const agentBehavior = record(agent.metadata).whatsapp_behavior_config;
  if (record(agentBehavior).agentEnabled === false) return false;
  const behavior = resolveWhatsappBehavior({ instance: record(instance.metadata).behavior_config, agent: agentBehavior });
  return behavior.agentEnabled && behavior.presenceMode === "always";
}

/**
 * WhatsApp drops the "online" of a number some time after its last activity, so a number that only announced it
 * while answering looked offline between conversations. A cron announces it again; no message is sent.
 */
export async function renewAlwaysOnlinePresence(client: SupabaseClient) {
  const { data, error } = await client.from("whatsapp_instances")
    .select("id, organization_id, instance_token_encrypted, metadata").eq("status", "connected").limit(500);
  if (error) throw new Error("Não foi possível consultar os números conectados.");
  const instances = ((data ?? []) as Instance[]).filter(instance => instance.instance_token_encrypted && typeof record(instance.metadata).agent_id === "string");
  if (!instances.length) return { renewed: 0, failed: 0 };
  const agents = await client.from("agent_registry").select("id, status, metadata")
    .in("id", [...new Set(instances.map(instance => record(instance.metadata).agent_id as string))]);
  if (agents.error) throw new Error("Não foi possível consultar os agentes conectados.");
  const byId = new Map(((agents.data ?? []) as Agent[]).map(agent => [agent.id, agent]));
  const online = instances.filter(instance => keepsNumberOnline(instance, byId.get(record(instance.metadata).agent_id as string)));
  if (!online.length) return { renewed: 0, failed: 0 };

  const credentials = await loadUazapiCredentials(client);
  let renewed = 0, failed = 0;
  for (let start = 0; start < online.length; start += 10) {
    const results = await Promise.allSettled(online.slice(start, start + 10).map(async instance => {
      const response = await fetch(`${credentials.baseUrl}/instance/presence`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", token: decryptCredentialValue(instance.instance_token_encrypted!) },
        cache: "no-store",
        body: JSON.stringify({ presence: "available" }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
    }));
    for (const result of results) if (result.status === "fulfilled") renewed++; else failed++;
  }
  return { renewed, failed };
}
