import { applyCloneMemoryOperation, attachCloneLessonOutcomes, type CloneMemoryOperation } from "./clone-lessons-server";
import { validateAgentChannelSelection } from "@/lib/agents/channel-availability-server";
import { fetchWhatsappOutbound, type WhatsappOutboundScope } from "@/lib/whatsapp/outbound-delivery";
import "server-only";
import { applyActivityQualification, applyActivitySetup, resolveWhatsappBehaviorSettings, shouldApplyActivitySetup } from "./activity-setup";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import {
  defaultAgentChannelConfig,
  disableMetaAgentChannels,
  normalizeAgentChannelConfig,
  type AgentChannelConfig,
} from "@/lib/agents/multichannel";
import {
  agentResponsibleHumanMetadataKey,
  agentResponsibleHumansMetadataKey,
  mergeResponsibleHumansIntoBehaviorConfig,
  normalizeAgentResponsibleHumans,
  readAgentResponsibleHuman,
  readAgentResponsibleHumans,
  serializeAgentResponsibleHuman,
  serializeAgentResponsibleHumans,
  type AgentResponsibleHuman,
} from "@/lib/agents/responsible-human";
import {
  resolveMetaSocialChannelsEntitlement,
  type PlanFeatureEntitlement,
} from "@/lib/billing/plan-entitlements";
import { assertBillableAccess, getOrganizationPlanLimits } from "@/lib/billing/trial";
import { listWhatsappAudioVoices, type WhatsappAudioVoiceState } from "@/lib/elevenlabs/voices";
import { generateConnectyVoiceAudio, type GeneratedConnectyVoiceAudio } from "@/lib/voice/tts";
import {
  leadQualificationConfigKey,
  markLeadQualificationConfigConfigured,
  normalizeLeadQualificationConfig,
  type LeadQualificationConfig,
} from "@/lib/leads/qualification";
import { decryptCredentialValue, encryptCredentialValue, previewCredentialValue } from "@/lib/security/credentials-crypto";
import type { CurrentOrganization } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import type { OrganizationLocation } from "@/lib/company-locations/shared";
import { listOrganizationLocations, replaceOrganizationLocations } from "@/lib/company-locations/server";
import { buildTrackedLinkUrl } from "@/lib/tracking/tracked-links";
import { resolveUazapiWhatsappStatus } from "@/lib/uazapi/status";
import { getOrganizationSalesCatalogSettings, listOrganizationSalesCatalog } from "@/lib/client-os/sales-catalog";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import {
  defaultWhatsappAgentPrompt,
  defaultWhatsappBehaviorConfig,
  defaultWhatsappGlobalPrompt,
  mergeWhatsappHandoffNotificationSettings,
  normalizeWhatsappCloneMemory,
  normalizeWhatsappCloneProfile,
  normalizeWhatsappBehaviorSettings,
  type WhatsappBehaviorConfig,
  type WhatsappCloneMemory,
  type WhatsappCloneProfile,
} from "./agent-behavior";
import {
  buildAgentPromptFromTemplate,
  normalizeAgentPromptBuilderConfig,
  promptBuilderMetadataKey,
  type AgentPromptBuilderConfig,
} from "./agent-prompt-templates";
import {
  describeWhatsappHandoffNotificationResult,
  processWhatsappHandoffNotification,
} from "./handoff-notifications";
import {
  normalizeCloneHumanizationMetrics,
  type CloneHumanizationMetric,
} from "./clone-humanization";
import {
  enqueueWhatsappCloneProfileImport,
  normalizeWhatsappCloneProfileImportStatus,
  type WhatsappCloneProfileImportStatus,
} from "./clone-profile-history";
import {
  appendConnectionDiagnosticEvent,
  extractWhatsappPairCode,
  isPasskeyDisconnectReason,
  readConnectionDiagnostics,
  resolveConnectionDiagnosticEventType,
  type WhatsappConnectionDiagnostics,
} from "./connection-diagnostics";
import {
  deleteUazapiProviderInstance,
  type UazapiProviderInstanceDeleteResult,
} from "./uazapi-instance-cleanup";
import { loadUazapiCredentials, type UazapiCredentials } from "./uazapi-credentials";

type JsonRecord = Record<string, unknown>;

const outboundAudioDeliveryTimeoutMs = 30000;

type WhatsappStatus = "draft" | "qr_pending" | "connected" | "disconnected" | "blocked" | "error" | "archived";

export type ClientWhatsappAgentAutomationRoles = {
  signup_whatsapp_verification: boolean;
  trial_welcome: boolean;
  trial_conversion: boolean;
};

type WhatsappInstanceRow = {
  id: string;
  organization_id: string;
  owner_user_id: string | null;
  provider: string;
  provider_instance_id: string | null;
  phone_number: string | null;
  display_name: string | null;
  status: WhatsappStatus;
  qr_status: string | null;
  instance_token_preview: string | null;
  instance_token_encrypted: string | null;
  webhook_url: string | null;
  webhook_configured_at: string | null;
  last_synced_at: string | null;
  last_heartbeat_at: string | null;
  last_message_at: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  metadata: JsonRecord | null;
  updated_at: string;
};

type AgentRow = {
  id: string;
  organization_id: string;
  sector_code: string | null;
  sector_name: string | null;
  agent_code: string | null;
  prompt: string | null;
  persona_name: string | null;
  name: string;
  avatar_url: string | null;
  avatar_alt: string | null;
  updated_at: string | null;
  created_at: string | null;
  metadata: JsonRecord | null;
};

type AgentRunAlertRow = {
  id: string;
  agent_id: string | null;
  organization_id: string | null;
  run_status: string | null;
  input_summary: string | null;
  output_summary: string | null;
  metadata: JsonRecord | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string | null;
};

type KnowledgeMemoryRow = {
  id: string;
  title: string;
  content: string;
  tags: string[];
  metadata: JsonRecord | null;
  created_at: string | null;
};

export type ClientKnowledgeFile = {
  id: string;
  title: string;
  fileName: string;
  contentType: string | null;
  size: number | null;
  storageUrl: string | null;
  createdAt: string | null;
};

export type ClientTrackedLinkButton = {
  id: string;
  label: string;
  url: string;
  tag: string;
  trackingUrl: string;
  clicks: number;
  createdAt: string | null;
};

export type ClientWhatsappRuntimeAlert = {
  id: string;
  kind: "internal_instance_block";
  tone: "warning";
  title: string;
  message: string;
  runId: string;
  conversationId: string | null;
  whatsappInstanceId: string | null;
  providerChatId: string | null;
  phoneNumber: string | null;
  occurredAt: string | null;
  inputPreview: string | null;
  outputSummary: string | null;
};

export type ClientCloneRealTestEvent = {
  id: string;
  title: string;
  summary: string;
  score: number | null;
  humanizationScore: number | null;
  humanizationMetrics: CloneHumanizationMetric[];
  reviewFlags: string[];
  outboundMessages: number;
  outboundModes: string[];
  linkCount: number;
  usedSharedCompanyContext: boolean;
  cloneProfileEnabled: boolean;
  createdAt: string | null;
};

export type ClientCloneRealTestSummary = {
  total: number;
  averageScore: number | null;
  lastScore: number | null;
  reviewCount: number;
  lastEventAt: string | null;
  events: ClientCloneRealTestEvent[];
};

export type ClientWhatsappState = {
  defaultResponsible?: { name: string; phone: string };
  /** Conversas que o agente usou para aprender, por dia (últimos 30 dias). Vem do registro de consumo. */
  learningHistory?: Array<{ day: string; count: number }>;
  instance: {
    id: string;
    provider: "uazapi";
    status: WhatsappStatus;
    phoneNumber: string | null;
    displayName: string | null;
    profileImageUrl: string | null;
    connectedAt: string | null;
    disconnectedAt: string | null;
    lastSyncedAt: string | null;
    lastHeartbeatAt: string | null;
    lastMessageAt: string | null;
    tokenReady: boolean;
    connectionDiagnostics: WhatsappConnectionDiagnostics;
  } | null;
  agent: {
    id: string;
    companyId?: string;
    sectorCode?: string | null;
    sectorName?: string | null;
    name: string;
    internalName?: string;
    avatarUrl: string | null;
    avatarAlt: string | null;
    roleTitle?: string | null;
    description?: string | null;
    status?: string | null;
    prompt: string;
    promptPreview: string;
    promptTemplateConfig: AgentPromptBuilderConfig;
    cloneProfile: WhatsappCloneProfile;
    cloneMemory: WhatsappCloneMemory;
    cloneProfileImport: WhatsappCloneProfileImportStatus;
    qualification: LeadQualificationConfig;
    channelConfig: AgentChannelConfig;
    automationRoles?: ClientWhatsappAgentAutomationRoles;
    responsibleHuman: AgentResponsibleHuman;
    responsibleHumans: AgentResponsibleHuman[];
    updatedAt: string | null;
  } | null;
  globalAgent: {
    id: string;
    name: string;
    prompt: string;
    promptPreview: string;
    updatedAt: string | null;
  };
  behavior: WhatsappBehaviorConfig;
  audio: WhatsappAudioVoiceState;
  knowledge: {
    files: ClientKnowledgeFile[];
  };
  linkButtons: ClientTrackedLinkButton[];
  companyLocations: OrganizationLocation[];
  salesCatalog: ClientSalesCatalogItem[];
  cloneTest: ClientCloneRealTestSummary;
  runtimeAlerts: ClientWhatsappRuntimeAlert[];
  capability: {
    canConnect: boolean;
    schemaReady: boolean;
    message: string | null;
    metaSocialChannels: PlanFeatureEntitlement;
  };
};

export type ClientWhatsappActionResult = {
  state: ClientWhatsappState;
  notice: {
    tone: "success" | "warning" | "error";
    message: string;
  };
  qrCode: string | null;
  pairCode: string | null;
};

export type ClientWhatsappMigrationCredentialKind = "serverUrl" | "instanceToken";

export type ClientWhatsappMigrationCredentialResult = {
  value: string;
  notice: {
    tone: "success" | "warning" | "error";
    message: string;
  };
};

const whatsappAgentCode = "agente-whatsapp-sistema";
const whatsappGlobalAgentCode = "agente-whatsapp-global";
const maxPromptLength = 8000;
const maxAgentNameLength = 80;
const agentSelectColumns = "id, organization_id, sector_code, sector_name, agent_code, prompt, persona_name, name, avatar_url, avatar_alt, updated_at, created_at, metadata";

function normalizeWorkspaceAgentName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");

  if (name.length < 2) {
    throw new Error("Informe o nome do agente.");
  }

  if (name.length > maxAgentNameLength) {
    throw new Error(`O nome do agente pode ter no maximo ${maxAgentNameLength} caracteres.`);
  }

  return name;
}

export async function getClientWhatsappState(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  client?: SupabaseClient;
}): Promise<ClientWhatsappState> {
  const client = input.client ?? createServiceClient();
  const agent = await getWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const [rawInstance, globalAgent, knowledgeFiles, linkButtons, companyLocations, salesCatalog, cloneTest] = await Promise.all([
    getWorkspaceInstance(client, input.organization.id, agent),
    getOrCreateWorkspaceGlobalAgent(client, input.organization, input.userId),
    listWorkspaceKnowledge(client, input.organization.id),
    listWorkspaceLinkButtons(client, input.organization.id),
    listOrganizationLocations(client, input.organization.id),
    listOrganizationSalesCatalog(client, input.organization.id, 80, { promoteLegacyLinkButtons: true }),
    agent
      ? listOrganizationCloneRealTests(client, input.organization.id, agent.id)
      : Promise.resolve(emptyCloneRealTestSummary()),
  ]);

  const instance = rawInstance?.instance_token_encrypted && rawInstance.status !== "connected"
    ? await syncClientInstanceStatus(client, rawInstance).catch(() => rawInstance)
    : rawInstance;

  const behavior = getBehaviorConfig(globalAgent, instance, agent);
  // Show existing store preferences on first access, then persist them on this agent.
  const storeSettings = await getOrganizationSalesCatalogSettings(client, input.organization.id);
  const ownBehavior = normalizeWhatsappBehaviorSettings(readRecord(agent?.metadata)?.whatsapp_behavior_config);
  behavior.storefrontEnabled = ownBehavior.storefrontEnabled ?? storeSettings?.commerceAgent.enabled ?? false;
  behavior.storefrontMode = ownBehavior.storefrontMode ?? storeSettings?.commerceAgent.mode ?? "assistant";
  const [audio, runtimeAlerts, accountProfile, learningHistory] = await Promise.all([
    listWhatsappAudioVoices({ organizationId: input.organization.id, ownerUserId: input.userId, client }),
    listWhatsappRuntimeAlerts(client, {
      organizationId: input.organization.id,
      agentId: agent?.id ?? null,
      instanceId: instance?.id ?? null,
    }),
    client.from("profiles").select("full_name, phone_normalized").eq("id", input.userId).maybeSingle<{ full_name: string | null; phone_normalized: string | null }>(),
    agent ? listAgentLearningHistory(client, input.organization.id, agent.id) : Promise.resolve([]),
  ]);

  const built = buildState(input.organization, instance, agent, globalAgent, behavior, audio, knowledgeFiles, linkButtons, companyLocations, salesCatalog, cloneTest, runtimeAlerts);
  if (built.agent?.cloneMemory) built.agent.cloneMemory = await attachCloneLessonOutcomes(client, input.organization.id, built.agent.cloneMemory).catch(() => built.agent!.cloneMemory);
  return {
    ...built,
    learningHistory,
    ...(accountProfile.data?.full_name && accountProfile.data.phone_normalized
      ? { defaultResponsible: { name: accountProfile.data.full_name, phone: accountProfile.data.phone_normalized } } : {}),
  };
}

