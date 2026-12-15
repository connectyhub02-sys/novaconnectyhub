import { normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";
import { isInternalSocialCompany, internalAgentMetadata } from "./social-scope";
import "server-only";
import { createHash } from "node:crypto";
import {
  matchCommentAutomation,
  storedCommentAutomation,
  normalizeSocialAutomations,
  isSocialOptOut,
} from "./comment-automations";
import { assertMetaAutomaticSendAllowed } from "./social-auto-send-guard";

import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveMetaSocialChannelsEntitlement } from "@/lib/billing/plan-entitlements";
import { getOrganizationBillingAccess } from "@/lib/billing/trial";
import {
  buildAgentChannelRuntimeInstruction,
  normalizeAgentChannelConfig,
} from "../agents/multichannel";
import { inngest } from "../inngest/client";
import { createServiceClient } from "../supabase/service";
import type { MetaCrmSnapshot } from "./event-normalizer";
import { generateMetaAgentReply } from "./social-agent-generation";
import { enqueueApprovedMetaSocialDispatch } from "./social-dispatcher";
import {
  isMetaSocialChannel,
  metaSocialCommentReceivedEventName,
  metaSocialMessageReceivedEventName,
  resolveMetaSocialTrigger,
  resolveMetaSocialQueueDecision,
  type MetaSocialAgentEventName,
  type MetaSocialChannel,
  type MetaSocialQueueDecision,
} from "./social-agent-policy";
import type { MetaWebhookEvent } from "./webhook-events";

type JsonRecord = Record<string, unknown>;

type OrganizationIntegrationRef = {
  id: string;
  organization_id: string;
  metadata: JsonRecord | null;
};

type AgentRow = {
  id: string;
  status: string | null;
  requires_human_approval: boolean | null;
  metadata: JsonRecord | null;
};

type AgentRunRow = {
  id: string;
  agent_id: string;
  organization_id: string | null;
  run_status: string;
  input_summary: string | null;
  metadata: JsonRecord | null;
};

export type MetaSocialAgentQueueResult =
  | {
      status: "queued" | "debounced";
      runId: string;
      triggerSource: MetaSocialAgentEventName;
    }
  | {
      status: "skipped";
      reason:
        | "non_inbound"
        | "no_agent"
        | "channel_disabled"
        | "plan_blocked"
        | "duplicate_comment"
        | "automation_no_match"
        | "automation_ended";
      triggerSource?: MetaSocialAgentEventName;
    };

const metaSocialTriggerSources = [
  metaSocialMessageReceivedEventName,
  metaSocialCommentReceivedEventName,
];

