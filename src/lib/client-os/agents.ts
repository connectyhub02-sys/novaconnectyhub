import { requireHeadOffice } from "@/lib/admin/operation-workspace";
import { assertCanCreateAgent } from "@/lib/billing/contract-capacity";
import { validateAgentChannelSelection } from "@/lib/agents/channel-availability-server";
import "server-only";
import { officeAvatar, type OfficeAvatar } from "./office";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { leadQualificationConfigKey } from "@/lib/leads/qualification";
import { applyActivitySetup } from "@/lib/whatsapp/activity-setup";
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
import { normalizeAgentChannelConfig, disableMetaAgentChannels } from "@/lib/agents/multichannel";
import { assertBillableAccess } from "@/lib/billing/trial";
import { defaultWhatsappAgentPrompt, defaultWhatsappCloneMemory, normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";
import {
  agentPromptTemplates,
  buildAgentPromptFromTemplate,
  getAgentPromptTemplate,
  normalizeAgentPromptBuilderConfig,
  promptBuilderMetadataKey,
  type AgentPromptBuilderConfig,
} from "@/lib/whatsapp/agent-prompt-templates";
import { deleteUazapiProviderInstance } from "@/lib/whatsapp/uazapi-instance-cleanup";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { agentSituation, type AgentSituation } from "./agent-situation";
import { listClientCompanies, requireClientCompanyAccess, type ClientCompany } from "./companies";

type JsonRecord = Record<string, unknown>;

export type ClientAgent = {
  id: string;
  companyId: string;
  companyName: string;
  sectorCode: string;
  sectorName: string;
  agentCode: string;
  name: string;
  avatarUrl: string | null;
  avatarAlt: string | null;
  whatsappStatus: string | null;
  /** What the agent is really doing; null when the numbers could not be read. */
  situation: AgentSituation | null;
  personaName: string;
  officeAvatar?: OfficeAvatar;
  roleTitle: string;
  description: string | null;
  prompt: string;
  promptTemplateConfig: AgentPromptBuilderConfig;
  responsibleHuman: AgentResponsibleHuman;
  responsibleHumans: AgentResponsibleHuman[];
  status: string;
  autonomyLevel: number;
  updatedAt: string | null;
  createdAt: string | null;
};

type AgentRow = {
  id: string;
  organization_id: string;
  sector_code: string;
  sector_name: string;
  agent_code: string;
  name: string;
  avatar_url: string | null;
  avatar_alt: string | null;
  persona_name: string | null;
  role_title: string;
  description: string | null;
  prompt: string;
  status: string;
  autonomy_level: number;
  updated_at: string | null;
  created_at: string | null;
  metadata: JsonRecord | null;
};

type AgentFullRow = AgentRow & {
  profile_bio: string | null;
  llm_provider: string;
  model_id: string | null;
  requires_human_approval: boolean;
  tools: string[];
  triggers: string[];
  schedule_rrule: string | null;
  inngest_event_name: string | null;
  memory_access_level: string;
  monthly_budget_credits: number | null;
  metadata: JsonRecord | null;
};

type DeleteAgentRow = {
  id: string;
  organization_id: string;
};

type AgentWhatsappInstanceRow = {
  id: string;
  provider_instance_id: string | null;
  status: string | null;
  phone_number: string | null;
  instance_token_encrypted: string | null;
  metadata: JsonRecord | null;
};

const maxAgentNameLength = 80;
const maxSectorNameLength = 80;
const maxPromptLength = 8000;
const agentListSelectColumns = "id, organization_id, sector_code, sector_name, agent_code, name, avatar_url, avatar_alt, persona_name, role_title, description, prompt, status, autonomy_level, updated_at, created_at, metadata";
const agentFullSelectColumns = `${agentListSelectColumns}, profile_bio, llm_provider, model_id, requires_human_approval, tools, triggers, schedule_rrule, inngest_event_name, memory_access_level, monthly_budget_credits`;

export async function getClientAgentsWorkspace(
  input: string | {
    userId: string;
    organizationId?: string | null;
    company?: ClientCompany | null;
    client?: SupabaseClient;
  },
  fallbackClient: SupabaseClient = createServiceClient(),
) {
  const userId = typeof input === "string" ? input : input.userId;
  const client = typeof input === "string" ? fallbackClient : input.client ?? createServiceClient();
  const internal = typeof input !== "string" && input.company?.planCode === "internal"
    ? await requireHeadOffice(userId, input.company.id)
    : null;
  const listedCompanies = internal ? [internal] : await listClientCompanies(userId, client);
  const companies = resolveClientAgentCompanies({
    companies: listedCompanies,
    organizationId: typeof input === "string" ? null : input.organizationId,
    company: typeof input === "string" ? null : input.company,
  });
  const companyIds = companies.map((company) => company.id);

  if (companyIds.length === 0) {
    return { companies, agents: [] as ClientAgent[] };
  }

  const query = client.from("agent_registry").select(agentListSelectColumns);
  const { data, error } = await (internal
    ? query.eq("scope", "platform").is("organization_id", null)
        .contains("metadata", { admin_whatsapp: true, agent_kind: "whatsapp" })
    : query.eq("scope", "organization").in("organization_id", companyIds)
        .contains("metadata", { client_created: true, agent_kind: "whatsapp" }))
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Nao foi possivel carregar os agentes: ${error.message}`);
  }

  const companyById = new Map(companies.map((company) => [company.id, company]));
  const agents = ((data ?? []) as AgentRow[]).map((agent) => mapAgent(internal ? { ...agent, organization_id: internal.id } : agent, companyById));

  if (agents.length) {
    const { data: instances, error: instancesError } = await client.from("whatsapp_instances")
      .select("organization_id, status, metadata")
      .in("organization_id", companyIds)
      .neq("status", "archived")
      .order("updated_at", { ascending: false });
    for (const agent of agents) {
      const instance = instances?.find((row) => row.organization_id === agent.companyId
        && row.metadata?.agent_id === agent.id);
      agent.whatsappStatus = instancesError ? null : instance?.status ?? "draft";
      agent.situation = instancesError ? null : agentSituation(instance);
      agent.avatarUrl ??= readWhatsappInstanceProfileImageUrl(instance?.metadata);
    }
  }

  return { companies, agents };
}

function resolveClientAgentCompanies(input: {
  companies: ClientCompany[];
  organizationId?: string | null;
  company?: ClientCompany | null;
}) {
  const trustedCompany = input.company ?? null;

  if (trustedCompany && input.organizationId && trustedCompany.id !== input.organizationId) {
    return [];
  }

  if (trustedCompany) {
    return [trustedCompany];
  }

  if (input.organizationId) {
    const selectedCompany = input.companies.find((company) => company.id === input.organizationId);
    return selectedCompany ? [selectedCompany] : [];
  }

  return input.companies;
}

export async function createClientAgent(input: {
  userId: string;
  companyId: string;
  name: string;
  sectorName?: string;
  officeAvatar?: unknown;
  roleTitle?: string;
  prompt?: string;
  promptTemplateConfig?: unknown;
  channelConfig?: unknown;
  responsibleHumans?: unknown;
  responsibleHumanName?: string;
  responsibleHumanPhone?: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({
    userId: input.userId,
    companyId: input.companyId,
    client,
  });

  await assertClientCanCreateAgent(client, company.id);

  const channelConfig = await validateAgentChannelSelection(client, company.id, input.channelConfig);
  const name = normalizeAgentName(input.name);
  const sectorName = normalizeSectorName(input.sectorName);
  const sectorCode = createSectorCode(sectorName);
  const roleTitle = normalizeRoleTitle(input.roleTitle);
  const promptTemplateConfig = normalizeAgentPromptBuilderConfig(input.promptTemplateConfig, {
    mode: input.prompt ? "manual" : "automatic",
    profileVersion: 1,
    updatedAt: new Date().toISOString(),
  });
  if (typeof input.prompt === "string") promptTemplateConfig.mode = "manual";
  const generatedPrompt = buildAgentPromptFromTemplate({
    config: promptTemplateConfig,
    companyName: company.name,
    agentName: name,
  });
  const prompt = normalizePrompt(typeof input.prompt === "string" ? input.prompt : generatedPrompt);
  const agentCode = createAgentCode(name);
  const responsibleHumans = normalizeAgentResponsibleHumans(input.responsibleHumans ?? {
    name: input.responsibleHumanName,
    phone: input.responsibleHumanPhone,
    updatedAt: new Date().toISOString(),
  }, { requireAtLeastOne: true, requireName: true });
  const responsibleHuman = responsibleHumans[0] as AgentResponsibleHuman;
  const setup = applyActivitySetup({ config: promptTemplateConfig, agentName: name });
  const behaviorConfig = mergeResponsibleHumansIntoBehaviorConfig({ ...setup.behavior, agentEnabled: false }, responsibleHumans);

  const { data, error } = await client
    .from("agent_registry")
    .insert({
      scope: "organization",
      organization_id: company.id,
      sector_code: sectorCode,
      sector_name: sectorName,
      agent_code: agentCode,
      name,
      persona_name: name,
      avatar_alt: `Agente ${name}`,
      profile_bio: "Agente de WhatsApp criado pelo cliente para atender leads desta empresa.",
      role_title: roleTitle,
      description: "Atende leads no WhatsApp, qualifica conversas e conduz proximos passos comerciais.",
      prompt,
      llm_provider: "gemini",
      status: "draft",
      autonomy_level: 50,
      requires_human_approval: true,
      tools: ["whatsapp", "lead_scoring", "conversation_review"],
      triggers: ["connectyhub/whatsapp.message.received"],
      memory_access_level: "organization",
      created_by: input.userId,
      metadata: {
        client_created: true,
        agent_kind: "whatsapp",
        office_avatar: officeAvatar(input.officeAvatar),
        multichannel_config: channelConfig,
        company_id: company.id,
        company_name: company.name,
        sector_code: sectorCode,
        sector_name: sectorName,
        [agentResponsibleHumanMetadataKey]: serializeAgentResponsibleHuman(responsibleHuman),
        [agentResponsibleHumansMetadataKey]: serializeAgentResponsibleHumans(responsibleHumans),
        whatsapp_behavior_config: behaviorConfig,
        whatsapp_clone_profile: setup.cloneProfile,
        whatsapp_clone_memory: defaultWhatsappCloneMemory,
        [promptBuilderMetadataKey]: promptTemplateConfig,
        [leadQualificationConfigKey]: setup.qualification,
      },
    })
    .select(agentListSelectColumns)
    .single<AgentRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel criar o agente.");
  }

  return mapAgent(data, new Map([[company.id, company]]));
}

export async function updateClientAgent(input: {
  userId: string;
  agentId: string;
  companyId: string;
  organizationId?: string | null;
  name: string;
  sectorName?: string;
  officeAvatar?: unknown;
  roleTitle?: string;
  prompt?: string;
  promptTemplateConfig?: unknown;
  channelConfig?: unknown;
  responsibleHumans?: unknown;
  responsibleHumanName?: string;
  responsibleHumanPhone?: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const { agent, companies } = await requireClientAgentAccess({
    userId: input.userId,
    agentId: input.agentId,
    client,
  });

  if (input.organizationId && agent.organization_id !== input.organizationId) {
    throw new Error("Agente fora do workspace atual.");
  }

  const targetCompany = await requireClientCompanyAccess({
    userId: input.userId,
    companyId: input.companyId || agent.organization_id,
    client,
  });

  await assertBillableAccess({ organizationId: targetCompany.id, client });

  const name = normalizeAgentName(input.name);
  const sectorName = normalizeSectorName(input.sectorName);
  const sectorCode = createSectorCode(sectorName);
  const roleTitle = normalizeRoleTitle(input.roleTitle);
  let prompt = normalizePrompt(input.prompt ?? agent.prompt ?? undefined);
  const currentResponsibleHumans = readAgentResponsibleHumans(agent.metadata);
  const responsibleInput = input.responsibleHumans !== undefined
    ? input.responsibleHumans
    : input.responsibleHumanName !== undefined || input.responsibleHumanPhone !== undefined
      ? {
          name: input.responsibleHumanName,
          phone: input.responsibleHumanPhone,
          updatedAt: new Date().toISOString(),
        }
      : undefined;
  const responsibleHumans = normalizeAgentResponsibleHumans(responsibleInput, {
    requireAtLeastOne: true,
    requireName: true,
    fallback: currentResponsibleHumans,
  });
  const responsibleHuman = responsibleHumans[0] as AgentResponsibleHuman;
  const promptTemplateConfig = input.promptTemplateConfig !== undefined
    ? normalizeAgentPromptBuilderConfig(input.promptTemplateConfig, { updatedAt: new Date().toISOString() })
    : normalizeAgentPromptBuilderConfig(agent.metadata?.[promptBuilderMetadataKey]);
  const currentBehavior = normalizeWhatsappBehaviorSettings(agent.metadata?.whatsapp_behavior_config);
  if (input.prompt !== undefined && input.prompt !== agent.prompt) promptTemplateConfig.mode = "manual";
  const setup = applyActivitySetup({ config: promptTemplateConfig, agentName: name,
    previousTemplateId: normalizeAgentPromptBuilderConfig(agent.metadata?.[promptBuilderMetadataKey]).templateId,
    cloneProfile: agent.metadata?.whatsapp_clone_profile, qualification: agent.metadata?.[leadQualificationConfigKey], behavior: currentBehavior });
  if (promptTemplateConfig.mode === "automatic") prompt = normalizePrompt(buildAgentPromptFromTemplate({ config: promptTemplateConfig, companyName: targetCompany.name, agentName: name }));
  if (setup.cloneProfile.useAgentName) setup.cloneProfile.displayName = name;
  const channelConfig = await validateAgentChannelSelection(client, targetCompany.id, input.channelConfig ?? agent.metadata?.multichannel_config, targetCompany.id === agent.organization_id ? agent.metadata?.multichannel_config : undefined);
  const metadata = mergeAgentMetadata(agent.metadata, targetCompany, sectorCode, sectorName, {
    ...(input.officeAvatar !== undefined ? { office_avatar: officeAvatar(input.officeAvatar) } : {}),
    [agentResponsibleHumanMetadataKey]: serializeAgentResponsibleHuman(responsibleHuman),
    [agentResponsibleHumansMetadataKey]: serializeAgentResponsibleHumans(responsibleHumans),
    whatsapp_behavior_config: mergeResponsibleHumansIntoBehaviorConfig(setup.behavior, responsibleHumans),
    ...(promptTemplateConfig.profileVersion ? { whatsapp_clone_profile: setup.cloneProfile, [leadQualificationConfigKey]: setup.qualification } : {}),
    [promptBuilderMetadataKey]: promptTemplateConfig,
    multichannel_config: channelConfig,
    ...(targetCompany.id !== agent.organization_id ? { social_automations: { version: 1, rules: [], followUp: { enabled: false } } } : {}),
  });

  const { data, error } = await client
    .from("agent_registry")
    .update({
      organization_id: targetCompany.id,
      sector_code: sectorCode,
      sector_name: sectorName,
      name,
      persona_name: name,
      avatar_alt: `Agente ${name}`,
      role_title: roleTitle,
      prompt,
      metadata,
    })
    .eq("id", agent.id)
    .eq("scope", "organization")
    .select(agentListSelectColumns)
    .single<AgentRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel editar o agente.");
  }

  const companyById = new Map(companies.map((company) => [company.id, company]));
  companyById.set(targetCompany.id, targetCompany);

  return mapAgent(data, companyById);
}

export async function cloneClientAgent(input: {
  userId: string;
  sourceAgentId: string;
  companyId: string;
  organizationId?: string | null;
  name?: string;
  sectorName?: string;
  roleTitle?: string;
  prompt?: string;
  promptTemplateConfig?: unknown;
  responsibleHumans?: unknown;
  responsibleHumanName?: string;
  responsibleHumanPhone?: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const { agent: sourceAgent, companies } = await requireClientAgentAccess({
    userId: input.userId,
    agentId: input.sourceAgentId,
    client,
  });

  if (input.organizationId && sourceAgent.organization_id !== input.organizationId) {
    throw new Error("Agente fora do workspace atual.");
  }

  const targetCompany = await requireClientCompanyAccess({
    userId: input.userId,
    companyId: input.companyId || sourceAgent.organization_id,
    client,
  });

  await assertClientCanCreateAgent(client, targetCompany.id);

  const name = normalizeAgentName(input.name || `Copia de ${sourceAgent.name}`);
  const sectorName = normalizeSectorName(input.sectorName || sourceAgent.sector_name);
  const sectorCode = createSectorCode(sectorName);
  const roleTitle = normalizeRoleTitle(input.roleTitle || sourceAgent.role_title);
  let prompt = normalizePrompt(input.prompt || sourceAgent.prompt);
  const sourceResponsibleHumans = readAgentResponsibleHumans(sourceAgent.metadata);
  const responsibleInput = input.responsibleHumans !== undefined
    ? input.responsibleHumans
    : input.responsibleHumanName !== undefined || input.responsibleHumanPhone !== undefined
      ? {
          name: input.responsibleHumanName,
          phone: input.responsibleHumanPhone,
          updatedAt: new Date().toISOString(),
        }
      : undefined;
  const responsibleHumans = normalizeAgentResponsibleHumans(responsibleInput, {
    requireAtLeastOne: true,
    requireName: true,
    fallback: sourceResponsibleHumans,
  });
  const responsibleHuman = responsibleHumans[0] as AgentResponsibleHuman;
  const promptTemplateConfig = input.promptTemplateConfig !== undefined
    ? normalizeAgentPromptBuilderConfig(input.promptTemplateConfig, { updatedAt: new Date().toISOString() })
    : normalizeAgentPromptBuilderConfig(sourceAgent.metadata?.[promptBuilderMetadataKey]);
  const currentBehavior = normalizeWhatsappBehaviorSettings(sourceAgent.metadata?.whatsapp_behavior_config);
  if (input.prompt !== undefined && input.prompt !== sourceAgent.prompt) promptTemplateConfig.mode = "manual";
  const setup = applyActivitySetup({ config: promptTemplateConfig, agentName: name,
    previousTemplateId: normalizeAgentPromptBuilderConfig(sourceAgent.metadata?.[promptBuilderMetadataKey]).templateId,
    cloneProfile: sourceAgent.metadata?.whatsapp_clone_profile, qualification: sourceAgent.metadata?.[leadQualificationConfigKey], behavior: currentBehavior });
  if (promptTemplateConfig.mode === "automatic") prompt = normalizePrompt(buildAgentPromptFromTemplate({ config: promptTemplateConfig, companyName: targetCompany.name, agentName: name }));
  if (setup.cloneProfile.useAgentName) setup.cloneProfile.displayName = name;
  const metadata = mergeAgentMetadata(sourceAgent.metadata, targetCompany, sectorCode, sectorName, {
    multichannel_config: disableMetaAgentChannels(normalizeAgentChannelConfig(sourceAgent.metadata?.multichannel_config)),
    social_automations: { version: 1, rules: [], followUp: { enabled: false } },
    cloned_from_agent_id: sourceAgent.id,
    cloned_from_agent_name: sourceAgent.name,
    cloned_at: new Date().toISOString(),
    [agentResponsibleHumanMetadataKey]: serializeAgentResponsibleHuman(responsibleHuman),
    [agentResponsibleHumansMetadataKey]: serializeAgentResponsibleHumans(responsibleHumans),
    whatsapp_behavior_config: mergeResponsibleHumansIntoBehaviorConfig({ ...setup.behavior, agentEnabled: false }, responsibleHumans),
    ...(promptTemplateConfig.profileVersion ? { whatsapp_clone_profile: setup.cloneProfile, [leadQualificationConfigKey]: setup.qualification } : {}),
    [promptBuilderMetadataKey]: promptTemplateConfig,
  });
  if (targetCompany.id !== sourceAgent.organization_id) {
    delete metadata.whatsapp_clone_memory;
  }

  const { data, error } = await client
    .from("agent_registry")
    .insert({
      scope: "organization",
      organization_id: targetCompany.id,
      sector_code: sectorCode,
      sector_name: sectorName,
      agent_code: createAgentCode(name),
      name,
      persona_name: name,
      avatar_url: sourceAgent.avatar_url,
      avatar_alt: sourceAgent.avatar_alt || `Agente ${name}`,
      profile_bio: sourceAgent.profile_bio,
      role_title: roleTitle,
      description: sourceAgent.description,
      prompt,
      llm_provider: sourceAgent.llm_provider,
      model_id: sourceAgent.model_id,
      status: "draft",
      autonomy_level: sourceAgent.autonomy_level,
      requires_human_approval: sourceAgent.requires_human_approval,
      tools: sourceAgent.tools,
      triggers: sourceAgent.triggers,
      schedule_rrule: sourceAgent.schedule_rrule,
      inngest_event_name: sourceAgent.inngest_event_name,
      memory_access_level: sourceAgent.memory_access_level,
      monthly_budget_credits: sourceAgent.monthly_budget_credits,
      created_by: input.userId,
      metadata,
    })
    .select(agentListSelectColumns)
    .single<AgentRow>();

  if (error || !data) {
    throw new Error(error?.message ?? "Nao foi possivel clonar o agente.");
  }

  const companyById = new Map(companies.map((company) => [company.id, company]));
  companyById.set(targetCompany.id, targetCompany);

  return mapAgent(data, companyById);
}

export async function deleteClientAgent(input: {
  userId: string;
  agentId: string;
  organizationId?: string | null;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const companies = await listClientCompanies(input.userId, client);
  const companyIds = new Set(
    input.organizationId
      ? companies.filter((company) => company.id === input.organizationId).map((company) => company.id)
      : companies.map((company) => company.id),
  );

  if (companyIds.size === 0) {
    throw new Error("Nenhuma empresa cadastrada para excluir agentes.");
  }

  const { data: agent, error: agentError } = await client
    .from("agent_registry")
    .select("id, organization_id")
    .eq("id", input.agentId)
    .eq("scope", "organization")
    .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
    .maybeSingle<DeleteAgentRow>();

  if (agentError) {
    throw new Error(`Nao foi possivel validar o agente: ${agentError.message}`);
  }

  if (!agent || !companyIds.has(agent.organization_id)) {
    throw new Error("Escolha um agente vinculado a sua conta.");
  }

  await assertBillableAccess({ organizationId: agent.organization_id, client });

  await deleteAgentWhatsappInstances(client, agent, input.userId);

  const { data: deleted, error } = await client
    .from("agent_registry")
    .delete()
    .eq("id", agent.id)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (error) {
    throw new Error(`Nao foi possivel excluir o agente: ${error.message}`);
  }

  if (!deleted) {
    throw new Error("Nao foi possivel confirmar a exclusao do agente.");
  }

  revalidatePath("/dashboard/agentes");
  revalidatePath("/dashboard/whatsapp");
  revalidatePath("/admin/clientes/whatsapp");

  return agent;
}

async function deleteAgentWhatsappInstances(
  client: SupabaseClient,
  agent: DeleteAgentRow,
  userId: string,
) {
  const credentials = await loadUazapiCredentials(client);
  const { data, error } = await client
    .from("whatsapp_instances")
    .select("id, provider_instance_id, status, phone_number, instance_token_encrypted, metadata")
    .eq("organization_id", agent.organization_id)
    .contains("metadata", { agent_id: agent.id })
    .neq("status", "archived")
    .returns<AgentWhatsappInstanceRow[]>();

  if (error) {
    throw new Error(`Nao foi possivel verificar instancias do agente: ${error.message}`);
  }

  const rowsToArchive = data ?? [];

  if (rowsToArchive.length === 0) {
    return;
  }

  const now = new Date().toISOString();

  for (const row of rowsToArchive) {
    const deleteResult = await deleteUazapiProviderInstance({
      credentials,
      providerInstanceId: row.provider_instance_id,
      token: decryptAgentInstanceToken(row),
    });

    if (!deleteResult.providerDeleted && !deleteResult.skipped) {
      throw new Error(`Nao foi possivel desconectar o WhatsApp deste agente. O agente nao foi excluido para evitar cobranca duplicada.`);
    }

    const { error: archiveError } = await client
      .from("whatsapp_instances")
      .update({
        status: "archived",
        qr_status: null,
        instance_token_preview: null,
        instance_token_encrypted: null,
        webhook_url: null,
        webhook_configured_at: null,
        disconnected_at: now,
        metadata: {
          ...(row.metadata ?? {}),
          archived_reason: "agent_deleted",
          archived_agent_id: agent.id,
          archived_at: now,
          archived_by: userId,
          provider_delete_ok: deleteResult.providerDeleted,
          provider_delete_status: deleteResult.providerStatus,
          provider_delete_response: deleteResult.providerResponse,
          provider_delete_refreshed_token_used: deleteResult.refreshedTokenUsed,
          provider_delete_skipped: deleteResult.skipped,
        },
      })
      .eq("id", row.id);

    if (archiveError) {
      throw new Error(`Nao foi possivel arquivar a instancia ${row.id}: ${archiveError.message}`);
    }
  }
}

function decryptAgentInstanceToken(instance: AgentWhatsappInstanceRow) {
  if (!instance.instance_token_encrypted) {
    return null;
  }

  try {
    return decryptCredentialValue(instance.instance_token_encrypted);
  } catch {
    return null;
  }
}

async function requireClientAgentAccess(input: {
  userId: string;
  agentId: string;
  client: SupabaseClient;
}) {
  const companies = await listClientCompanies(input.userId, input.client);
  const companyIds = new Set(companies.map((company) => company.id));

  if (companyIds.size === 0) {
    throw new Error("Nenhuma empresa cadastrada para gerenciar agentes.");
  }

  const { data: agent, error } = await input.client
    .from("agent_registry")
    .select(agentFullSelectColumns)
    .eq("id", input.agentId)
    .eq("scope", "organization")
    .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
    .maybeSingle<AgentFullRow>();

  if (error) {
    throw new Error(`Nao foi possivel validar o agente: ${error.message}`);
  }

  if (!agent || !companyIds.has(agent.organization_id)) {
    throw new Error("Escolha um agente vinculado a sua conta.");
  }

  return { agent, companies };
}

async function assertClientCanCreateAgent(client: SupabaseClient, organizationId: string) {
  await assertBillableAccess({ organizationId, client });
  // The plan's agents are one pool shared by every company of the contract.
  await assertCanCreateAgent(organizationId, client);
}

const activityRoleTitles = new Set(agentPromptTemplates.map(template => template.roleTitle));

/** A title we wrote for one activity follows the activity when it changes; a title typed by the person stays. */
export function currentRoleTitle(saved: string, promptConfig: unknown) {
  return promptConfig && activityRoleTitles.has(saved) ? getAgentPromptTemplate(normalizeAgentPromptBuilderConfig(promptConfig).templateId).roleTitle : saved;
}

function mapAgent(agent: AgentRow, companyById: Map<string, ClientCompany>) {
  const company = companyById.get(agent.organization_id);
  const responsibleHumans = readAgentResponsibleHumans(agent.metadata);

  return {
    id: agent.id,
    companyId: agent.organization_id,
    companyName: company?.name ?? "Empresa",
    sectorCode: agent.sector_code,
    sectorName: agent.sector_name,
    agentCode: agent.agent_code,
    name: agent.name,
    avatarUrl: agent.avatar_url ?? null,
    avatarAlt: agent.avatar_alt ?? null,
    whatsappStatus: null as string | null,
    situation: null as AgentSituation | null,
    personaName: agent.persona_name ?? agent.name,
    officeAvatar: officeAvatar(agent.metadata?.office_avatar),
    roleTitle: currentRoleTitle(agent.role_title, agent.metadata?.[promptBuilderMetadataKey]),
    description: agent.description,
    prompt: agent.prompt,
    promptTemplateConfig: normalizeAgentPromptBuilderConfig(agent.metadata?.[promptBuilderMetadataKey]),
    responsibleHuman: responsibleHumans[0] ?? readAgentResponsibleHuman(agent.metadata),
    responsibleHumans,
    status: agent.status,
    autonomyLevel: agent.autonomy_level,
    updatedAt: agent.updated_at,
    createdAt: agent.created_at,
  } satisfies ClientAgent;
}

function mergeAgentMetadata(
  metadata: JsonRecord | null,
  company: ClientCompany,
  sectorCode: string,
  sectorName: string,
  extra: JsonRecord = {},
): JsonRecord {
  return {
    ...(metadata ?? {}),
    client_created: true,
    agent_kind: "whatsapp",
    multichannel_config: normalizeAgentChannelConfig((metadata ?? {}).multichannel_config),
    whatsapp_behavior_config: normalizeWhatsappBehaviorSettings((metadata ?? {}).whatsapp_behavior_config),
    company_id: company.id,
    company_name: company.name,
    sector_code: sectorCode,
    sector_name: sectorName,
    ...extra,
  };
}

function normalizeAgentName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");

  if (name.length < 2) {
    throw new Error("Informe o nome do agente.");
  }

  if (name.length > maxAgentNameLength) {
    throw new Error(`O nome do agente pode ter no maximo ${maxAgentNameLength} caracteres.`);
  }

  return name;
}

function normalizeRoleTitle(value: string | undefined) {
  const roleTitle = value?.trim().replace(/\s+/g, " ");
  return roleTitle || "Agente de WhatsApp";
}

function normalizeSectorName(value: string | undefined) {
  const sectorName = value?.trim().replace(/\s+/g, " ") || "Atendimento WhatsApp";

  if (sectorName.length < 2) {
    throw new Error("Informe o nome do setor.");
  }

  if (sectorName.length > maxSectorNameLength) {
    throw new Error(`O setor pode ter no maximo ${maxSectorNameLength} caracteres.`);
  }

  return sectorName;
}

function normalizePrompt(value: string | undefined) {
  const prompt = value?.trim() || defaultWhatsappAgentPrompt;

  if (prompt.length > maxPromptLength) {
    throw new Error(`O prompt pode ter no maximo ${maxPromptLength} caracteres.`);
  }

  return prompt;
}

function createSectorCode(value: string) {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);

  return slug || "atendimento";
}

function createAgentCode(value: string) {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);

  return `cliente-whatsapp-${slug || "agente"}-${Date.now().toString(36)}`;
}