export async function listWhatsappRuntimeAlerts(
  client: SupabaseClient,
  input: {
    organizationId?: string | null;
    agentId?: string | null;
    instanceId?: string | null;
    limit?: number;
  },
): Promise<ClientWhatsappRuntimeAlert[]> {
  const limit = Math.min(Math.max(input.limit ?? 3, 1), 10);

  if (!input.organizationId && !input.agentId && !input.instanceId) {
    return [];
  }

  let query = client
    .from("agent_runs")
    .select("id, agent_id, organization_id, run_status, input_summary, output_summary, metadata, started_at, finished_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (input.organizationId) {
    query = query.eq("organization_id", input.organizationId);
  }

  if (input.agentId) {
    query = query.eq("agent_id", input.agentId);
  }

  const { data, error } = await query;

  if (error) {
    return [];
  }

  return ((data ?? []) as AgentRunAlertRow[])
    .filter((row) => isInternalInstanceRuntimeRun(row, input.instanceId ?? null))
    .slice(0, limit)
    .map(mapInternalInstanceRuntimeAlert);
}

export async function connectClientWhatsapp(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  connectPhone?: string | null;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  await assertBillableAccess({ organizationId: input.organization.id, client });
  const existing = await getWorkspaceInstance(client, input.organization.id, agent);

  if (!existing) {
    await assertClientCanCreateWhatsappInstance(client, input.organization.id);
  }

  const credentials = await loadUazapiCredentials(client);
  const connectPhone = normalizePhone(input.connectPhone);
  const connectionMode = connectPhone ? "phone" : "qr";
  const connectStartedAt = new Date().toISOString();
  const connectPayload: JsonRecord = {
    browser: "auto",
    systemName: "ConnectyHub",
    // New pairings ask the phone for a full year of history (more material for "Aprender com meu histórico").
    // An already paired number reconnects without a history request.
    history_days: 365,
    ...(connectPhone ? { phone: connectPhone } : {}),
  };
  let instance = existing?.instance_token_encrypted
    ? existing
    : existing?.provider_instance_id
      ? await recoverProviderInstanceToken(client, credentials, existing) ?? await createProviderInstance(client, credentials, input.organization, agent, input.userId)
      : await createProviderInstance(client, credentials, input.organization, agent, input.userId);
  let token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("A instancia existe, mas o token seguro nao esta disponivel. Sincronize ou recrie a conexao.");
  }

  let connectResult = await callUazapi(credentials, "/instance/connect", {
    method: "POST",
    token,
    body: connectPayload,
    tolerateError: true,
  });

  if (!connectResult.ok && isInvalidInstanceTokenResponse(connectResult)) {
    await markWorkspaceInstanceDisconnected(client, instance, {
      action: "connect_invalid_token",
      clearToken: true,
      providerData: connectResult.data,
      reason: "invalid_instance_token",
    });

    instance = await createProviderInstance(client, credentials, input.organization, agent, input.userId);
    token = decryptInstanceToken(instance);

    if (!token) {
      throw new Error("A nova instancia foi criada, mas o token seguro nao esta disponivel.");
    }

    connectResult = await callUazapi(credentials, "/instance/connect", {
      method: "POST",
      token,
      body: connectPayload,
      tolerateError: true,
    });
  }

  if (!connectResult.ok) {
    throw new Error(readProviderError(connectResult.data) ?? `O servidor do WhatsApp respondeu status ${connectResult.status}.`);
  }

  const status = resolveUazapiWhatsappStatus(connectResult.data, "qr_pending");
  const qrCode = normalizeQrCode(findString(connectResult.data, ["qrcode", "qrCode", "qr", "base64"]));
  const pairCode = extractWhatsappPairCode(connectResult.data);
  const qrCodeForPanel = connectionMode === "phone" ? null : qrCode;
  const missingPairCodeForPhone = connectionMode === "phone" && !pairCode;
  const pendingConnection = status !== "connected" && Boolean(qrCode || pairCode);
  const connectionEventType = resolveConnectionDiagnosticEventType({
    defaultType: "connect_response",
    providerPayload: connectResult.data,
    resolvedStatus: status,
  });
  let connectionMetadata = appendConnectionDiagnosticEvent(instance.metadata, {
    type: "connect_requested",
    mode: connectionMode,
    phone: connectPhone,
    at: connectStartedAt,
    providerPayload: connectPayload,
  });
  connectionMetadata = appendConnectionDiagnosticEvent(connectionMetadata, {
    type: connectionEventType,
    mode: connectionMode,
    providerStatus: connectResult.status,
    providerPayload: connectResult.data,
  });
  const phoneNumber = normalizePhone(findString(connectResult.data, ["owner", "phone", "number", "phone_number"]) ?? connectPhone ?? instance.phone_number);
  const profileData = status === "connected" ? await getConnectedProfileData(credentials, token) : null;
  const avatarData = status === "connected" && phoneNumber ? await getConnectedAvatarData(credentials, token, phoneNumber) : null;
  const displayName = findString(connectResult.data, ["profileName", "displayName", "name"]) ?? findString(profileData, ["profileName", "displayName", "businessName", "name"]) ?? instance.display_name;
  const profileImageUrl = extractProfileImageUrl(connectResult.data) ?? extractProfileImageUrl(profileData) ?? extractProfileImageUrl(avatarData) ?? readProfileImageUrl(instance);
  const now = new Date().toISOString();
  const connectedAt = status === "connected" ? now : instance.connected_at;
  const webhookResult = await configureClientWebhook(credentials, token, instance.provider_instance_id);

  await client
    .from("whatsapp_instances")
    .update({
      status: pendingConnection ? "qr_pending" : status,
      qr_status: pairCode ? "pair_code" : qrCodeForPanel ? "available" : null,
      phone_number: phoneNumber,
      display_name: displayName,
      connected_at: connectedAt,
      disconnected_at: null,
      webhook_url: credentials.webhookUrl,
      webhook_configured_at: webhookResult.ok ? now : instance.webhook_configured_at,
      last_synced_at: now,
      metadata: {
        ...connectionMetadata,
        ...buildAgentInstanceMetadata(input.organization, agent),
        ...(profileImageUrl ? { profile_image_url: profileImageUrl, profile_image_synced_at: now } : {}),
        webhook_status: webhookResult.ok ? "configured" : "not_configured",
        webhook_error: webhookResult.ok ? null : webhookResult.reason,
        last_client_action: "connect",
        last_connect_request: sanitizeProviderData(connectPayload),
        last_connect_response: sanitizeProviderData(connectResult.data),
        ...(profileData ? { last_profile_response: sanitizeProviderData(profileData) } : {}),
        ...(avatarData ? { last_avatar_response: sanitizeProviderData(avatarData) } : {}),
      },
    })
    .eq("id", instance.id);

  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
  revalidatePath("/dashboard/whatsapp");

  return {
    state,
    notice: {
      tone: pendingConnection ? "warning" : "success",
      message: pairCode
          ? "Use o codigo de pareamento no WhatsApp para concluir a conexao."
        : qrCodeForPanel
          ? "Escaneie o QR Code para concluir a conexao."
        : missingPairCodeForPhone
          ? "A Uazapi nao retornou codigo de pareamento para esse telefone. Confira o numero com DDI e gere o codigo novamente."
          : "WhatsApp conectado ou em processo de conexao.",
    },
    qrCode: qrCodeForPanel,
    pairCode,
  };
}

async function assertClientCanCreateWhatsappInstance(client: SupabaseClient, organizationId: string) {
  const limits = await getOrganizationPlanLimits({ organizationId, client });
  const { count, error } = await client
    .from("whatsapp_instances")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .neq("status", "archived");

  if (error) {
    throw new Error(`Nao foi possivel validar limite de WhatsApp: ${error.message}`);
  }

  const currentCount = count ?? 0;

  if (currentCount >= limits.whatsappInstanceLimit) {
    throw new Error(
      `Seu plano permite ${limits.whatsappInstanceLimit} WhatsApp${limits.whatsappInstanceLimit === 1 ? "" : "s"} conectado${limits.whatsappInstanceLimit === 1 ? "" : "s"}. Para conectar outro numero, escolha um plano maior.`,
    );
  }
}

export async function refreshClientWhatsappStatus(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const credentials = await loadUazapiCredentials(client);
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);
  const token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("Conexao sem token seguro. Conecte o WhatsApp novamente.");
  }

  const result = await callUazapi(credentials, "/instance/status", { method: "GET", token, tolerateError: true });

  if (!result.ok) {
    if (isInvalidInstanceTokenResponse(result)) {
      await markWorkspaceInstanceDisconnected(client, instance, {
        action: "refresh_invalid_token",
        clearToken: true,
        providerData: result.data,
        reason: "invalid_instance_token",
      });

      const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
      revalidatePath("/dashboard/whatsapp");

      return {
        state,
        notice: {
          tone: "warning",
          message: "WhatsApp desconectado no celular. Gere um novo QR Code para reconectar.",
        },
        qrCode: null,
        pairCode: null,
      };
    }

    throw new Error(readProviderError(result.data) ?? `O servidor do WhatsApp respondeu status ${result.status}.`);
  }

  const status = resolveUazapiWhatsappStatus(result.data);
  const qrCode = normalizeQrCode(findString(result.data, ["qrcode", "qrCode", "qr", "base64"]));
  const pairCode = extractWhatsappPairCode(result.data);
  const pendingConnection = status !== "connected" && Boolean(qrCode || pairCode);
  const lastDisconnectReason = findString(result.data, ["lastDisconnectReason", "last_disconnect_reason", "disconnectReason", "disconnect_reason"]);
  const connectionEventType = resolveConnectionDiagnosticEventType({
    defaultType: "status_poll",
    providerPayload: result.data,
    resolvedStatus: status,
  });
  const connectionMetadata = appendConnectionDiagnosticEvent(instance.metadata, {
    type: connectionEventType,
    providerStatus: result.status,
    providerPayload: result.data,
  });
  const phoneNumber = normalizePhone(findString(result.data, ["owner", "phone", "number", "phone_number"]) ?? instance.phone_number);
  const profileData = status === "connected" ? await getConnectedProfileData(credentials, token) : null;
  const avatarData = status === "connected" && phoneNumber ? await getConnectedAvatarData(credentials, token, phoneNumber) : null;
  const displayName = findString(result.data, ["profileName", "displayName", "name"]) ?? findString(profileData, ["profileName", "displayName", "businessName", "name"]) ?? instance.display_name;
  const profileImageUrl = extractProfileImageUrl(result.data) ?? extractProfileImageUrl(profileData) ?? extractProfileImageUrl(avatarData) ?? readProfileImageUrl(instance);
  const now = new Date().toISOString();
  const webhookResult = status === "connected"
    ? await configureClientWebhook(credentials, token, instance.provider_instance_id)
    : null;

  await client
    .from("whatsapp_instances")
    .update({
      status: pendingConnection ? "qr_pending" : status,
      qr_status: qrCode ? "available" : pairCode ? "pair_code" : null,
      phone_number: phoneNumber,
      display_name: displayName,
      connected_at: status === "connected" ? instance.connected_at ?? now : instance.connected_at,
      disconnected_at: status === "disconnected" ? now : instance.disconnected_at,
      webhook_url: status === "connected" ? credentials.webhookUrl : instance.webhook_url,
      webhook_configured_at: webhookResult?.ok ? now : instance.webhook_configured_at,
      last_heartbeat_at: now,
      last_synced_at: now,
      metadata: {
        ...connectionMetadata,
        ...buildAgentInstanceMetadata(input.organization, agent),
        ...(profileImageUrl ? { profile_image_url: profileImageUrl, profile_image_synced_at: now } : {}),
        ...(webhookResult
          ? {
              webhook_status: webhookResult.ok ? "configured" : "not_configured",
              webhook_error: webhookResult.ok ? null : webhookResult.reason,
            }
          : {}),
        last_client_action: "refresh_status",
        last_status_response: sanitizeProviderData(result.data),
        last_disconnect_reason: lastDisconnectReason,
        ...(profileData ? { last_profile_response: sanitizeProviderData(profileData) } : {}),
        ...(avatarData ? { last_avatar_response: sanitizeProviderData(avatarData) } : {}),
      },
    })
    .eq("id", instance.id);

  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
  revalidatePath("/dashboard/whatsapp");

  return {
    state,
    notice: {
      tone: state.instance?.status === "connected" ? "success" : "warning",
      message: state.instance?.status === "connected"
        ? "WhatsApp conectado."
        : isPasskeyDisconnectReason(lastDisconnectReason)
          ? "Esta conta pediu uma verificacao extra por chave de acesso. Se o reset nao resolver, use uma conexao assistida por migracao de sessao."
        : pairCode
          ? "Codigo de pareamento atualizado."
          : "Status atualizado. Conexao ainda nao esta ativa.",
    },
    qrCode: state.instance?.status === "connected" ? null : qrCode,
    pairCode: state.instance?.status === "connected" ? null : pairCode,
  };
}