export async function enqueueMetaSocialAgentRun(input: {
  client: SupabaseClient;
  integration: OrganizationIntegrationRef;
  event: MetaWebhookEvent;
  snapshot: MetaCrmSnapshot;
  integrationEventId: string | null;
  leadId: string;
  conversationId: string;
  messageId: string;
}): Promise<MetaSocialAgentQueueResult> {
  if (input.snapshot.direction !== "inbound") {
    return { status: "skipped", reason: "non_inbound" };
  }

  const entitlement = await loadMetaSocialChannelsEntitlement(
    input.client,
    input.integration.organization_id,
  );

  if (!entitlement.allowed) {
    return {
      status: "skipped",
      reason: "plan_blocked",
      triggerSource: resolveMetaSocialTrigger(input.snapshot.channel),
    };
  }

  if (
    !input.snapshot.channel.endsWith("comments") &&
    isSocialOptOut(input.snapshot.textContent)
  )
    return { status: "skipped", reason: "channel_disabled" };
  const continuation = await findPrivateCommentContinuation(
    input.client,
    input.integration.organization_id,
    input.snapshot,
  );
  if (continuation && !continuation.continueWithAgent)
    return { status: "skipped", reason: "automation_ended" };
  const agent = continuation
    ? await loadAgent(
        input.client,
        continuation.agentId,
        input.integration.organization_id,
      )
    : await findOrganizationMultichannelAgent(input.client, {
        organizationId: input.integration.organization_id,
        channel: input.snapshot.channel,
        text: input.snapshot.textContent,
        postId: input.snapshot.sourcePostId,
      });

  if (!agent) {
    return { status: "skipped", reason: "no_agent" };
  }

  const automation = matchCommentAutomation(
    agent.metadata?.social_automations,
    {
      channel: input.snapshot.channel,
      text: input.snapshot.textContent,
      postId: input.snapshot.sourcePostId,
    },
  );
  if (
    input.snapshot.channel.endsWith("comments") &&
    !automation
  )
    return { status: "skipped", reason: "automation_no_match" };
  const decision = resolveMetaSocialQueueDecision({
    automation,
    channel: input.snapshot.channel,
    config: readRecord(agent.metadata)?.multichannel_config,
    agentRequiresHumanApproval: agent.requires_human_approval !== false,
  });

  if (!decision.shouldQueue) {
    return {
      status: "skipped",
      reason: decision.reason,
      triggerSource: decision.triggerSource,
    };
  }

  const behavior=normalizeWhatsappBehaviorSettings(agent.metadata?.whatsapp_behavior_config);
  const inputSummary = buildMetaSocialInputSummary(input.snapshot);
  const metadata = {
    ...buildMetaSocialRunMetadata(input, decision),
    private_wait_seconds:behavior.smartTiming ? input.snapshot.messageType==="audio"?behavior.timingAudioSeconds:
      input.snapshot.messageType==="postback"?behavior.timingButtonDelaySeconds:behavior.timingTextSeconds : 0,
    ...(automation ? { comment_automation: automation } : {}),
  };
  const recentRun = input.snapshot.channel.endsWith("comments")
    ? null
    : await findRecentMetaSocialAgentRun(input.client, {
        agentId: agent.id,
        triggerSource: decision.triggerSource,
        conversationId: input.conversationId,
        channel: input.snapshot.channel,
      });

  if (recentRun) {
    const mergedMetadata = {
      ...(recentRun.metadata ?? {}),
      ...metadata,
      debounced: true,
      private_wait_seconds:behavior.smartTiming ? (input.snapshot.messageType==="audio"||recentRun.metadata?.messageType==="audio"
        ? behavior.timingAudioThenTextSeconds:behavior.timingTextBurstSeconds):0,
      debounced_at: new Date().toISOString(),
      debounced_count: readNumber(recentRun.metadata?.debounced_count) + 1,
    };

    const merged = await input.client
      .from("agent_runs")
      .update({
        input_summary: inputSummary,
        metadata: mergedMetadata,
      })
      .eq("id", recentRun.id)
      .eq("run_status", "queued")
      .eq("metadata->>messageId", recentRun.metadata?.messageId)
      .select("id")
      .maybeSingle();
    if (merged.error) throw new Error("Falha ao agrupar mensagens sociais.");
    if (merged.data) {
      await dispatchMetaSocialAgentRun(input.client, {
        runId: recentRun.id,
        organizationId: input.integration.organization_id,
        conversationId: input.conversationId,
        messageId: input.messageId,
        channel: input.snapshot.channel,
        triggerSource: decision.triggerSource,
        metadata: mergedMetadata,
      });

      return {
        status: "debounced",
        runId: recentRun.id,
        triggerSource: decision.triggerSource,
      };
    }
  }

  const { data, error } = await input.client
    .from("agent_runs")
    .insert({
      ...(input.snapshot.channel.endsWith("comments")
        ? {
            id: stableCommentRunId(
              input.integration.organization_id,
              input.snapshot.providerMessageId,
            ),
          }
        : {}),
      agent_id: agent.id,
      organization_id: input.integration.organization_id,
      run_status: "queued",
      trigger_source: decision.triggerSource,
      input_summary: inputSummary,
      cost_credits: 0,
      metadata,
    })
    .select("id, metadata")
    .single<{ id: string; metadata: JsonRecord | null }>();

  if (error?.code === "23505")
    return { status: "skipped", reason: "duplicate_comment" };
  if (error || !data) {
    throw new Error(
      error?.message ?? "Nao foi possivel enfileirar agente social Meta.",
    );
  }

  await dispatchMetaSocialAgentRun(input.client, {
    runId: data.id,
    organizationId: input.integration.organization_id,
    conversationId: input.conversationId,
    messageId: input.messageId,
    channel: input.snapshot.channel,
    triggerSource: decision.triggerSource,
    metadata: data.metadata ?? metadata,
  });

  return {
    status: "queued",
    runId: data.id,
    triggerSource: decision.triggerSource,
  };
}

