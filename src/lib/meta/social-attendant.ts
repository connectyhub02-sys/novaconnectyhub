import { resolveMetaSocialQueueDecision, type MetaSocialChannel } from "./social-agent-policy";

export type SocialAttendant = {
  status?: string | null;
  requires_human_approval?: boolean | null;
  metadata: Record<string, unknown> | null;
};

const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;

export const canAttendSocial = (agent: SocialAttendant) => agent.status !== "archived" && agent.status !== "paused"
  && record(agent.metadata?.whatsapp_behavior_config)?.agentEnabled !== false;

/**
 * Who answers a private Instagram or Messenger message: the latest agent with that channel on.
 * The queue and the Atendimento screen share this, so the panel never names someone else.
 */
export function socialAttendant<T extends SocialAttendant>(agents: T[], channel: MetaSocialChannel): T | null {
  return agents.find((agent) => canAttendSocial(agent) && resolveMetaSocialQueueDecision({
    channel,
    config: agent.metadata?.multichannel_config,
    agentRequiresHumanApproval: agent.requires_human_approval !== false,
  }).shouldQueue) ?? null;
}