export async function getClientWhatsappMigrationCredential(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  credential: ClientWhatsappMigrationCredentialKind;
  client?: SupabaseClient;
}): Promise<ClientWhatsappMigrationCredentialResult> {
  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);

  assertPasskeyMigrationAllowed(instance);

  const credentials = await loadUazapiCredentials(client);

  if (input.credential === "serverUrl") {
    return {
      value: credentials.baseUrl,
      notice: { tone: "success", message: "Server URL copiada. Cole este valor na extensao de migracao." },
    };
  }

  const token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("Token da instancia indisponivel. Tente resetar a conexao antes de migrar.");
  }

  const now = new Date().toISOString();
  const metadata = instance.metadata ?? {};
  await client
    .from("whatsapp_instances")
    .update({
      metadata: {
        ...metadata,
        passkey_migration_token_copied_at: now,
        passkey_migration_token_copied_by: input.userId,
        passkey_migration_token_copy_count: (readNumber(metadata.passkey_migration_token_copy_count) ?? 0) + 1,
      },
    })
    .eq("id", instance.id);

  return {
    value: token,
    notice: { tone: "success", message: "Instance Token copiado. Use apenas na extensao de migracao indicada." },
  };
}

export async function disconnectClientWhatsapp(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const credentials = await loadUazapiCredentials(client);
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);

  const deleteResult = await deleteUazapiProviderInstance({
    credentials,
    providerInstanceId: instance.provider_instance_id,
    token: decryptInstanceToken(instance),
  });

  if (!deleteResult.providerDeleted && !deleteResult.skipped) {
    const providerMessage = readProviderError(deleteResult.providerResponse);
    throw new Error(providerMessage ?? "Nao foi possivel excluir a conexao no servidor do WhatsApp. Ela foi mantida para evitar divergencia.");
  }

  await archiveWorkspaceInstanceAfterProviderDelete(client, instance, {
    actorId: input.userId,
    action: "manual_disconnect_delete",
    reason: "manual_disconnect",
    providerDeleteResult: deleteResult,
  });

  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
  revalidatePath("/dashboard/whatsapp");

  return {
    state,
    notice: {
      tone: "success",
      message: "Conexao WhatsApp removida. Gere um novo QR Code para criar uma nova instancia.",
    },
    qrCode: null,
    pairCode: null,
  };
}

export async function resetClientWhatsappConnection(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  connectPhone?: string | null;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const connectPhone = normalizePhone(input.connectPhone);

  if (input.connectPhone && (!connectPhone || connectPhone.length < 10)) {
    throw new Error("Informe o telefone com DDI usando apenas numeros.");
  }

  const client = input.client ?? createServiceClient();
  const credentials = await loadUazapiCredentials(client);
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const existing = await getWorkspaceInstance(client, input.organization.id, agent);

  if (!existing) {
    throw new Error("Gere uma conexao WhatsApp antes de usar o reset.");
  }

  let instance = existing;
  let token = decryptInstanceToken(instance);

  if (!token && instance.provider_instance_id) {
    instance = await recoverProviderInstanceToken(client, credentials, instance) ?? instance;
    token = decryptInstanceToken(instance);
  }

  if (token) {
    const resetResult = await callUazapi(credentials, "/instance/reset", {
      method: "POST",
      token,
      tolerateError: true,
    });

    if (resetResult.ok) {
      await recordWorkspaceConnectionReset(client, instance, resetResult);
      await sleep(6000);
    } else if (isInvalidInstanceTokenResponse(resetResult) || isNotReconnectableResetResponse(resetResult)) {
      await markWorkspaceInstanceDisconnected(client, instance, {
        action: isInvalidInstanceTokenResponse(resetResult) ? "reset_invalid_token" : "reset_not_reconnectable",
        clearToken: isInvalidInstanceTokenResponse(resetResult),
        providerData: resetResult.data,
        reason: isInvalidInstanceTokenResponse(resetResult) ? "invalid_instance_token" : "not_reconnectable",
      });
      await createProviderInstance(client, credentials, input.organization, agent, input.userId, {
        forceNew: true,
        replacingInstance: instance,
        replacementProviderData: resetResult.data,
        replacementReason: isInvalidInstanceTokenResponse(resetResult) ? "reset_invalid_token" : "reset_not_reconnectable",
      });
    } else {
      throw new Error(readProviderError(resetResult.data) ?? `O servidor do WhatsApp respondeu status ${resetResult.status}.`);
    }
  } else {
    await createProviderInstance(client, credentials, input.organization, agent, input.userId, {
      forceNew: true,
      replacingInstance: instance,
      replacementReason: "missing_instance_token",
    });
  }

  const result = await connectClientWhatsapp({
    organization: input.organization,
    userId: input.userId,
    agentId: agent.id,
    connectPhone,
    client,
  });

  return {
    ...result,
    notice: {
      tone: result.notice?.tone ?? "success",
      message: result.pairCode
        ? "Sessao resetada. Use o codigo de pareamento para concluir."
        : result.qrCode
          ? "Sessao resetada. Escaneie o novo QR Code para concluir."
        : connectPhone
          ? result.notice?.message ?? "Sessao resetada, mas o provedor nao retornou codigo de pareamento."
          : "Sessao resetada e reconexao iniciada.",
    },
  };
}

export async function sendClientWhatsappTest(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  phone: string;
  text: string;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const phone = normalizePhone(input.phone);
  const text = input.text.trim();

  if (!phone || phone.length < 10) {
    throw new Error("Informe um numero com DDD para enviar o teste.");
  }

  if (!text) {
    throw new Error("Escreva a mensagem de teste.");
  }

  const client = input.client ?? createServiceClient();
  const credentials = await loadUazapiCredentials(client);
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);
  const globalAgent = await getOrCreateWorkspaceGlobalAgent(client, input.organization, input.userId);
  const behavior = getBehaviorConfig(globalAgent, instance, agent);
  const token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de enviar mensagens.");
  }

  let deliveryMode: "text" | "audio" = "text";
  let generatedAudio: GeneratedConnectyVoiceAudio | null = null;

  if (behavior.responseMode === "audio") {
    deliveryMode = "audio";
    generatedAudio = await generateConnectyVoiceAudio({
      organizationId: input.organization.id,
      userId: input.userId,
      text,
      voiceId: behavior.audioVoiceId || null,
      voicePublicOwnerId: behavior.audioVoicePublicOwnerId || null,
      voiceName: behavior.audioVoiceName || null,
      voiceSource: behavior.audioVoiceSource || null,
      modelId: behavior.audioModelId || null,
      studioSettings: behavior.audioStudioSettings,
      source: "whatsapp_test",
      metadata: {
        agentId: agent.id,
        agentScope: "customer",
        whatsappInstanceId: instance.id,
        testPhone: phone,
        audioVoiceName: behavior.audioVoiceName || null,
      },
      client,
    });

    await callUazapi(credentials, "/send/media", {
      outbound: { instanceId: instance.id, client },
      method: "POST",
      token,
      timeoutMs: outboundAudioDeliveryTimeoutMs,
      body: {
        number: phone,
        type: "ptt",
        file: generatedAudio.audioUrl,
        track_source: "connectyhub",
        track_id: `client_test_audio_${Date.now()}`,
      },
    });
  } else {
    await callUazapi(credentials, "/send/text", {
      outbound: { instanceId: instance.id, client },
      method: "POST",
      token,
      body: {
        number: phone,
        text,
        linkPreview: true,
        track_source: "connectyhub",
        track_id: `client_test_${Date.now()}`,
      },
    });
  }

  await client
    .from("whatsapp_instances")
    .update({
      last_message_at: new Date().toISOString(),
      metadata: {
        ...(instance.metadata ?? {}),
        last_client_action: "send_test",
        last_test_delivery_mode: deliveryMode,
        last_test_audio_media_id: generatedAudio?.mediaId ?? null,
        last_test_audio_object_key: generatedAudio?.objectKey ?? null,
      },
    })
    .eq("id", instance.id);

  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });

  return {
    state,
    notice: { tone: "success", message: deliveryMode === "audio" ? "Audio de teste enviado." : "Mensagem de teste enviada." },
    qrCode: null,
    pairCode: null,
  };
}

export async function sendClientWhatsappHandoffNotificationTest(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  behavior?: unknown;
  responsibleHumans?: unknown;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);
  const globalAgent = await getOrCreateWorkspaceGlobalAgent(client, input.organization, input.userId);
  const behaviorDraft = normalizeWhatsappBehaviorSettings(input.behavior ?? getBehaviorConfig(globalAgent, instance, agent));
  const responsibleHumans = normalizeAgentResponsibleHumans(input.responsibleHumans, {
    requireAtLeastOne: true,
    requireName: true,
    fallback: readAgentResponsibleHumans(agent.metadata),
  });
  const behavior = mergeResponsibleHumansIntoBehaviorConfig(
    mergeWhatsappHandoffNotificationSettings(getBehaviorConfig(globalAgent, instance, agent), behaviorDraft),
    responsibleHumans,
  );
  const token = decryptInstanceToken(instance);

  if (!token) {
    throw new Error("Conecte o WhatsApp antes de testar o aviso humano.");
  }

  if (!behavior.humanHandoffNotificationNumbers.trim()) {
    throw new Error("Cadastre pelo menos um responsavel humano com WhatsApp antes de testar.");
  }

  const requestedAt = new Date().toISOString();
  const notificationResult = await processWhatsappHandoffNotification({
    client,
    data: {
      organizationId: input.organization.id,
      whatsappInstanceId: instance.id,
      test: true,
      notificationNumbers: behavior.humanHandoffNotificationNumbers,
      notificationCooldownMinutes: behavior.humanHandoffNotificationCooldownMinutes,
      requestedByUserId: input.userId,
      requestText: "Teste de aviso de atendimento humano.",
      requestedAt,
      source: "client_dashboard_test",
    },
  });
  const resultMessage = describeWhatsappHandoffNotificationResult(notificationResult);

  if (notificationResult.status !== "sent") {
    throw new Error(resultMessage);
  }

  await persistClientHandoffNotificationSettings(client, agent, behavior, input.userId, requestedAt);

  await client
    .from("whatsapp_instances")
    .update({
      metadata: {
        ...(instance.metadata ?? {}),
        behavior_config: behavior,
        behavior_updated_at: requestedAt,
        behavior_updated_by: input.userId,
        last_client_action: "send_handoff_test",
        last_handoff_test_sent_at: requestedAt,
        last_handoff_test_result: notificationResult,
      },
    })
    .eq("id", instance.id);

  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });

  return {
    state,
    notice: { tone: "success", message: resultMessage },
    qrCode: null,
    pairCode: null,
  };
}

async function persistClientHandoffNotificationSettings(
  client: SupabaseClient,
  agent: AgentRow,
  behavior: WhatsappBehaviorConfig,
  userId: string,
  updatedAt: string,
) {
  const { error: agentError } = await client
    .from("agent_registry")
    .update({
      metadata: {
        ...(agent.metadata ?? {}),
        whatsapp_behavior_config: behavior,
        prompt_control: {
          ...(readRecord(readRecord(agent.metadata)?.prompt_control) ?? {}),
          last_updated_at: updatedAt,
          last_updated_by: userId,
          source: "client_dashboard_handoff_test",
        },
      },
    })
    .eq("id", agent.id);

  if (agentError) {
    throw new Error(`Nao foi possivel salvar o aviso humano: ${agentError.message}`);
  }
}