export async function processMetaSocialAgentRun(input: {
  runId: string;
  expectedMessageId?: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const run = await loadMetaSocialAgentRun(client, input.runId);

  if (!run) {
    return { status: "skipped", reason: "missing_run", runId: input.runId };
  }

  if (run.run_status !== "queued") {
    return {
      status: "skipped",
      reason: `run_${run.run_status}`,
      runId: run.id,
    };
  }

  const metadata = readRecord(run.metadata) ?? {};
  if (input.expectedMessageId && metadata.messageId !== input.expectedMessageId) {
    return { status: "skipped", reason: "newer_message", runId: run.id };
  }
  const channel = readMetaSocialChannel(metadata.channel);

  if (!channel) {
    await failMetaSocialAgentRun(
      client,
      run,
      "Canal Meta ausente nos metadados da fila.",
    );
    return { status: "failed", reason: "missing_channel", runId: run.id };
  }

  if (!run.organization_id) {
    await failMetaSocialAgentRun(
      client,
      run,
      "Organizacao ausente na fila social Meta.",
    );
    return { status: "failed", reason: "missing_organization", runId: run.id };
  }

  const entitlement = await loadMetaSocialChannelsEntitlement(
    client,
    run.organization_id,
  );

  if (!entitlement.allowed) {
    await cancelMetaSocialAgentRun(client, run, {
      channel,
      reason: entitlement.reason,
      summary: entitlement.description,
    });

    return {
      status: "cancelled",
      reason: "plan_blocked",
      runId: run.id,
      channel,
    };
  }

  const agent = await loadAgent(client, run.agent_id, run.organization_id);

  if (!agent) {
    await failMetaSocialAgentRun(
      client,
      run,
      "Agente multicanal nao encontrado.",
    );
    return { status: "failed", reason: "missing_agent", runId: run.id };
  }

  const config = normalizeAgentChannelConfig(
    readRecord(agent.metadata)?.multichannel_config,
  );
  const automation = storedCommentAutomation(metadata.comment_automation);
  const followUp = metadata.social_follow_up
    ? normalizeSocialAutomations({ followUp: metadata.social_follow_up })
        .followUp
    : undefined;
  const decision = resolveMetaSocialQueueDecision({
    automation,
    followUp,
    channel,
    config,
    agentRequiresHumanApproval: agent.requires_human_approval !== false,
  });

  if (!decision.shouldQueue) {
    await cancelMetaSocialAgentRun(client, run, {
      channel,
      reason: decision.reason,
    });

    return {
      status: "cancelled",
      reason: decision.reason,
      runId: run.id,
      channel,
    };
  }

  let workingMetadata = metadata;

  if (run.run_status === "queued") {
    const processingStartedAt = new Date().toISOString();
    workingMetadata = {
      ...metadata,
      social_agent_processing_started_at: processingStartedAt,
    };

    const claim = await client
      .from("agent_runs")
      .update({
        run_status: "running",
        started_at: processingStartedAt,
        metadata: workingMetadata,
      })
      .eq("id", run.id)
      .eq("run_status", "queued")
      .eq("metadata->>messageId", metadata.messageId)
      .select("id")
      .maybeSingle();
    if (claim.error) throw new Error("Falha ao reservar execução social.");
    if (!claim.data)
      return { status: "skipped", reason: "already_claimed", runId: run.id };
  }

  const runtimeInstruction = buildAgentChannelRuntimeInstruction({
    channelId: channel,
    config,
  });
  let suggestedReplyText: string;
  try {
    if (automation || followUp)
      await assertMetaAutomaticSendAllowed({
        client,
        organizationId: run.organization_id,
        agentId: run.agent_id,
        conversationId:
          typeof metadata.conversationId === "string"
            ? metadata.conversationId
            : null,
        channel,
        automation,
        preparing: true,
        followUpMetadata: followUp ? metadata : undefined,
      });
    if (automation?.action === "private_message") {
      suggestedReplyText = automation.text;
    } else {
      const generated = await generateMetaAgentReply({
        client,
        org: run.organization_id,
        agentId: run.agent_id,
        runId: run.id,
        metadata: workingMetadata,
        instruction: followUp
          ? `${runtimeInstruction}\nFaça um único follow-up da conversa, sem inventar fatos ou urgência. ${followUp.instruction}`
          : automation
            ? `${runtimeInstruction}\nOrientação da automação: ${automation.text}`
            : runtimeInstruction,
      });
      suggestedReplyText = generated.text;
      workingMetadata = generated.metadata;
    }
  } catch {
    // Never repeat a provider call whose outcome or billing may be uncertain.
    // Keep any persisted generation for reconciliation, without dispatching it.
    await client
      .from("agent_runs")
      .update({
        run_status: "failed",
        error_message:
          "Resposta social não concluída. Confira geração e consumo antes de repetir.",
        finished_at: new Date().toISOString(),
      })
      .eq("id", run.id)
      .eq("run_status", "running");
    return {
      status: "failed",
      reason: "generation_or_billing_failed",
      runId: run.id,
    };
  }
  const preparedAt = new Date().toISOString();
  const outputSummary = decision.requiresHumanApproval
    ? "Atendimento social Meta preparado e aguardando aprovacao humana."
    : "Resposta preparada pelo agente; envio sujeito às permissões e janela da Meta.";

  const finalMetadata = {
    ...workingMetadata,
    social_agent_status: "prepared",
    social_agent_prepared_at: preparedAt,
    channel_runtime_instruction: runtimeInstruction,
    channel_config: decision.channelConfig,
    autoReply: decision.autoReply,
    requiresHumanApproval: decision.requiresHumanApproval,
    approvalReasons: decision.approvalReasons,
    publicSurface: decision.publicSurface,
    social_suggested_reply_text: suggestedReplyText,
    social_suggested_reply_source:
      automation?.action === "private_message"
        ? "automation_message"
        : "agent_ai",
    autoSendBlocked: decision.autoSendBlocked,
    autoSendBlockReason: decision.autoSendBlockReason,
    social_suggested_reply_created_at: preparedAt,
    ...(decision.requiresHumanApproval
      ? {}
      : {
          social_approved_reply_text: suggestedReplyText,
          social_approved_at: preparedAt,
          social_approval_status: "approved",
          social_approval_source: automation
            ? "comment_automation"
            : followUp
              ? "social_follow_up"
              : "agent_channel_configuration",
          ready_for_meta_dispatch: true,
          meta_dispatch_status: "pending_adapter",
        }),
  };
  const completed = await client
    .from("agent_runs")
    .update({
      run_status: decision.requiresHumanApproval
        ? "needs_approval"
        : "completed",
      output_summary: outputSummary,
      error_message: null,
      finished_at: preparedAt,
      metadata: finalMetadata,
    })
    .eq("id", run.id)
    .eq("run_status", "running");
  if (completed.error) throw new Error("Falha ao concluir execução social.");
  if (!decision.requiresHumanApproval)
    await enqueueApprovedMetaSocialDispatch({
      client,
      runId: run.id,
      metadata: finalMetadata,
    });

  return {
    status: decision.requiresHumanApproval ? "needs_approval" : "completed",
    runId: run.id,
    channel,
    autoSendBlocked: decision.autoSendBlocked,
  };
}

export async function processQueuedMetaSocialAgentRuns(
  input: {
    limit?: number;
    client?: SupabaseClient;
  } = {},
) {
  const client = input.client ?? createServiceClient();
  const limit = Math.max(1, Math.min(input.limit ?? 10, 50));
  const { data, error } = await client
    .from("agent_runs")
    .select("id")
    .in("trigger_source", metaSocialTriggerSources)
    .eq("run_status", "queued")
    .lt("created_at", new Date(Date.now() - 60_000).toISOString())
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) {
    throw new Error(
      `Nao foi possivel consultar fila social Meta: ${error.message}`,
    );
  }

  const results = [];

  for (const row of data ?? []) {
    results.push(await processMetaSocialAgentRun({ client, runId: row.id }));
  }

  return {
    status: "swept",
    checked: data?.length ?? 0,
    results,
  };
}

