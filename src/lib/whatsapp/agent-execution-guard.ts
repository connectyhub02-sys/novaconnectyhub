import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveWhatsappBehavior } from "./activity-setup";
import { whatsappInboundBlockReason } from "./inbound-freshness";

export class AgentExecutionBlocked extends Error {
  constructor(public reason: string) { super(`Atendimento interrompido: ${reason}.`); this.name = "AgentExecutionBlocked"; }
}

// Read current switches at every generation/delivery boundary, not the snapshot
// captured when an execution began. A cancelled run must never resume sending.
export async function assertWhatsappExecutionEnabled(client: SupabaseClient, input: {
  organizationId: string; agentId: string; instanceId: string; runId: string;
  platformAgent: boolean;
}) {
  const [agent, instance, run] = await Promise.all([
    client.from("agent_registry").select("organization_id,status,metadata").eq("id", input.agentId).maybeSingle(),
    client.from("whatsapp_instances").select("status,metadata").eq("id", input.instanceId).eq("organization_id", input.organizationId).maybeSingle(),
    client.from("agent_runs").select("run_status").eq("id", input.runId).eq("organization_id", input.organizationId).eq("agent_id", input.agentId).maybeSingle(),
  ]);
  if (agent.error || instance.error || run.error || !agent.data || !instance.data || !run.data) throw new Error("Não foi possível conferir a autorização atual do atendimento.");
  if (agent.data.organization_id !== (input.platformAgent ? null : input.organizationId)) throw new AgentExecutionBlocked("agent_scope_changed");
  if (run.data.run_status !== "running") throw new AgentExecutionBlocked("run_not_running");
  if (instance.data.status !== "connected") throw new AgentExecutionBlocked("instance_disconnected");
  const agentBehavior = agent.data.metadata?.whatsapp_behavior_config;
  const instanceBehavior = instance.data.metadata?.behavior_config;
  if (["archived", "paused", "disabled"].includes(agent.data.status)
    || agentBehavior?.agentEnabled === false
    || !resolveWhatsappBehavior({ instance: instanceBehavior, agent: agentBehavior }).agentEnabled) {
    throw new AgentExecutionBlocked("agent_disabled");
  }
}

export async function assertWhatsappRunIsLive(client: SupabaseClient, input: {
  organizationId: string; instanceId: string; providerMessageId: string | null;
  webhookEventId: string | null; eventType: string; scheduled?: boolean;
}) {
  const message = input.providerMessageId ? await client.from("conversation_messages")
    .select("occurred_at,created_at,payload").eq("organization_id", input.organizationId)
    .eq("whatsapp_instance_id", input.instanceId).eq("provider_message_id", input.providerMessageId)
    .eq("direction", "inbound").limit(1).maybeSingle() : null;
  if (message?.error) throw new Error("Não foi possível conferir a mensagem que iniciou o atendimento.");
  const event = input.webhookEventId ? await client.from("whatsapp_webhook_events").select("payload,event_type,received_at")
    .eq("id", input.webhookEventId).eq("organization_id", input.organizationId).maybeSingle() : null;
  if (event?.error) throw new Error("Não foi possível conferir a origem da mensagem.");
  // An explicitly deferred AI schedule may wait overnight. Check that its
  // trigger was fresh on arrival; never exempt a history batch or an old import.
  const receivedAt = Date.parse(event?.data?.received_at ?? message?.data?.created_at ?? "");
  const reason = whatsappInboundBlockReason({ payload: event?.data?.payload ?? message?.data?.payload,
    eventType: event?.data?.event_type ?? input.eventType, occurredAt: message?.data?.occurred_at,
    ...(input.scheduled && Number.isFinite(receivedAt) ? { now: receivedAt } : {}) });
  if (reason) throw new AgentExecutionBlocked(reason);
}