export async function generateClientWhatsappCloneProfileFromHistory(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  maxChats?: number;
  maxMessagesPerChat?: number;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const instance = await requireWorkspaceInstance(client, input.organization.id, agent);

  if (!instance.instance_token_encrypted) {
    throw new Error("Reconecte o WhatsApp deste agente antes de gerar o DNA pelo historico.");
  }

  await enqueueWhatsappCloneProfileImport({
    scope: "client",
    agentId: agent.id,
    organizationId: input.organization.id,
    instanceId: instance.id,
    requestedBy: input.userId,
    maxChats: input.maxChats,
    maxMessagesPerChat: input.maxMessagesPerChat,
    client,
  });

  const state = await getClientWhatsappState({
    organization: input.organization,
    userId: input.userId,
    agentId: agent.id,
    client,
  });

  return {
    state,
    notice: {
      tone: "success",
      message: "Analise do historico enviada para o Inngest. O DNA sera preenchido quando terminar.",
    },
    qrCode: null,
    pairCode: null,
  };
}

export async function updateClientWhatsappCloneMemory(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  operation: CloneMemoryOperation;
  client?: SupabaseClient;
}): Promise<ClientWhatsappActionResult> {
  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  await applyCloneMemoryOperation(client, { agentId: agent.id, organizationId: input.organization.id, operation: input.operation });
  const state = await getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
  return {
    state,
    notice: { tone: "success", message: input.operation.kind === "discard_lesson" ? "Aprendizado descartado. O agente não usa mais essa regra." : "Aprendizados antigos apagados." },
    qrCode: null,
    pairCode: null,
  };
}

export async function updateClientWhatsappPrompt(input: {
  organization: CurrentOrganization;
  userId: string;
  agentId?: string | null;
  agentName?: string;
  prompt?: string;
  agentPrompt?: string;
  globalPrompt?: string;
  behavior?: unknown;
  cloneProfile?: unknown;
  qualificationConfig?: unknown;
  channelConfig?: unknown;
  promptTemplateConfig?: unknown;
  companyLocations?: unknown;
  client?: SupabaseClient;
}): Promise<ClientWhatsappState> {
  const agentPrompt = (input.agentPrompt ?? input.prompt)?.trim();
  const hasAgentName = typeof input.agentName === "string";
  const nextAgentName = hasAgentName ? normalizeWorkspaceAgentName(input.agentName ?? "") : null;
  const globalPrompt = input.globalPrompt?.trim();
  const hasAgentPrompt = typeof agentPrompt === "string";
  const hasGlobalPrompt = typeof globalPrompt === "string";

  if (hasAgentPrompt && !agentPrompt) {
    throw new Error("O prompt do agente nao pode ficar vazio.");
  }

  if (hasGlobalPrompt && !globalPrompt) {
    throw new Error("O prompt global nao pode ficar vazio.");
  }

  if (hasAgentPrompt && agentPrompt.length > maxPromptLength) {
    throw new Error(`O prompt pode ter no maximo ${maxPromptLength} caracteres.`);
  }

  if (hasGlobalPrompt && globalPrompt.length > maxPromptLength) {
    throw new Error(`O prompt global pode ter no maximo ${maxPromptLength} caracteres.`);
  }

  const client = input.client ?? createServiceClient();
  const agent = await requireWorkspaceWhatsappAgent(client, input.organization.id, input.agentId);
  const agentForMetadata = hasAgentName && nextAgentName
    ? {
        ...agent,
        name: nextAgentName,
        persona_name: nextAgentName,
        avatar_alt: `Agente ${nextAgentName}`,
      }
    : agent;
  const [globalAgent, instance] = await Promise.all([
    getOrCreateWorkspaceGlobalAgent(client, input.organization, input.userId),
    getWorkspaceInstance(client, input.organization.id, agentForMetadata),
  ]);
  const resolvedInstance = instance && agentForMetadata ? await ensureInstanceAgentMetadata(client, instance, input.organization, agentForMetadata) : instance;
  let nextBehavior = normalizeWhatsappBehaviorSettings(input.behavior ?? getBehaviorConfig(globalAgent, resolvedInstance, agent));
  if (input.behavior !== undefined) {
    await assertWhatsappBehaviorVoiceAccess(client, {
      organizationId: input.organization.id,
      userId: input.userId,
      behavior: nextBehavior,
    });
  }
  const now = new Date().toISOString();
  const hasCloneProfile = input.cloneProfile !== undefined;
  let nextCloneProfile = hasCloneProfile
    ? normalizeWhatsappCloneProfile(input.cloneProfile)
    : getCloneProfileConfig(agent);
  const hasQualificationConfig = input.qualificationConfig !== undefined;
  let nextQualificationConfig = hasQualificationConfig
    ? markLeadQualificationConfigConfigured(input.qualificationConfig, now)
    : getLeadQualificationConfig(agent);
  const hasChannelConfig = input.channelConfig !== undefined;
  let nextChannelConfig = hasChannelConfig
    ? normalizeAgentChannelConfig(input.channelConfig)
    : getAgentChannelConfig(agent);
  if (hasChannelConfig) nextChannelConfig = await validateAgentChannelSelection(client, input.organization.id, nextChannelConfig, getAgentChannelConfig(agent));
  const hasPromptTemplateConfig = input.promptTemplateConfig !== undefined;
  const nextPromptTemplateConfig = hasPromptTemplateConfig
    ? normalizeAgentPromptBuilderConfig(input.promptTemplateConfig, { updatedAt: new Date().toISOString() })
    : getPromptTemplateConfig(agent);
  const previousTemplateConfig = getPromptTemplateConfig(agent);
  if (hasAgentPrompt && !hasPromptTemplateConfig && agentPrompt !== agent.prompt?.trim()) nextPromptTemplateConfig.mode = "manual";
  const appliesActivityProfile = hasPromptTemplateConfig && shouldApplyActivitySetup(previousTemplateConfig, nextPromptTemplateConfig);
  if (appliesActivityProfile) {
    const setup = applyActivitySetup({
      config: nextPromptTemplateConfig, agentName: nextAgentName || agent.name,
      previousTemplateId: previousTemplateConfig.profileVersion ? previousTemplateConfig.templateId : undefined,
      cloneProfile: nextCloneProfile, qualification: nextQualificationConfig, behavior: nextBehavior,
    });
    nextCloneProfile = setup.cloneProfile;
    nextQualificationConfig = setup.qualification;
    nextBehavior = setup.behavior;
  }
  if (nextCloneProfile.useAgentName) nextCloneProfile.displayName = nextAgentName || agent.name;
  const hasCompanyLocations = input.companyLocations !== undefined;

  if (hasChannelConfig) {
    const metaEntitlement = resolveMetaSocialChannelsEntitlement({
      planCode: input.organization.planCode, featureOverrides: input.organization.featureOverrides,
      organizationStatus: input.organization.status,
    });

    if (!metaEntitlement.allowed) {
      nextChannelConfig = disableMetaAgentChannels(nextChannelConfig);
    }
  }

  const responsibleHumans = readAgentResponsibleHumans(agent.metadata);
  const responsibleHuman = responsibleHumans[0] ?? readAgentResponsibleHuman(agent.metadata);
  const behaviorToSave = input.behavior !== undefined
    ? mergeResponsibleHumansIntoBehaviorConfig(nextBehavior, responsibleHumans)
    : nextBehavior;

  if (hasAgentName || hasAgentPrompt || hasQualificationConfig || input.behavior !== undefined || hasCloneProfile || hasChannelConfig || hasPromptTemplateConfig) {
    const promptToSave = nextPromptTemplateConfig.mode === "automatic"
      ? buildAgentPromptFromTemplate({ config: nextPromptTemplateConfig, companyName: input.organization.name, agentName: nextAgentName || agent.name })
      : hasAgentPrompt ? agentPrompt : agent.prompt?.trim() || defaultWhatsappAgentPrompt;
    if (promptToSave.length > maxPromptLength) throw new Error(`As instruções ultrapassam ${maxPromptLength} caracteres. Reduza as regras ou o complemento.`);
    const nextVersion = hasAgentPrompt ? await getNextPromptVersion(client, agent.id) : null;
    const { error } = await client
      .from("agent_registry")
      .update({
        ...(hasAgentName && nextAgentName
          ? {
              name: nextAgentName,
              persona_name: nextAgentName,
              avatar_alt: `Agente ${nextAgentName}`,
            }
          : {}),
        prompt: promptToSave,
        status: "needs_review",
        metadata: {
          ...(agent.metadata ?? {}),
          whatsapp_behavior_config: behaviorToSave,
          ...(input.behavior !== undefined
            ? {
                [agentResponsibleHumanMetadataKey]: serializeAgentResponsibleHuman(responsibleHuman),
                [agentResponsibleHumansMetadataKey]: serializeAgentResponsibleHumans(responsibleHumans),
              }
            : {}),
          whatsapp_clone_profile: nextCloneProfile,
          multichannel_config: nextChannelConfig,
          [promptBuilderMetadataKey]: nextPromptTemplateConfig,
          [leadQualificationConfigKey]: nextQualificationConfig,
          prompt_control: {
            last_updated_at: now,
            last_updated_by: input.userId,
            previous_length: agent.prompt?.length ?? 0,
            current_length: promptToSave.length,
            source: "client_dashboard",
          },
        },
      })
      .eq("id", agent.id);

    if (error) {
      throw new Error(`Nao foi possivel salvar o prompt: ${error.message}`);
    }

    if (nextVersion) {
      await client.from("agent_prompt_versions").insert({
        agent_id: agent.id,
        version_number: nextVersion,
        prompt: promptToSave,
        change_note: "Atualizado no painel do cliente",
        created_by: input.userId,
      });
    }
  }

  if (hasGlobalPrompt) {
    const nextGlobalVersion = hasGlobalPrompt ? await getNextPromptVersion(client, globalAgent.id) : null;
    const promptToSave = hasGlobalPrompt ? globalPrompt : globalAgent.prompt?.trim() || defaultWhatsappGlobalPrompt;
    const { error } = await client
      .from("agent_registry")
      .update({
        prompt: promptToSave,
        status: "needs_review",
        metadata: {
          ...(globalAgent.metadata ?? {}),
          prompt_control: {
            last_updated_at: now,
            last_updated_by: input.userId,
            previous_length: globalAgent.prompt?.length ?? 0,
            current_length: promptToSave.length,
            source: "client_dashboard",
          },
        },
      })
      .eq("id", globalAgent.id);

    if (error) {
      throw new Error(`Nao foi possivel salvar o comportamento: ${error.message}`);
    }

    if (hasGlobalPrompt && nextGlobalVersion) {
      await client.from("agent_prompt_versions").insert({
        agent_id: globalAgent.id,
        version_number: nextGlobalVersion,
        prompt: promptToSave,
        change_note: "Prompt global atualizado no painel do cliente",
        created_by: input.userId,
      });
    }

  }

  if (resolvedInstance && (input.behavior !== undefined || hasPromptTemplateConfig)) {
    const { error: instanceSettingsError } = await client
      .from("whatsapp_instances")
      .update({
        metadata: {
          ...(resolvedInstance.metadata ?? {}),
          ...buildAgentInstanceMetadata(input.organization, agentForMetadata),
          behavior_config: behaviorToSave,
          behavior_updated_at: now,
          behavior_updated_by: input.userId,
        },
      })
      .eq("id", resolvedInstance.id);
    if (instanceSettingsError) throw new Error("As configurações do agente foram gravadas, mas não foi possível sincronizar o WhatsApp. Salve novamente para concluir.");
  }

  if (hasCompanyLocations) {
    await replaceOrganizationLocations({
      client,
      organizationId: input.organization.id,
      userId: input.userId,
      locations: input.companyLocations,
    });
  }

  revalidatePath("/dashboard/whatsapp");
  return getClientWhatsappState({ organization: input.organization, userId: input.userId, agentId: agent.id, client });
}

async function assertWhatsappBehaviorVoiceAccess(
  client: SupabaseClient,
  input: {
    organizationId: string;
    userId: string;
    behavior: WhatsappBehaviorConfig;
  },
) {
  const voiceId = input.behavior.audioVoiceId?.trim();

  if (!voiceId) {
    return;
  }

  const audio = await listWhatsappAudioVoices({
    organizationId: input.organizationId,
    ownerUserId: input.userId,
    client,
  });
  const allowed = audio.voices.some((voice) => voice.voiceId === voiceId);

  if (!allowed) {
    throw new Error("Esta voz nao pertence a sua conta ou nao esta liberada para este usuario.");
  }
}