async function findOrganizationMultichannelAgent(
  client: SupabaseClient,
  input: {
    organizationId: string;
    channel: MetaSocialChannel;
    text?: string | null;
    postId?: string | null;
  },
) {
  const query = client.from("agent_registry").select("id, status, requires_human_approval, metadata");
  const internal = await isInternalSocialCompany(client, input.organizationId);
  const { data, error } = await (internal
    ? query.eq("scope", "platform").is("organization_id", null).contains("metadata", internalAgentMetadata)
    : query.eq("scope", "organization").eq("organization_id", input.organizationId)
      .contains("metadata", { client_created: true, agent_kind: "whatsapp" }))
    .neq("status", "archived")
    .neq("status", "paused")
    .order("updated_at", { ascending: false })
    .limit(10);

  if (error) {
    throw new Error(
      `Nao foi possivel consultar agente multicanal: ${error.message}`,
    );
  }

  const agents = ((data ?? []) as AgentRow[]).filter(agent =>
    readRecord(agent.metadata?.whatsapp_behavior_config)?.agentEnabled !== false
  );
  const matchingAgent = agents.find(
    (agent) =>
      normalizeAgentChannelConfig(agent.metadata?.multichannel_config).channels[
        input.channel
      ].enabled &&
      matchCommentAutomation(agent.metadata?.social_automations, {
        channel: input.channel,
        text: input.text ?? null,
        postId: input.postId ?? null,
      }),
  );
  if (matchingAgent) return matchingAgent;
  const enabledAgent = agents.find((agent) => {
    const decision = resolveMetaSocialQueueDecision({
      channel: input.channel,
      config: readRecord(agent.metadata)?.multichannel_config,
      agentRequiresHumanApproval: agent.requires_human_approval !== false,
    });

    return decision.shouldQueue;
  });

  return enabledAgent ?? agents[0] ?? null;
}

