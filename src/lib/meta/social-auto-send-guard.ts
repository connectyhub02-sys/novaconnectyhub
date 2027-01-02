import { isInternalSocialCompany, internalAgentMetadata } from "./social-scope";
import "server-only";
import { assertSocialFollowUpCurrent } from "./social-follow-up";
import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";
import { normalizeAgentChannelConfig } from "@/lib/agents/multichannel";
import { careRule, isCareRule } from "@/lib/social/comment-prompt";
import {
  commentAutomationChannel,
  commentAutomationChannelConfig,
  normalizeSocialAutomations,
  storedCommentAutomation,
} from "./comment-automations";
import {
  resolveMetaSocialQueueDecision,
  type MetaSocialChannel,
} from "./social-agent-policy";

// Re-read mutable user controls immediately before an autonomous send.
export async function assertMetaAutomaticSendAllowed(input: {
  client: SupabaseClient;
  organizationId: string;
  agentId: string;
  conversationId: string | null;
  channel: MetaSocialChannel;
  automation?: unknown;
  /** "public": the answer in the comment that follows the private message. */
  automationPart?: unknown;
  preparing?: boolean;
  followUpMetadata?: Record<string, unknown>;
}) {
  const { client, organizationId, agentId, conversationId, channel } = input;
  const agentQuery = client
    .from("agent_registry")
    .select("status,metadata,requires_human_approval")
    .eq("id", agentId);
  const internal=await isInternalSocialCompany(client, organizationId);
  const agent = await (internal
    ? agentQuery.eq("scope", "platform").is("organization_id", null).contains("metadata", internalAgentMetadata)
    : agentQuery.eq("organization_id", organizationId).eq("scope", "organization"))
    .maybeSingle();
  if (
    agent.error ||
    !agent.data ||
    ["paused", "archived"].includes(agent.data.status) ||
    !normalizeWhatsappBehaviorSettings(
      agent.data.metadata?.whatsapp_behavior_config,
    ).agentEnabled
  )
    throw new Error(
      "Envio automático bloqueado: agente indisponível ou pausado.",
    );
  if (input.followUpMetadata)
    await assertSocialFollowUpCurrent(
      client,
      organizationId,
      conversationId ?? "",
      input.followUpMetadata,
      agent.data.metadata?.social_automations,
    );
  const automation = storedCommentAutomation(input.automation);
  const part = storedCommentAutomation(input.automation, input.automationPart);
  const decision = resolveMetaSocialQueueDecision({
    automation: part,
    followUp: input.followUpMetadata
      ? normalizeSocialAutomations(agent.data.metadata?.social_automations)
          .followUp
      : undefined,
    channel,
    config: agent.data.metadata?.multichannel_config,
    agentRequiresHumanApproval: agent.data.requires_human_approval !== false,
  });
  let automationConfig = null;
  if (automation) {
    const current = isCareRule(automation)
      ? careRule(agent.data.metadata, automation.platform)
      : normalizeSocialAutomations(
          agent.data.metadata?.social_automations,
        ).rules.find((rule) => rule.id === automation.id);
    if (
      !current?.enabled ||
      (input.automationPart === "public" && !current.publicReply) ||
      JSON.stringify(current) !== JSON.stringify(automation) ||
      commentAutomationChannel(current) !== channel ||
      !normalizeAgentChannelConfig(agent.data.metadata?.multichannel_config)
        .channels[channel].enabled
    )
      throw new Error(
        "Automação alterada, pausada ou canal desativado. Prepare uma nova resposta.",
      );
    automationConfig = commentAutomationChannelConfig(part!);
  }
  if (
    !decision.shouldQueue ||
    (!input.preparing &&
      (automationConfig
        ? automationConfig.requiresHumanApproval
        : decision.requiresHumanApproval))
  )
    throw new Error(
      "Configuração alterada: esta resposta precisa de revisão humana.",
    );
  const conversation = await client
    .from("conversations")
    .select("lead_id,metadata,channel")
    .eq("id", conversationId ?? "")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (
    conversation.error ||
    !conversation.data ||
    conversation.data.channel !== channel
  )
    throw new Error("Conversa inválida para envio automático.");
  if (
    conversation.data.metadata?.human_intervention?.reason === "social_blocked" ||
    Date.parse(
      conversation.data.metadata?.human_intervention?.paused_until ?? "",
    ) > Date.now()
  )
    throw new Error("Atendimento pausado para intervenção humana.");
  if (conversation.data.lead_id) {
    const lead = await client
      .from("leads")
      .select("metadata")
      .eq("id", conversation.data.lead_id)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (lead.error || !lead.data)
      throw new Error("Contato indisponível para envio automático.");
    if (
      lead.data.metadata?.whatsapp_opt_out === true ||
      lead.data.metadata?.opt_out?.requested_at
    )
      throw new Error("Contato com opt-out: envio automático bloqueado.");
  }
  return {...(automationConfig ?? decision.channelConfig),internal,
    behavior:normalizeWhatsappBehaviorSettings(agent.data.metadata?.whatsapp_behavior_config)};

}