async function createProviderInstance(
  client: SupabaseClient,
  credentials: UazapiCredentials,
  organization: CurrentOrganization,
  agent: AgentRow,
  userId: string,
  options: {
    forceNew?: boolean;
    replacingInstance?: WhatsappInstanceRow | null;
    replacementProviderData?: unknown;
    replacementReason?: string;
  } = {},
) {
  const now = new Date().toISOString();
  const baseName = buildProviderInstanceName(organization, agent);
  const name = options.forceNew ? buildResetProviderInstanceName(baseName) : baseName;
  const replacementCleanup = options.forceNew && options.replacingInstance
    ? await deleteWorkspaceProviderInstanceBeforeReplacement(client, credentials, options.replacingInstance, {
        providerData: options.replacementProviderData,
        reason: options.replacementReason ?? "force_new_instance",
        userId,
      })
    : null;

  const existingInProvider = options.forceNew ? null : await findProviderInstanceByName(credentials, name);
  if (!options.forceNew && existingInProvider) {
    return await upsertRecoveredClientInstance(client, credentials, existingInProvider, organization, agent, userId, now);
  }

  const result = await callUazapi(credentials, "/instance/create", {
    method: "POST",
    admin: true,
    body: {
      name,
      systemName: `ConnectyHub - ${organization.name} - ${agent.name}`,
      adminField01: organization.id,
      adminField02: userId,
      adminField03: agent.id,
    },
  });
  const providerInstanceId = findString(result.data, ["id", "instance_id", "instanceId", "instanceid"]);
  const token = findString(result.data, ["token", "instanceToken", "instance_token"]);
  const profileImageUrl = extractProfileImageUrl(result.data);

  if (!providerInstanceId || !token) {
    throw new Error("O servidor do WhatsApp nao retornou os dados da conexao. Tente novamente em instantes.");
  }

  const webhookResult = await configureClientWebhook(credentials, token, providerInstanceId);
  const payload = {
    organization_id: organization.id,
    owner_user_id: userId,
    provider: "uazapi",
    provider_instance_id: providerInstanceId,
    phone_number: normalizePhone(findString(result.data, ["owner", "phone", "number", "phone_number"])),
    display_name: findString(result.data, ["profileName", "displayName", "name"]) ?? organization.name,
    status: "draft" as WhatsappStatus,
    qr_status: null,
    instance_token_preview: previewCredentialValue(token, "secret"),
    instance_token_encrypted: encryptCredentialValue(token),
    webhook_url: credentials.webhookUrl,
    webhook_configured_at: webhookResult.ok ? now : null,
    last_synced_at: now,
    plan_code: organization.planCode,
    created_by: userId,
    metadata: {
      created_from: "client_dashboard",
      provider_name: name,
      ...buildAgentInstanceMetadata(organization, agent),
      behavior_config: { ...normalizeWhatsappBehaviorSettings(readRecord(agent.metadata)?.whatsapp_behavior_config), agentEnabled: false },
      ...(profileImageUrl ? { profile_image_url: profileImageUrl, profile_image_synced_at: now } : {}),
      webhook_status: webhookResult.ok ? "configured" : "not_configured",
      webhook_error: webhookResult.ok ? null : webhookResult.reason,
      create_response: sanitizeProviderData(result.data),
    },
  };

  const { data: existing, error: existingError } = await client
    .from("whatsapp_instances")
    .select("id")
    .eq("provider", "uazapi")
    .eq("provider_instance_id", providerInstanceId)
    .maybeSingle<{ id: string }>();

  if (existingError) {
    throw new Error(`Nao foi possivel verificar a instancia WhatsApp: ${existingError.message}`);
  }

  const query = existing
    ? client
        .from("whatsapp_instances")
        .update(payload)
        .eq("id", existing.id)
    : client
        .from("whatsapp_instances")
        .insert(payload);

  const { data, error } = await query
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .single<WhatsappInstanceRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel salvar a instancia WhatsApp.");
  }

  await archiveWorkspaceInstancesReplacedByNewInstance(client, organization.id, agent.id, data.id, now, replacementCleanup);

  return data;
}

type WorkspaceReplacementCleanup = {
  instanceId: string;
  at: string;
  userId: string;
  reason: string;
  providerData?: unknown;
  deleteResult: UazapiProviderInstanceDeleteResult;
};

async function archiveWorkspaceInstanceAfterProviderDelete(
  client: SupabaseClient,
  instance: WhatsappInstanceRow,
  input: {
    actorId: string;
    action: string;
    reason: string;
    providerDeleteResult: UazapiProviderInstanceDeleteResult;
  },
) {
  const now = new Date().toISOString();
  const metadata = {
    ...(instance.metadata ?? {}),
    archived_reason: input.reason,
    archived_at: now,
    archived_by: input.actorId,
    last_client_action: input.action,
    provider_delete_ok: input.providerDeleteResult.providerDeleted,
    provider_delete_status: input.providerDeleteResult.providerStatus,
    provider_delete_response: input.providerDeleteResult.providerResponse,
    provider_delete_refreshed_token_used: input.providerDeleteResult.refreshedTokenUsed,
    provider_delete_skipped: input.providerDeleteResult.skipped,
  };

  const { error } = await client
    .from("whatsapp_instances")
    .update({
      status: "archived",
      qr_status: null,
      instance_token_preview: null,
      instance_token_encrypted: null,
      webhook_url: null,
      webhook_configured_at: null,
      disconnected_at: now,
      last_synced_at: now,
      metadata,
    })
    .eq("id", instance.id);

  if (error) {
    throw new Error(`Nao foi possivel remover a conexao WhatsApp: ${error.message}`);
  }
}

async function deleteWorkspaceProviderInstanceBeforeReplacement(
  client: SupabaseClient,
  credentials: UazapiCredentials,
  instance: WhatsappInstanceRow,
  input: {
    providerData?: unknown;
    reason: string;
    userId: string;
  },
): Promise<WorkspaceReplacementCleanup> {
  const deleteResult = await deleteUazapiProviderInstance({
    credentials,
    providerInstanceId: instance.provider_instance_id,
    token: decryptInstanceToken(instance),
  });

  if (!deleteResult.providerDeleted && !deleteResult.skipped) {
    const providerMessage = readProviderError(deleteResult.providerResponse);
    throw new Error(providerMessage ?? "Nao foi possivel excluir a conexao antiga. Nenhuma nova foi criada para evitar cobranca duplicada.");
  }

  return {
    instanceId: instance.id,
    at: new Date().toISOString(),
    userId: input.userId,
    reason: input.reason,
    providerData: input.providerData,
    deleteResult,
  };
}

async function archiveWorkspaceInstancesReplacedByNewInstance(
  client: SupabaseClient,
  organizationId: string,
  agentId: string,
  replacementInstanceId: string,
  archivedAt: string,
  cleanup: WorkspaceReplacementCleanup | null,
) {
  const { data: rows, error } = await client
    .from("whatsapp_instances")
    .select("id, metadata")
    .eq("provider", "uazapi")
    .eq("organization_id", organizationId)
    .contains("metadata", { agent_id: agentId })
    .neq("id", replacementInstanceId)
    .neq("status", "archived");

  if (error) {
    throw new Error(`Nao foi possivel listar instancias antigas para arquivar: ${error.message}`);
  }

  await Promise.all((rows ?? []).map(async (row) => {
    const cleanupMetadata = cleanup && cleanup.instanceId === row.id
      ? {
          replacement_cleanup_at: cleanup.at,
          replacement_cleanup_by: cleanup.userId,
          replacement_cleanup_reason: cleanup.reason,
          replacement_reset_response: sanitizeProviderData(cleanup.providerData),
          provider_delete_ok: cleanup.deleteResult.providerDeleted,
          provider_delete_status: cleanup.deleteResult.providerStatus,
          provider_delete_response: cleanup.deleteResult.providerResponse,
          provider_delete_refreshed_token_used: cleanup.deleteResult.refreshedTokenUsed,
          provider_delete_skipped: cleanup.deleteResult.skipped,
        }
      : {};
    const metadata = {
      ...((row.metadata as JsonRecord | null) ?? {}),
      archived_reason: "replaced_by_new_instance",
      replaced_by: replacementInstanceId,
      archived_at: archivedAt,
      ...cleanupMetadata,
    };

    const { error: archiveError } = await client
      .from("whatsapp_instances")
      .update({
        status: "archived",
        qr_status: null,
        instance_token_preview: null,
        instance_token_encrypted: null,
        webhook_url: null,
        webhook_configured_at: null,
        disconnected_at: archivedAt,
        last_synced_at: archivedAt,
        metadata,
      })
      .eq("id", row.id);

    if (archiveError) {
      throw new Error(`Nao foi possivel arquivar a instancia antiga: ${archiveError.message}`);
    }
  }));
}

async function getWorkspaceInstance(client: SupabaseClient, organizationId: string, agent?: AgentRow | null) {
  if (agent?.id) {
    const { data, error } = await client
      .from("whatsapp_instances")
      .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
      .eq("organization_id", organizationId)
      .eq("provider", "uazapi")
      .contains("metadata", { agent_id: agent.id })
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle<WhatsappInstanceRow>();

    if (error) {
      if (error.message.includes("instance_token_encrypted")) {
        return null;
      }

      throw new Error(`Nao foi possivel carregar a conexao WhatsApp: ${error.message}`);
    }

    if (data) {
      return data;
    }

    const legacy = await getLegacyWorkspaceInstance(client, organizationId);

    if (legacy && canClaimLegacyInstance(agent, legacy)) {
      return ensureInstanceAgentMetadata(client, legacy, { id: organizationId, name: "" }, agent);
    }

    return null;
  }

  const { data, error } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .eq("organization_id", organizationId)
    .eq("provider", "uazapi")
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<WhatsappInstanceRow>();

  if (error) {
    if (error.message.includes("instance_token_encrypted")) {
      return null;
    }

    throw new Error(`Nao foi possivel carregar a conexao WhatsApp: ${error.message}`);
  }

  return data ?? null;
}

async function getLegacyWorkspaceInstance(client: SupabaseClient, organizationId: string) {
  const { data, error } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .eq("organization_id", organizationId)
    .eq("provider", "uazapi")
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(10)
    .returns<WhatsappInstanceRow[]>();

  if (error) {
    if (error.message.includes("instance_token_encrypted")) {
      return null;
    }

    throw new Error(`Nao foi possivel carregar a conexao WhatsApp: ${error.message}`);
  }

  return (data ?? []).find((instance) => !readString(readRecord(instance.metadata)?.agent_id)) ?? null;
}

function canClaimLegacyInstance(agent: AgentRow, instance: WhatsappInstanceRow) {
  const agentMetadata = readRecord(agent.metadata);

  if (readString(agentMetadata?.cloned_from_agent_id)) {
    return false;
  }

  if (readString(readRecord(instance.metadata)?.agent_id)) {
    return false;
  }

  if (!agent.created_at) {
    return true;
  }

  const agentCreatedAt = new Date(agent.created_at).getTime();
  const instanceAnchor = instance.connected_at ?? instance.last_synced_at ?? instance.updated_at;
  const instanceCreatedBeforeAgent = instanceAnchor && new Date(instanceAnchor).getTime() < agentCreatedAt;

  return !instanceCreatedBeforeAgent;
}

async function ensureInstanceAgentMetadata(
  client: SupabaseClient,
  instance: WhatsappInstanceRow,
  organization: Pick<CurrentOrganization, "id" | "name">,
  agent: AgentRow,
) {
  const currentMetadata = readRecord(instance.metadata) ?? {};

  if (readString(currentMetadata.agent_id) === agent.id) {
    return instance;
  }

  const metadata = {
    ...currentMetadata,
    ...buildAgentInstanceMetadata(organization, agent),
    agent_metadata_claimed_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from("whatsapp_instances")
    .update({ metadata })
    .eq("id", instance.id)
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .single<WhatsappInstanceRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel vincular esta conexao ao agente.");
  }

  return data;
}

function buildAgentInstanceMetadata(
  organization: Pick<CurrentOrganization, "id" | "name">,
  agent: AgentRow,
): JsonRecord {
  const metadata = readRecord(agent.metadata);

  return compactRecord({
    client_agent: true,
    agent_id: agent.id,
    agent_name: agent.persona_name?.trim() || agent.name,
    agent_code: agent.agent_code ?? undefined,
    company_id: organization.id,
    company_name: readString(metadata?.company_name) ?? organization.name,
    sector_code: agent.sector_code ?? readString(metadata?.sector_code) ?? undefined,
    sector_name: agent.sector_name ?? readString(metadata?.sector_name) ?? undefined,
  });
}

function compactRecord(record: JsonRecord): JsonRecord {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined && value !== null));
}

async function findProviderInstanceByName(
  credentials: UazapiCredentials,
  name: string,
): Promise<Record<string, unknown> | null> {
  const response = await callUazapi(credentials, "/instance/all", {
    method: "GET",
    admin: true,
    tolerateError: true,
  });

  if (!response.ok || !response.data) return null;

  const instances = Array.isArray(response.data)
    ? response.data
    : Array.isArray((response.data as Record<string, unknown>)?.instances)
      ? (response.data as Record<string, unknown>).instances as unknown[]
      : [];

  const match = instances.find((item) => {
    if (!item || typeof item !== "object") return false;
    const record = item as Record<string, unknown>;
    const itemName = record.name ?? record.instanceName ?? record.instance_name;
    return typeof itemName === "string" && itemName === name;
  }) as Record<string, unknown> | undefined;

  return match ?? null;
}