async function findRecentMetaSocialAgentRun(
  client: SupabaseClient,
  input: {
    agentId: string;
    triggerSource: MetaSocialAgentEventName;
    conversationId: string;
    channel: MetaSocialChannel;
  },
) {
  const groupingCutoff = new Date(Date.now() - 45 * 1000).toISOString();
  const { data } = await client
    .from("agent_runs")
    .select("id, metadata")
    .eq("agent_id", input.agentId)
    .eq("trigger_source", input.triggerSource)
    .eq("run_status", "queued")
    .is("metadata->>social_follow_up", null)
    .contains("metadata", {
      conversationId: input.conversationId,
      channel: input.channel,
    })
    .gte("created_at", groupingCutoff)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; metadata: JsonRecord | null }>();

  return data ?? null;
}

async function dispatchMetaSocialAgentRun(
  client: SupabaseClient,
  input: {
    runId: string;
    organizationId: string;
    conversationId: string;
    messageId: string;
    channel: MetaSocialChannel;
    triggerSource: MetaSocialAgentEventName;
    metadata: JsonRecord;
  },
) {
  await inngest
    .send({
      name: input.triggerSource,
      data: {
        runId: input.runId,
        organizationId: input.organizationId,
        conversationId: input.conversationId,
        messageId: input.messageId,
        waitSeconds:input.metadata.private_wait_seconds,
        channel: input.channel,
      },
    })
    .catch(async (error: unknown) => {
      await client
        .from("agent_runs")
        .update({
          metadata: {
            ...input.metadata,
            inngest_dispatch_error:
              error instanceof Error
                ? error.message
                : "Falha ao disparar Inngest.",
            inngest_dispatch_failed_at: new Date().toISOString(),
          },
        })
        .eq("id", input.runId);
    });
}

async function loadMetaSocialAgentRun(client: SupabaseClient, runId: string) {
  const { data, error } = await client
    .from("agent_runs")
    .select(
      "id, agent_id, organization_id, run_status, input_summary, metadata",
    )
    .eq("id", runId)
    .maybeSingle<AgentRunRow>();

  if (error) {
    throw new Error(
      `Nao foi possivel carregar execucao social Meta: ${error.message}`,
    );
  }

  return data ?? null;
}

async function loadAgent(
  client: SupabaseClient,
  agentId: string,
  organizationId: string,
) {
  const agentQuery = client
    .from("agent_registry")
    .select("id, status, requires_human_approval, metadata")
    .eq("id", agentId);
  const { data, error } = await (await isInternalSocialCompany(client, organizationId)
    ? agentQuery.eq("scope", "platform").is("organization_id", null).contains("metadata", internalAgentMetadata)
    : agentQuery.eq("organization_id", organizationId).eq("scope", "organization"))
    .maybeSingle<AgentRow>();

  if (error) {
    throw new Error(
      `Nao foi possivel carregar agente multicanal: ${error.message}`,
    );
  }

  return data ?? null;
}

async function failMetaSocialAgentRun(
  client: SupabaseClient,
  run: AgentRunRow,
  message: string,
) {
  await client
    .from("agent_runs")
    .update({
      run_status: "failed",
      error_message: message,
      finished_at: new Date().toISOString(),
      metadata: {
        ...(run.metadata ?? {}),
        social_agent_status: "failed",
        social_agent_error: message,
      },
    })
    .eq("id", run.id);
}

async function cancelMetaSocialAgentRun(
  client: SupabaseClient,
  run: AgentRunRow,
  input: {
    channel: MetaSocialChannel;
    reason: string;
    summary?: string;
  },
) {
  await client
    .from("agent_runs")
    .update({
      run_status: "cancelled",
      output_summary:
        input.summary ??
        "Canal social Meta desabilitado antes do processamento.",
      finished_at: new Date().toISOString(),
      metadata: {
        ...(run.metadata ?? {}),
        channel: input.channel,
        social_agent_status: "cancelled",
        social_agent_cancelled_reason: input.reason,
      },
    })
    .eq("id", run.id);
}

async function loadMetaSocialChannelsEntitlement(
  client: SupabaseClient,
  organizationId: string,
) {
  const billing = await getOrganizationBillingAccess({
    client,
    organizationId,
  });
  return resolveMetaSocialChannelsEntitlement({
    planCode: billing.planCode,
    organizationStatus: billing.organizationStatus,
    billingState: billing.state,
    featureOverrides: billing.featureOverrides,
  });
}

function buildMetaSocialRunMetadata(
  input: {
    integration: OrganizationIntegrationRef;
    event: MetaWebhookEvent;
    snapshot: MetaCrmSnapshot;
    integrationEventId: string | null;
    leadId: string;
    conversationId: string;
    messageId: string;
  },
  decision: Extract<MetaSocialQueueDecision, { shouldQueue: true }>,
): JsonRecord {
  return {
    provider: "meta",
    channel: input.snapshot.channel,
    triggerSource: decision.triggerSource,
    organizationIntegrationId: input.integration.id,
    integrationEventId: input.integrationEventId,
    leadId: input.leadId,
    conversationId: input.conversationId,
    messageId: input.messageId,
    providerEventType: input.event.eventType,
    providerSourceEventId: input.event.sourceEventId,
    providerMessageId: input.snapshot.providerMessageId,
    providerChatId: input.snapshot.providerChatId,
    externalAccountId: input.snapshot.externalAccountId,
    externalUserId: input.snapshot.externalUserId,
    externalUsername: input.snapshot.externalUsername,
    sourcePostId: input.snapshot.sourcePostId,
    sourceCommentId: input.snapshot.sourceCommentId,
    direction: input.snapshot.direction,
    messageType: input.snapshot.messageType,
    textContentPreview: preview(input.snapshot.textContent, 500),
    occurredAt: input.snapshot.occurredAt,
    rawEventType: input.snapshot.rawEventType,
    autoReply: decision.autoReply,
    requiresHumanApproval: decision.requiresHumanApproval,
    approvalReasons: decision.approvalReasons,
    publicSurface: decision.publicSurface,
    autoSendBlocked: decision.autoSendBlocked,
    autoSendBlockReason: decision.autoSendBlockReason,
    social_agent_phase: "meta_social_agent_queue",
  };
}

function buildMetaSocialInputSummary(snapshot: MetaCrmSnapshot) {
  const label = channelLabel(snapshot.channel);
  const text = preview(snapshot.textContent, 240);

  return text ? `${label}: ${text}` : `${label}: evento recebido.`;
}

function channelLabel(channel: MetaSocialChannel) {
  switch (channel) {
    case "instagram_direct":
      return "Instagram Direct";
    case "instagram_comments":
      return "Comentario Instagram";
    case "facebook_messenger":
      return "Facebook Messenger";
    case "facebook_comments":
      return "Comentario Facebook";
  }
}

function readMetaSocialChannel(value: unknown) {
  return isMetaSocialChannel(value) ? value : null;
}

function preview(value: string | null | undefined, maxLength: number) {
  const text = value?.trim().replace(/\s+/g, " ");

  if (!text) {
    return null;
  }

  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}...` : text;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function stableCommentRunId(org: string, messageId: string) {
  const hex = createHash("sha256")
    .update(`meta-comment:${org}:${messageId}`)
    .digest("hex")
    .slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function findPrivateCommentContinuation(
  client: SupabaseClient,
  organizationId: string,
  snapshot: MetaCrmSnapshot,
) {
  if (snapshot.channel.endsWith("comments")) return null;
  const result = await client
    .from("agent_runs")
    .select("agent_id,metadata")
    .eq("organization_id", organizationId)
    .eq("metadata->>meta_dispatch_status", "sent")
    .eq("metadata->>social_private_recipient_id", snapshot.externalUserId)
    .eq("metadata->>externalAccountId", snapshot.externalAccountId)
    .eq(
      "metadata->>channel",
      snapshot.channel === "instagram_direct"
        ? "instagram_comments"
        : "facebook_comments",
    )
    .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (result.error)
    throw new Error("Não foi possível confirmar a origem da conversa privada.");
  const rule = storedCommentAutomation(
    result.data?.metadata?.comment_automation,
  );
  return rule && result.data
    ? {
        agentId: result.data.agent_id as string,
        continueWithAgent: rule.continueWithAgent,
      }
    : null;
}