async function upsertRecoveredClientInstance(
  client: SupabaseClient,
  credentials: UazapiCredentials,
  providerData: Record<string, unknown>,
  organization: CurrentOrganization,
  agent: AgentRow,
  userId: string,
  now: string,
): Promise<WhatsappInstanceRow> {
  const providerInstanceId = findString(providerData, ["id", "instance_id", "instanceId", "instanceid"]);
  const token = findString(providerData, ["token", "instanceToken", "instance_token"]);
  const profileImageUrl = extractProfileImageUrl(providerData);

  if (!providerInstanceId || !token) {
    throw new Error("Conexao encontrada no servidor do WhatsApp, mas sem dados validos.");
  }

  const webhookResult = await configureClientWebhook(credentials, token, providerInstanceId);
  const payload = {
    organization_id: organization.id,
    owner_user_id: userId,
    provider: "uazapi",
    provider_instance_id: providerInstanceId,
    phone_number: normalizePhone(findString(providerData, ["owner", "phone", "number", "phone_number"])),
    display_name: findString(providerData, ["profileName", "displayName", "name"]) ?? organization.name,
    status: "draft" as WhatsappStatus,
    qr_status: null,
    instance_token_preview: previewCredentialValue(token, "secret"),
    instance_token_encrypted: encryptCredentialValue(token),
    webhook_url: credentials.webhookUrl,
    webhook_configured_at: webhookResult.ok ? now : null,
    last_synced_at: now,
    plan_code: organization.planCode,
    created_by: userId,
    metadata: {
      created_from: "client_dashboard",
      provider_name: findString(providerData, ["name", "instanceName", "instance_name"]),
      ...buildAgentInstanceMetadata(organization, agent),
      behavior_config: { ...normalizeWhatsappBehaviorSettings(readRecord(agent.metadata)?.whatsapp_behavior_config), agentEnabled: false },
      ...(profileImageUrl ? { profile_image_url: profileImageUrl, profile_image_synced_at: now } : {}),
      webhook_status: webhookResult.ok ? "configured" : "not_configured",
      webhook_error: webhookResult.ok ? null : webhookResult.reason,
      recovered_from_provider: true,
      recovered_at: now,
    },
  };

  const { data: existing, error: existingError } = await client
    .from("whatsapp_instances")
    .select("id")
    .eq("provider", "uazapi")
    .eq("provider_instance_id", providerInstanceId)
    .maybeSingle<{ id: string }>();

  if (existingError) {
    throw new Error(`Nao foi possivel verificar a instancia WhatsApp: ${existingError.message}`);
  }

  const query = existing
    ? client.from("whatsapp_instances").update(payload).eq("id", existing.id)
    : client.from("whatsapp_instances").insert(payload);

  const { data, error } = await query
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .single<WhatsappInstanceRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel salvar a instancia recuperada.");
  }

  await client
    .from("whatsapp_instances")
    .update({ status: "archived", metadata: { archived_reason: "replaced_by_recovered_instance", replaced_by: data.id, archived_at: now } })
    .eq("provider", "uazapi")
    .eq("organization_id", organization.id)
    .contains("metadata", { agent_id: agent.id })
    .neq("id", data.id)
    .neq("status", "archived");

  return data;
}

async function recoverProviderInstanceToken(
  client: SupabaseClient,
  credentials: UazapiCredentials,
  instance: WhatsappInstanceRow,
): Promise<WhatsappInstanceRow | null> {
  const response = await callUazapi(credentials, "/instance/all", {
    method: "GET",
    admin: true,
    tolerateError: true,
  });

  if (!response.ok || !response.data) return null;

  const list = Array.isArray(response.data)
    ? response.data
    : Array.isArray((response.data as Record<string, unknown>)?.instances)
      ? (response.data as Record<string, unknown>).instances as unknown[]
      : [];

  const match = list.find((item) => {
    if (!item || typeof item !== "object") return false;
    const record = item as Record<string, unknown>;
    const id = record.id ?? record.instance_id ?? record.instanceId;
    return typeof id === "string" && id === instance.provider_instance_id;
  }) as Record<string, unknown> | undefined;

  if (!match) return null;

  const token = findString(match, ["token", "instanceToken", "instance_token"]);
  if (!token) return null;

  const now = new Date().toISOString();
  const { data, error } = await client
    .from("whatsapp_instances")
    .update({
      instance_token_preview: previewCredentialValue(token, "secret"),
      instance_token_encrypted: encryptCredentialValue(token),
      last_synced_at: now,
      metadata: {
        ...(instance.metadata ?? {}),
        token_recovered_at: now,
        token_recovery_source: "uazapi_admin_api",
      },
    })
    .eq("id", instance.id)
    .select("id, organization_id, owner_user_id, provider, provider_instance_id, phone_number, display_name, status, qr_status, instance_token_preview, instance_token_encrypted, webhook_url, webhook_configured_at, last_synced_at, last_heartbeat_at, last_message_at, connected_at, disconnected_at, metadata, updated_at")
    .single<WhatsappInstanceRow>();

  return error ? null : data;
}

async function requireWorkspaceInstance(client: SupabaseClient, organizationId: string, agent?: AgentRow | null) {
  const instance = await getWorkspaceInstance(client, organizationId, agent);

  if (!instance) {
    throw new Error("Conecte o WhatsApp deste agente antes de executar esta acao.");
  }

  return instance;
}

async function markWorkspaceInstanceDisconnected(
  client: SupabaseClient,
  instance: WhatsappInstanceRow,
  input: {
    action: string;
    clearToken?: boolean;
    providerData?: unknown;
    reason: string;
  },
) {
  const now = new Date().toISOString();
  const disconnectedByUser = input.reason === "manual_disconnect";
  const connectionMetadata = appendConnectionDiagnosticEvent(instance.metadata, {
    type: disconnectedByUser ? "status_disconnected" : "provider_error",
    providerPayload: input.providerData,
    message: input.reason,
    finalStatus: disconnectedByUser ? "disconnected" : "provider_error",
    finalReason: input.reason,
  });
  const metadata: JsonRecord = {
    ...connectionMetadata,
    connection_loss_reason: input.reason,
    connection_loss_synced_at: now,
    last_client_action: input.action,
    ...(input.providerData !== undefined ? { last_disconnect_response: sanitizeProviderData(input.providerData) } : {}),
    ...(input.clearToken
      ? {
          token_invalidated_at: now,
          token_status: "invalid",
        }
      : {}),
  };

  const { error } = await client
    .from("whatsapp_instances")
    .update({
      status: "disconnected",
      qr_status: null,
      disconnected_at: now,
      last_heartbeat_at: now,
      last_synced_at: now,
      ...(input.clearToken
        ? {
            instance_token_encrypted: null,
            instance_token_preview: null,
          }
        : {}),
      metadata,
    })
    .eq("id", instance.id);

  if (error) {
    throw new Error(`Nao foi possivel atualizar a conexao WhatsApp: ${error.message}`);
  }
}

async function recordWorkspaceConnectionReset(
  client: SupabaseClient,
  instance: WhatsappInstanceRow,
  result: { status: number; data: unknown },
) {
  const now = new Date().toISOString();
  const connectionMetadata = appendConnectionDiagnosticEvent(instance.metadata, {
    type: "reset_requested",
    providerStatus: result.status,
    providerPayload: result.data,
    finalStatus: "reset",
    finalReason: readProviderError(result.data) ?? "runtime_reset",
  });

  const { error } = await client
    .from("whatsapp_instances")
    .update({
      qr_status: null,
      last_synced_at: now,
      metadata: {
        ...connectionMetadata,
        last_client_action: "reset_connection",
        last_reset_response: sanitizeProviderData(result.data),
        last_reset_at: now,
      },
    })
    .eq("id", instance.id);

  if (error) {
    throw new Error(`Nao foi possivel registrar o reset da conexao WhatsApp: ${error.message}`);
  }
}

async function getWorkspaceWhatsappAgent(client: SupabaseClient, organizationId: string, agentId?: string | null): Promise<AgentRow | null> {
  if (agentId) {
    const { data, error } = await client
      .from("agent_registry")
      .select(agentSelectColumns)
      .eq("id", agentId)
      .eq("scope", "organization")
      .eq("organization_id", organizationId)
      .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
      .maybeSingle<AgentRow>();

    if (error) {
      throw new Error(`Nao foi possivel carregar o agente WhatsApp: ${error.message}`);
    }

    return data ?? null;
  }

  const { data: clientAgent, error: clientAgentError } = await client
    .from("agent_registry")
    .select(agentSelectColumns)
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<AgentRow>();

  if (clientAgentError) {
    throw new Error(`Nao foi possivel carregar o agente WhatsApp: ${clientAgentError.message}`);
  }

  if (clientAgent) {
    return clientAgent;
  }

  const { data: existing, error: existingError } = await client
    .from("agent_registry")
    .select(agentSelectColumns)
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("agent_code", whatsappAgentCode)
    .maybeSingle<AgentRow>();

  if (existingError) {
    throw new Error(`Nao foi possivel carregar o agente WhatsApp: ${existingError.message}`);
  }

  return existing ?? null;
}

async function requireWorkspaceWhatsappAgent(client: SupabaseClient, organizationId: string, agentId?: string | null) {
  const agent = await getWorkspaceWhatsappAgent(client, organizationId, agentId);

  if (!agent) {
    throw new Error("Crie um agente antes de salvar prompt e comportamento.");
  }

  return agent;
}

async function getOrCreateWorkspaceGlobalAgent(client: SupabaseClient, organization: CurrentOrganization, userId: string): Promise<AgentRow> {
  const { data: existing, error: existingError } = await client
    .from("agent_registry")
    .select(agentSelectColumns)
    .eq("scope", "organization")
    .eq("organization_id", organization.id)
    .eq("agent_code", whatsappGlobalAgentCode)
    .maybeSingle<AgentRow>();

  if (existingError) {
    throw new Error(`Nao foi possivel carregar o agente global WhatsApp: ${existingError.message}`);
  }

  if (existing) {
    return existing;
  }

  const { data: platformAgent } = await client
    .from("agent_registry")
    .select("prompt, persona_name, name, avatar_url, avatar_alt, profile_bio, llm_provider, model_id")
    .eq("scope", "platform")
    .eq("agent_code", whatsappGlobalAgentCode)
    .maybeSingle<{
      prompt: string | null;
      persona_name: string | null;
      name: string;
      avatar_url: string | null;
      avatar_alt: string | null;
      profile_bio: string | null;
      llm_provider: string | null;
      model_id: string | null;
    }>();

  const { data, error } = await client
    .from("agent_registry")
    .insert({
      scope: "organization",
      organization_id: organization.id,
      sector_code: "atendimento",
      sector_name: "Atendimento IA",
      agent_code: whatsappGlobalAgentCode,
      name: "Agente Global WhatsApp",
      persona_name: platformAgent?.persona_name ?? "Rafael Nunes",
      avatar_url: platformAgent?.avatar_url ?? null,
      avatar_alt: platformAgent?.avatar_alt ?? "Agente global de WhatsApp",
      profile_bio: platformAgent?.profile_bio ?? "Controla diretrizes globais, limites e comportamento dos agentes WhatsApp da empresa.",
      role_title: "Controlador global de atendimento",
      description: "Define prompt global e comportamento padrao aplicado aos agentes de WhatsApp da organizacao.",
      prompt: platformAgent?.prompt?.trim() || defaultWhatsappGlobalPrompt,
      llm_provider: platformAgent?.llm_provider ?? "gemini",
      model_id: platformAgent?.model_id ?? null,
      status: "needs_review",
      autonomy_level: 35,
      requires_human_approval: true,
      tools: ["prompt_review", "whatsapp", "governance"],
      triggers: ["connectyhub/whatsapp.behavior.updated"],
      memory_access_level: "organization",
      created_by: userId,
      metadata: {
        created_from: "client_dashboard",
        controls_all_whatsapp_agents: true,
        whatsapp_behavior_config: { ...defaultWhatsappBehaviorConfig, agentEnabled: false },
      },
    })
    .select(agentSelectColumns)
    .single<AgentRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel criar o agente global WhatsApp.");
  }

  return data;
}

async function listWorkspaceKnowledge(client: SupabaseClient, organizationId: string): Promise<ClientKnowledgeFile[]> {
  const { data, error } = await client
    .from("intelligence_memory")
    .select("id, title, content, tags, metadata, created_at")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .contains("tags", ["knowledge_base"])
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`Nao foi possivel carregar arquivos da empresa: ${error.message}`);
  }

  return ((data ?? []) as KnowledgeMemoryRow[]).map(mapKnowledgeFile);
}

async function listWorkspaceLinkButtons(client: SupabaseClient, organizationId: string): Promise<ClientTrackedLinkButton[]> {
  const { data, error } = await client
    .from("intelligence_memory")
    .select("id, title, content, tags, metadata, created_at")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .contains("tags", ["tracked_link_button"])
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    throw new Error(`Nao foi possivel carregar links rastreados: ${error.message}`);
  }

  return ((data ?? []) as KnowledgeMemoryRow[])
    .filter((row) => !isSalesCatalogTrackedLinkButton(row))
    .map(mapTrackedLinkButton);
}

function isSalesCatalogTrackedLinkButton(row: KnowledgeMemoryRow) {
  const metadata = readRecord(row.metadata) ?? {};
  const tags = new Set(readStringList(row.tags, 12));

  return (
    tags.has("sales_catalog_item")
    || tags.has("external_site_product")
    || readString(metadata.catalog_item_id) !== null
    || readString(metadata.sales_catalog_item_id) !== null
    || readString(metadata.source) === "sales_catalog_product"
  );
}

type CloneRealTestEventRow = {
  id: string;
  title: string | null;
  summary: string | null;
  confidence: number | null;
  payload: JsonRecord | null;
  created_at: string | null;
};

/** Cada análise de aprendizado gera um registro de consumo "clone_memory"; contamos por dia. */
async function listAgentLearningHistory(client: SupabaseClient, organizationId: string, agentId: string) {
  const brasilia = (time: number) => new Date(time - 3 * 3_600_000).toISOString().slice(0, 10);
  const now = Date.now();
  const since = new Date(now - 31 * 86_400_000).toISOString();
  const { data, error } = await client
    .from("usage_events")
    .select("occurred_at")
    .eq("organization_id", organizationId)
    .eq("agent_id", agentId)
    .eq("feature_code", "clone_memory")
    .gte("occurred_at", since)
    .order("occurred_at", { ascending: true })
    .limit(5000);
  if (error || !data) return [];
  const byDay = new Map<string, number>();
  for (const row of data as Array<{ occurred_at: string }>) {
    // Dia no horário de Brasília.
    const day = brasilia(new Date(row.occurred_at).getTime());
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  // 30 dias seguidos, terminando hoje (Brasília), com zero nos dias sem análise.
  return Array.from({ length: 30 }, (_, index) => {
    const day = brasilia(now - (29 - index) * 86_400_000);
    return { day, count: byDay.get(day) ?? 0 };
  });
}

async function listOrganizationCloneRealTests(
  client: SupabaseClient,
  organizationId: string,
  agentId: string,
): Promise<ClientCloneRealTestSummary> {
  const { data, error } = await client
    .from("intelligence_events")
    .select("id, title, summary, confidence, payload, created_at")
    .eq("organization_id", organizationId)
    .eq("producer_agent_id", agentId)
    .eq("event_type", "whatsapp.clone.real_test_turn")
    .order("created_at", { ascending: false })
    .limit(12);

  if (error) {
    return emptyCloneRealTestSummary();
  }

  return buildCloneRealTestSummary((data ?? []) as CloneRealTestEventRow[]);
}

function mapKnowledgeFile(row: KnowledgeMemoryRow): ClientKnowledgeFile {
  const metadata = readRecord(row.metadata) ?? {};
  const size = typeof metadata.size === "number" ? metadata.size : null;

  return {
    id: row.id,
    title: row.title,
    fileName: typeof metadata.file_name === "string" ? metadata.file_name : row.title,
    contentType: typeof metadata.content_type === "string" ? metadata.content_type : null,
    size,
    storageUrl: typeof metadata.storage_url === "string" ? metadata.storage_url : null,
    createdAt: row.created_at,
  };
}

function mapTrackedLinkButton(row: KnowledgeMemoryRow): ClientTrackedLinkButton {
  const metadata = readRecord(row.metadata) ?? {};
  const label = readString(metadata.label) ?? row.title;
  const url = readString(metadata.url) ?? row.content;
  const tag = readString(metadata.tag) ?? `{{link_${row.id.slice(0, 8)}}}`;
  const trackingUrl = readString(metadata.tracking_url) ?? buildTrackedLinkUrl(row.id);
  const clicks = readNumber(metadata.click_count) ?? 0;

  return {
    id: row.id,
    label,
    url,
    tag,
    trackingUrl,
    clicks,
    createdAt: row.created_at,
  };
}

async function getNextPromptVersion(client: SupabaseClient, agentId: string) {
  const { data } = await client
    .from("agent_prompt_versions")
    .select("version_number")
    .eq("agent_id", agentId)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle<{ version_number: number | null }>();

  return Number(data?.version_number ?? 0) + 1;
}

async function configureClientWebhook(credentials: UazapiCredentials, token: string, providerInstanceId?: string | null) {
  if (!credentials.webhookUrl) {
    return { ok: false as const, reason: "NEXT_PUBLIC_APP_URL nao configurada." };
  }

  const webhookUrl = new URL(credentials.webhookUrl);
  if (credentials.webhookSecret) {
    webhookUrl.searchParams.set("secret", credentials.webhookSecret);
  }
  if (providerInstanceId) {
    webhookUrl.searchParams.set("instanceId", providerInstanceId);
  }

  const response = await callUazapi(credentials, "/webhook", {
    method: "POST",
    token,
    body: {
      url: webhookUrl.toString(),
      events: ["messages", "messages_update", "connection", "history", "presence", "chats", "contacts", "groups", "labels", "chat_labels", "newsletter_messages", "call", "status_posts"],
      excludeMessages: ["wasSentByApi"],
      enabled: true,
      addUrlEvents: false,
      addUrlTypesMessages: false,
    },
    tolerateError: true,
  });

  if (!response.ok) {
    return { ok: false as const, reason: `Webhook respondeu status ${response.status}.` };
  }

  return { ok: true as const };
}

async function getConnectedProfileData(credentials: UazapiCredentials, token: string) {
  const attempts: Array<{ path: string; method: "GET" | "POST" }> = [
    { path: "/business/get/profile", method: "POST" },
    { path: "/instance/profile", method: "GET" },
    { path: "/profile", method: "GET" },
  ];
  let firstOkData: unknown = null;

  for (const attempt of attempts) {
    const result = await callUazapi(credentials, attempt.path, {
      method: attempt.method,
      token,
      tolerateError: true,
    });

    if (!result.ok) {
      continue;
    }

    firstOkData ??= result.data;

    if (
      extractProfileImageUrl(result.data) ||
      findString(result.data, ["profileName", "displayName", "businessName", "name"])
    ) {
      return {
        source: attempt.path,
        data: result.data,
      };
    }
  }

  return firstOkData ? { source: "profile_fallback", data: firstOkData } : null;
}

async function getConnectedAvatarData(credentials: UazapiCredentials, token: string, phoneNumber: string) {
  const chatDetails = await callUazapi(credentials, "/chat/details", {
    method: "POST",
    token,
    body: {
      number: phoneNumber,
      preview: true,
    },
    tolerateError: true,
  });

  if (chatDetails.ok && extractProfileImageUrl(chatDetails.data)) {
    return {
      source: "chat_details",
      data: chatDetails.data,
    };
  }

  const contactAvatar = await callUazapi(credentials, "/contact/avatar", {
    method: "POST",
    token,
    body: {
      number: phoneNumber,
    },
    tolerateError: true,
  });

  if (contactAvatar.ok && extractProfileImageUrl(contactAvatar.data)) {
    return {
      source: "contact_avatar",
      data: contactAvatar.data,
    };
  }

  return null;
}

async function callUazapi(
  credentials: UazapiCredentials,
  path: string,
  options: { outbound?: WhatsappOutboundScope;
    method: "GET" | "POST" | "PUT" | "DELETE";
    body?: unknown;
    token?: string;
    admin?: boolean;
    tolerateError?: boolean;
    timeoutMs?: number;
  },
) {
  const fetchInit = {
    method: options.method,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.admin ? { admintoken: credentials.adminToken } : {}),
      ...(options.token ? { token: options.token } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  } satisfies RequestInit;
  const response = await fetchWhatsappOutbound(`${credentials.baseUrl}${path}`, { ...fetchInit, ...(options.timeoutMs ? { signal: AbortSignal.timeout(options.timeoutMs) } : {}) }, options.outbound);
  const data = options.timeoutMs
    ? await withTimeout(readResponse(response), options.timeoutMs, `Uazapi ${path} leitura da resposta`)
    : await readResponse(response);

  if (!response.ok && !options.tolerateError) {
    throw new Error(readProviderError(data) ?? `O servidor do WhatsApp respondeu status ${response.status}.`);
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeout = setTimeout(() => {
          reject(new Error(`${label} excedeu ${Math.round(timeoutMs / 1000)}s.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

async function readResponse(response: Response) {
  const text = await response.text().catch(() => "");

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function buildState(
  organization: CurrentOrganization,
  instance: WhatsappInstanceRow | null,
  agent: AgentRow | null,
  globalAgent: AgentRow,
  behavior: WhatsappBehaviorConfig,
  audio: WhatsappAudioVoiceState,
  knowledgeFiles: ClientKnowledgeFile[],
  linkButtons: ClientTrackedLinkButton[],
  companyLocations: OrganizationLocation[],
  salesCatalog: ClientSalesCatalogItem[],
  cloneTest: ClientCloneRealTestSummary = emptyCloneRealTestSummary(),
  runtimeAlerts: ClientWhatsappRuntimeAlert[] = [],
): ClientWhatsappState {
  const agentPrompt = resolveAgentPrompt(agent, {
    companyName: organization.name,
    productCount: salesCatalog.length,
    knowledgeFileCount: knowledgeFiles.length,
  });
  const globalPrompt = globalAgent.prompt?.trim() || defaultWhatsappGlobalPrompt;
  const profileImageUrl = readProfileImageUrl(instance);
  const metaSocialChannels = resolveMetaSocialChannelsEntitlement({
    planCode: organization.planCode, featureOverrides: organization.featureOverrides,
    organizationStatus: organization.status,
  });

  return {
    instance: instance
      ? {
          id: instance.id,
          provider: "uazapi",
          status: instance.status,
          phoneNumber: instance.phone_number,
          displayName: instance.display_name,
          profileImageUrl,
          connectedAt: instance.connected_at,
          disconnectedAt: instance.disconnected_at,
          lastSyncedAt: instance.last_synced_at,
          lastHeartbeatAt: instance.last_heartbeat_at,
          lastMessageAt: instance.last_message_at,
          tokenReady: Boolean(instance.instance_token_encrypted),
          connectionDiagnostics: readConnectionDiagnostics(instance.metadata),
        }
      : null,
    agent: agent
      ? {
          id: agent.id,
          companyId: agent.organization_id,
          sectorCode: agent.sector_code,
          sectorName: agent.sector_name,
          name: agent.persona_name?.trim() || agent.name,
          avatarUrl: agent.avatar_url,
          avatarAlt: agent.avatar_alt,
          prompt: agentPrompt,
          promptPreview: preview(agentPrompt),
          promptTemplateConfig: getPromptTemplateConfig(agent),
          cloneProfile: getCloneProfileConfig(agent),
          cloneMemory: getCloneMemoryConfig(agent),
          cloneProfileImport: getCloneProfileImportStatus(agent),
          qualification: getLeadQualificationConfig(agent),
          channelConfig: getAgentChannelConfig(agent),
          responsibleHuman: readAgentResponsibleHuman(agent.metadata),
          responsibleHumans: readAgentResponsibleHumans(agent.metadata),
          updatedAt: agent.updated_at,
        }
      : null,
    globalAgent: {
      id: globalAgent.id,
      name: globalAgent.persona_name?.trim() || globalAgent.name,
      prompt: globalPrompt,
      promptPreview: preview(globalPrompt),
      updatedAt: globalAgent.updated_at,
    },
    behavior,
    audio,
    knowledge: {
      files: knowledgeFiles,
    },
    linkButtons,
    companyLocations,
    salesCatalog,
    cloneTest,
    runtimeAlerts,
    capability: {
      canConnect: true,
      schemaReady: true,
      message: null,
      metaSocialChannels,
    },
  };
}

function isInternalInstanceRuntimeRun(row: AgentRunAlertRow, instanceId: string | null) {
  const metadata = readRecord(row.metadata) ?? {};
  const reason = readString(metadata.reason)?.toLowerCase();
  const outputSummary = (row.output_summary ?? "").toLowerCase();

  if (reason !== "internal_instance" && !outputSummary.includes("mensagem interna entre instancias")) {
    return false;
  }

  if (!instanceId) {
    return true;
  }

  const metadataInstanceId = readString(metadata.whatsappInstanceId) ?? readString(metadata.whatsapp_instance_id);
  return !metadataInstanceId || metadataInstanceId === instanceId;
}

function mapInternalInstanceRuntimeAlert(row: AgentRunAlertRow): ClientWhatsappRuntimeAlert {
  const metadata = readRecord(row.metadata) ?? {};
  const providerChatId = readString(metadata.providerChatId) ?? readString(metadata.provider_chat_id);
  const phoneNumber = readString(metadata.phoneNumber) ?? readString(metadata.phone_number) ?? providerChatId;
  const occurredAt = row.finished_at ?? row.started_at ?? row.created_at;
  const inputPreview = row.input_summary ? preview(row.input_summary) : null;

  return {
    id: `internal-instance-${row.id}`,
    kind: "internal_instance_block",
    tone: "warning",
    title: "Protecao entre instancias acionada",
    message: "O agente ignorou esta entrada porque o numero tambem pertence a uma instancia conectada do ecossistema ConnectyHub.",
    runId: row.id,
    conversationId: readString(metadata.conversationId) ?? readString(metadata.conversation_id),
    whatsappInstanceId: readString(metadata.whatsappInstanceId) ?? readString(metadata.whatsapp_instance_id),
    providerChatId,
    phoneNumber,
    occurredAt,
    inputPreview,
    outputSummary: row.output_summary,
  };
}

function getBehaviorConfig(globalAgent: AgentRow, instance: WhatsappInstanceRow | null, agent?: AgentRow | null) {
  const globalConfig = readRecord(globalAgent.metadata)?.whatsapp_behavior_config;
  const instanceConfig = readRecord(instance?.metadata)?.behavior_config;
  const agentConfig = readRecord(agent?.metadata)?.whatsapp_behavior_config;

  return resolveWhatsappBehaviorSettings({ instance: instanceConfig, agent: agentConfig, global: globalConfig });
}

function getLeadQualificationConfig(agent: AgentRow | null) {
  return applyActivityQualification(normalizeAgentPromptBuilderConfig(readRecord(agent?.metadata)?.[promptBuilderMetadataKey]).templateId,
    normalizeLeadQualificationConfig(readRecord(agent?.metadata)?.[leadQualificationConfigKey], { persisted: true }));
}

function getAgentChannelConfig(agent: AgentRow | null) {
  return normalizeAgentChannelConfig(readRecord(agent?.metadata)?.multichannel_config ?? defaultAgentChannelConfig);
}

function getCloneProfileConfig(agent: AgentRow | null) {
  return normalizeWhatsappCloneProfile(readRecord(agent?.metadata)?.whatsapp_clone_profile);
}

function getCloneMemoryConfig(agent: AgentRow | null) {
  return normalizeWhatsappCloneMemory(readRecord(agent?.metadata)?.whatsapp_clone_memory);
}

function getCloneProfileImportStatus(agent: AgentRow | null) {
  return normalizeWhatsappCloneProfileImportStatus(readRecord(agent?.metadata)?.whatsapp_clone_profile_import);
}

function getPromptTemplateConfig(agent: AgentRow | null) {
  return normalizeAgentPromptBuilderConfig(readRecord(agent?.metadata)?.[promptBuilderMetadataKey]);
}

function resolveAgentPrompt(
  agent: AgentRow | null,
  input: { companyName: string; productCount?: number; knowledgeFileCount?: number },
) {
  const storedPrompt = agent?.prompt?.trim();

  if (storedPrompt && getPromptTemplateConfig(agent).mode !== "automatic") {
    return storedPrompt;
  }

  if (agent) {
    return buildAgentPromptFromTemplate({
      config: getPromptTemplateConfig(agent),
      companyName: input.companyName,
      agentName: agent.persona_name?.trim() || agent.name,
      productCount: input.productCount,
      knowledgeFileCount: input.knowledgeFileCount,
    });
  }

  return defaultWhatsappAgentPrompt;
}

function emptyCloneRealTestSummary(): ClientCloneRealTestSummary {
  return {
    total: 0,
    averageScore: null,
    lastScore: null,
    reviewCount: 0,
    lastEventAt: null,
    events: [],
  };
}

function buildCloneRealTestSummary(rows: CloneRealTestEventRow[]): ClientCloneRealTestSummary {
  const events = rows.map(mapCloneRealTestEvent);
  const scores = events
    .map((event) => event.score)
    .filter((score): score is number => typeof score === "number" && Number.isFinite(score));

  return {
    total: events.length,
    averageScore: scores.length
      ? scores.reduce((sum, score) => sum + score, 0) / scores.length
      : null,
    lastScore: events[0]?.score ?? null,
    reviewCount: events.filter((event) => event.reviewFlags.length > 0).length,
    lastEventAt: events[0]?.createdAt ?? null,
    events,
  };
}

function mapCloneRealTestEvent(row: CloneRealTestEventRow): ClientCloneRealTestEvent {
  const payload = readRecord(row.payload) ?? {};
  const humanizationScore = readNumber(payload.humanizationScore) ?? readNumber(payload.score) ?? row.confidence ?? null;
  const reviewFlags = uniqueStrings([
    ...readStringList(payload.humanizationReviewFlags, 8),
    ...readStringList(payload.reviewFlags, 8),
  ]);

  return {
    id: row.id,
    title: row.title ?? "Metrica de humanizacao",
    summary: row.summary ?? readString(payload.outputPreview) ?? "",
    score: humanizationScore,
    humanizationScore,
    humanizationMetrics: normalizeCloneHumanizationMetrics(payload.humanizationMetrics),
    reviewFlags,
    outboundMessages: readNumber(payload.outboundMessages) ?? 0,
    outboundModes: readStringList(payload.outboundModes, 4),
    linkCount: readNumber(payload.linkCount) ?? 0,
    usedSharedCompanyContext: payload.usedSharedCompanyContext === true,
    cloneProfileEnabled: payload.cloneProfileEnabled === true,
    createdAt: row.created_at,
  };
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function readStringList(value: unknown, limit: number) {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => typeof item === "string" ? item.trim() : "")
    .filter(Boolean)
    .slice(0, limit);
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value))));
}

async function syncClientInstanceStatus(
  client: SupabaseClient,
  instance: WhatsappInstanceRow,
): Promise<WhatsappInstanceRow> {
  const token = decryptInstanceToken(instance);

  if (!token) {
    return instance;
  }

  const credentials = await loadUazapiCredentials(client);
  const result = await callUazapi(credentials, "/instance/status", {
    method: "GET",
    token,
    tolerateError: true,
  });

  if (!result.ok) {
    return instance;
  }

  const status = resolveUazapiWhatsappStatus(result.data);

  if (status === instance.status) {
    return instance;
  }

  const now = new Date().toISOString();
  const update: Record<string, unknown> = {
    status,
    last_synced_at: now,
    last_heartbeat_at: now,
  };

  if (status === "connected") {
    update.connected_at = instance.connected_at ?? now;
    update.disconnected_at = null;
  }

  await client.from("whatsapp_instances").update(update).eq("id", instance.id);

  return { ...instance, ...update } as WhatsappInstanceRow;
}

function decryptInstanceToken(instance: WhatsappInstanceRow) {
  if (!instance.instance_token_encrypted) {
    return null;
  }

  try {
    return decryptCredentialValue(instance.instance_token_encrypted);
  } catch {
    return null;
  }
}

function assertPasskeyMigrationAllowed(instance: WhatsappInstanceRow) {
  const diagnostics = readConnectionDiagnostics(instance.metadata);
  const latestAttempt = diagnostics.latestAttempt;
  const metadata = instance.metadata ?? {};
  const lastDisconnectReason =
    latestAttempt?.lastDisconnectReason ??
    latestAttempt?.finalReason ??
    readString(metadata.last_disconnect_reason);

  if (latestAttempt?.finalStatus === "passkey_blocked" || isPasskeyDisconnectReason(lastDisconnectReason)) {
    return;
  }

  throw new Error("A migracao assistida so fica disponivel quando o WhatsApp solicita chave de acesso nesta instancia.");
}

function buildProviderInstanceName(organization: CurrentOrganization, agent?: AgentRow | null) {
  const base = (organization.slug || organization.name || organization.id)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);

  const agentBase = (agent?.agent_code || agent?.sector_code || agent?.name || agent?.id || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);

  return `connectyhub-${base || organization.id.slice(0, 8)}${agentBase ? `-${agentBase}` : ""}`.slice(0, 64);
}

function buildResetProviderInstanceName(baseName: string) {
  const suffix = `reset-${Date.now().toString(36).slice(-8)}`;
  return `${baseName.slice(0, 63 - suffix.length)}-${suffix}`.slice(0, 64);
}

function normalizePhone(value: string | null | undefined) {
  const digits = value?.replace(/\D/g, "") ?? "";
  return digits || null;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNotReconnectableResetResponse(result: { data: unknown }) {
  const text = `${readProviderError(result.data) ?? ""} ${safeJsonStringify(result.data)}`.toLowerCase();
  return /not reconnectable|nao.*recuper|não.*recuper|not.*recover|cannot.*recover|can't.*recover/.test(text);
}

function safeJsonStringify(value: unknown) {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return "";
  }
}

function readProfileImageUrl(instance: WhatsappInstanceRow | null) {
  const metadata = readRecord(instance?.metadata);

  return (
    normalizeProfileImageUrl(typeof metadata?.profile_image_url === "string" ? metadata.profile_image_url : null) ??
    extractProfileImageUrl(metadata?.last_profile_response) ??
    extractProfileImageUrl(metadata?.last_status_response) ??
    extractProfileImageUrl(metadata?.last_connect_response) ??
    extractProfileImageUrl(metadata?.last_avatar_response) ??
    extractProfileImageUrl(metadata?.create_response)
  );
}

function extractProfileImageUrl(value: unknown) {
  return normalizeProfileImageUrl(
    findString(value, [
      "profileImageUrl",
      "profile_image_url",
      "profilePictureUrl",
      "profile_picture_url",
      "profilePicUrl",
      "profile_pic_url",
      "pictureUrl",
      "picture_url",
      "photoUrl",
      "photo_url",
      "imageUrl",
      "image_url",
      "avatarUrl",
      "avatar_url",
      "profileImage",
      "profilePicture",
      "profilePic",
      "profilePicThumbObj",
      "imagePreview",
      "picture",
      "photo",
      "image",
      "avatar",
    ]),
  );
}

function normalizeProfileImageUrl(value: string | null | undefined) {
  const url = value?.trim();

  if (!url || !/^https?:\/\//i.test(url)) {
    return null;
  }

  return url;
}

function findString(value: unknown, keys: string[]): string | null {
  const lowerKeys = new Set(keys.map((key) => key.toLowerCase()));
  const found = findValue(value, (key, item) => {
    return lowerKeys.has(key.toLowerCase()) && typeof item === "string" && item.trim().length > 0;
  });

  return typeof found === "string" ? found.trim() : null;
}

function findValue(value: unknown, predicate: (key: string, value: unknown) => boolean): unknown {
  if (!value || typeof value !== "object") {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findValue(item, predicate);
      if (found) return found;
    }

    return null;
  }

  for (const [key, item] of Object.entries(value as JsonRecord)) {
    if (predicate(key, item)) {
      return item;
    }

    const found = findValue(item, predicate);
    if (found) return found;
  }

  return null;
}

function normalizeQrCode(value: string | null) {
  if (!value) {
    return null;
  }

  if (value.startsWith("data:image/") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }

  if (/^[A-Za-z0-9+/=]+$/.test(value) && value.length > 120) {
    return `data:image/png;base64,${value}`;
  }

  return value;
}

function sanitizeProviderData(value: unknown): unknown {
  if (!value || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeProviderData);
  }

  return Object.fromEntries(
    Object.entries(value as JsonRecord).map(([key, item]) => {
      const normalized = key.toLowerCase();

      if (
        normalized.includes("token") ||
        normalized.includes("secret") ||
        normalized.includes("qrcode") ||
        normalized.includes("paircode") ||
        normalized.includes("pair_code") ||
        normalized.includes("pairingcode") ||
        normalized.includes("pairing_code")
      ) {
        return [key, "[redacted]"];
      }

      if (typeof item === "string" && item.length > 500 && (normalized.includes("image") || normalized.includes("photo") || normalized.includes("picture"))) {
        return [key, "[redacted-image]"];
      }

      return [key, sanitizeProviderData(item)];
    }),
  );
}

function isInvalidInstanceTokenResponse(result: { status: number; data: unknown }) {
  const message = readProviderError(result.data)?.toLowerCase() ?? "";

  return (
    (message.includes("token") && (message.includes("invalid") || message.includes("invalido") || message.includes("inválido"))) ||
    ([401, 403].includes(result.status) && message.includes("token"))
  );
}

function readProviderError(value: unknown) {
  if (typeof value === "string") {
    return value.trim() || null;
  }

  return findString(value, ["error", "message", "detail"]);
}



function preview(value: string) {
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned.length > 180 ? `${cleaned.slice(0, 177)}...` : cleaned;
}
