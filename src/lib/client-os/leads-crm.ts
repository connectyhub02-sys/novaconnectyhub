import { COMPANY_PHONE_SERVICE, leadCompanies } from "@/lib/intelligence/phone-companies";
import { socialChat, isSocialChat } from "./attendance-channels";
import { socialAttendant } from "@/lib/meta/social-attendant";
import { internalAgentMetadata } from "@/lib/meta/social-scope";
import "server-only";
import { readHumanMessageText, readProviderMessageText, readSerializedMediaRecord } from '@/lib/whatsapp/message-text';

import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveLeadTechnicalTracking, type LeadTechnicalTracking } from "./lead-technical-profile";
import { lookupIpLocation } from "@/lib/tracking/ip-geo";
import { createServiceClient } from "@/lib/supabase/service";
import {
  readLeadProfileImageUrl,
  syncLeadAvatarFromUazapi,
  shouldAttemptLeadAvatarSync,
  type LeadAvatarSyncInstance,
} from "@/lib/whatsapp/lead-avatar-sync";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";
import {
  resolveConversationMessageMedia,
  type WhatsappMessageMediaKind,
} from "@/lib/whatsapp/message-media";
import { resolveAttendanceLeadName } from "@/lib/whatsapp/lead-names";
import { platformWhatsappOrganizationSlug, type ConversationPanelScope } from "@/lib/whatsapp/conversation-panel-scope";
import { listClientCompanies, type ClientCompany } from "./companies";
import { historyBeforeFilter, type AttendanceHistoryCursor } from "./attendance-history-cursor";
import { templateMessageView, type TemplateButtonLabels, type TemplateView } from "@/lib/whatsapp/template-message-view";
import { templateDisplay } from "@/lib/meta/whatsapp-message-display";

type JsonRecord = Record<string, unknown>;

type LeadRow = {
  id: string;
  organization_id: string;
  channel: string;
  phone_number: string | null;
  display_name: string | null;
  status: string;
  score: number | null;
  source: string | null;
  last_event_summary: string | null;
  last_message_at: string | null;
  metadata: JsonRecord | null;
  created_at: string | null;
  updated_at: string | null;
};

type ConversationRow = {
  id: string;
  organization_id: string;
  lead_id: string | null;
  whatsapp_instance_id: string | null;
  channel: string;
  provider: string;
  provider_chat_id: string | null;
  status: string;
  last_message_preview: string | null;
  last_message_at: string | null;
  metadata: JsonRecord | null;
  created_at: string | null;
  updated_at: string | null;
};

type MessageRow = {
  id: string;
  organization_id: string;
  conversation_id: string | null;
  lead_id: string | null;
  whatsapp_instance_id: string | null;
  provider: string;
  provider_message_id: string | null;
  provider_chat_id: string | null;
  direction: "inbound" | "outbound" | "system" | "unknown";
  message_type: string | null;
  text_content: string | null;
  payload: JsonRecord | null;
  occurred_at: string | null;
  created_at: string | null;
};

type CommerceAgentMessageRow = {
  id: string;
  organization_id: string;
  commerce_session_id: string | null;
  lead_id: string | null;
  conversation_id: string | null;
  role: "lead" | "assistant" | "system" | "tool";
  channel: string;
  surface: string | null;
  content: string;
  metadata: JsonRecord | null;
  created_at: string | null;
};

type IntelligenceEventRow = {
  id: string;
  organization_id: string | null;
  source_type: string;
  source_id: string | null;
  event_type: string;
  title: string;
  summary: string | null;
  tags: string[] | null;
  payload: JsonRecord | null;
  occurred_at: string | null;
};

type AgentRow = {
  id: string;
  organization_id: string | null;
  name: string;
  persona_name: string | null;
  avatar_url: string | null;
  status?: string | null;
  requires_human_approval?: boolean | null;
  metadata: JsonRecord | null;
};

type OrganizationRow = {
  id: string;
  name: string;
  slug: string | null;
  plan_code: string;
  status: string;
  created_at: string | null;
};

type WhatsappInstanceAvatarRow = LeadAvatarSyncInstance & {
  id: string;
  instance_token_encrypted: string | null;
  metadata: JsonRecord | null;
};

type WhatsappInstanceQueueRow = {
  id: string;
  organization_id: string;
  connectyhub_api_client_id: string | null;
  connectyhub_api_visibility: string | null;
  phone_number: string | null;
  display_name: string | null;
  status: string | null;
  metadata: JsonRecord | null;
};

type AdminLeadCrmWorkspaceScope = "all" | ConversationPanelScope;

export type ClientLeadStatus = "new" | "active" | "qualified" | "won" | "lost" | "archived";

export type ClientLeadMessageDirection = "inbound" | "outbound" | "system" | "unknown";

export type ClientLeadMessageAuthor = "lead" | "ai" | "human" | "system" | "unknown";

export type ClientLeadQuotedMessage = {
  providerMessageId: string | null;
  direction: ClientLeadMessageDirection | null;
  authorLabel: string | null;
  type: string | null;
  text: string;
};

export type ClientLeadMessage = {
  id: string;
  direction: ClientLeadMessageDirection;
  author: ClientLeadMessageAuthor;
  authorLabel: string;
  authorSource: string;
  channel: string;
  surface: string | null;
  originSource: string;
  originDevice: string | null;
  originConfidence: "high" | "medium" | "low";
  agentRunId: string | null;
  agentId: string | null;
  provider: string;
  providerMessageId: string | null;
  providerChatId: string | null;
  type: string;
  text: string;
  quotedMessage: ClientLeadQuotedMessage | null;
  mediaKind: WhatsappMessageMediaKind;
  mediaMimeType: string | null;
  mediaFileName: string | null;
  mediaTranscription: {
    provider: string | null;
    model: string | null;
    mimeType: string | null;
    byteLength: number | null;
    transcribedAt: string | null;
  } | null;
  mediaUrl: string | null;
  /** WhatsApp reaction: shown under the message it reacts to, never as a message of its own. Empty emoji removes it. */
  reaction: { emoji: string; targetProviderMessageId: string | null } | null;
  contact: { name: string; phone: string | null } | null;
  location: { latitude: number; longitude: number; name: string | null } | null;
  /** Template or carousel as WhatsApp shows it. Media parts load from mediaPartUrl(part). */
  template: TemplateView | null;
  deleted: boolean;
  edited: boolean;
  occurredAt: string | null;
};

export type ClientLeadActivity = {
  id: string;
  title: string;
  summary: string;
  type: string;
  occurredAt: string | null;
  tone: "cyan" | "green" | "amber" | "rose" | "zinc";
};

export type ClientLeadConversationFile = {
  id: string;
  whatsappInstanceId: string | null;
  whatsappInstanceName: string | null;
  whatsappInstancePhone: string | null;
  whatsappInstanceStatus: string | null;
  agentId: string | null;
  agentName: string | null;
  agentAvatarUrl: string | null;
  channel: string;
  provider: string;
  providerChatId: string | null;
  status: string | null;
  preview: string | null;
  messageCount: number;
  messages: ClientLeadMessage[];
  humanIntervention: ClientLeadHumanIntervention;
  createdAt: string | null;
  updatedAt: string | null;
  lastMessageAt: string | null;
};

export type ClientLeadHumanIntervention = {
  active: boolean;
  pausedUntil: string | null;
  reason: string | null;
  source: string | null;
  updatedAt: string | null;
};

export type ClientLeadRecord = {
  whatsappBlocked?: boolean;
  phoneBusinesses?: ReturnType<typeof leadCompanies>;
  id: string;
  companyId: string;
  companyName: string;
  companyPlan: string;
  agentName: string | null;
  agentAvatarUrl: string | null;
  avatarUrl: string | null;
  name: string;
  phone: string | null;
  email: string | null;
  status: ClientLeadStatus;
  score: number;
  channel: string;
  source: string;
  summary: string;
  qualification: {
    purpose: string | null;
    budget: string | null;
    timeframe: string | null;
    objections: string | null;
    mainPain: string | null;
    volumeOrContext: string | null;
    decisionAuthority: string | null;
    nextStepAcceptance: string | null;
    temperature: "cold" | "warm" | "hot" | "vip" | null;
    nextBestQuestion: string | null;
    nextBestAction: string | null;
    answeredQuestionIds: string[];
    missingQuestionIds: string[];
    scoring?: {
      rawScore: number; maxScore: number; disqualified: boolean; reasons: string[];
      answers: Array<{ question: string; answer: string; optionLabel: string; points: number; disqualifies: boolean }>;
    };
    updatedAt: string | null;
    fields: Array<{
      key: string;
      label: string;
      value: string;
    }>;
  };
  technical: {
    origin: string;
    /** Click-to-WhatsApp ad that brought the conversation (first ad keeps the credit). */
    adReferral?: { headline: string | null; sourceUrl: string | null; sourceId: string | null; at: string | null } | null;
    pushPermission?: string | null;
    landingPage?: string | null;
    referrer?: string | null;
    campaign?: string | null;
    medium?: string | null;
    device: string | null;
    browser: string | null;
    os: string | null;
    location: string | null;
    preciseLocation?: LeadTechnicalTracking["preciseLocation"];
    ipAddress: string | null;
    lastClick: string | null;
    deliveryAddress: string | null;
    billingAddress?: string | null;
    billingDocumentPreview?: string | null;
    deliveryCep: string | null;
    customerDocument: string | null;
  };
  conversation: {
    id: string | null;
    whatsappInstanceId: string | null;
    whatsappInstanceName: string | null;
    whatsappInstancePhone: string | null;
    whatsappInstanceStatus: string | null;
    agentId: string | null;
    agentName: string | null;
    agentAvatarUrl: string | null;
    status: string | null;
    preview: string | null;
    messageCount: number;
    messages: ClientLeadMessage[];
    humanIntervention: ClientLeadHumanIntervention;
  };
  leadFile: {
    conversationCount: number;
    messageCount: number;
    trackingEventCount: number;
    intelligenceEventCount: number;
    firstSeenAt: string | null;
    lastSeenAt: string | null;
    conversations: ClientLeadConversationFile[];
    trackingEvents: ClientLeadActivity[];
    intelligenceEvents: ClientLeadActivity[];
  };
  activities: ClientLeadActivity[];
  createdAt: string | null;
  updatedAt: string | null;
  lastMessageAt: string | null;
};

export type ClientLeadAttendanceQueue = {
  key: string;
  companyId: string;
  agentId: string | null;
  whatsappInstanceId: string | null;
  label: string;
  detail: string | null;
  phone: string | null;
  status: string | null;
  avatarUrl: string | null;
};

export type ClientLeadCrmWorkspace = {
  companies: ClientCompany[];
  attendanceQueues: ClientLeadAttendanceQueue[];
  leads: ClientLeadRecord[];
  stats: {
    total: number;
    new: number;
    active: number;
    qualified: number;
    converted: number;
    archived: number;
  };
  warnings?: string[];
};

export type AttendanceHistoryPage = {
  technical?: import("./lead-technical-profile").LeadTechnicalTracking;
  messages: ClientLeadMessage[];
  activities: ClientLeadActivity[];
  trackingEvents: ClientLeadActivity[];
  cursor: AttendanceHistoryCursor | null;
};

export async function getAttendanceHistory(input: {
  client?: SupabaseClient;
  organizationId: string | null;
  isPlatformAdmin: boolean;
  leadId: string;
  conversationId: string | null;
  kind: "messages" | "events";
  cursor: AttendanceHistoryCursor;
}): Promise<AttendanceHistoryPage | null> {
  if (!input.isPlatformAdmin && !input.organizationId) return null;
  const client = input.client ?? createServiceClient();
  let leadQuery = client.from("leads").select("*").eq("id", input.leadId);
  if (!input.isPlatformAdmin) leadQuery = leadQuery.eq("organization_id", input.organizationId!);
  const leadResult = await leadQuery.maybeSingle();
  if (leadResult.error) throw leadResult.error;
  const lead = leadResult.data as LeadRow | null;
  if (!lead) return null;
  const organizationId = lead.organization_id;
  const conversationsResult = await client.from("conversations")
    .select("*").eq("organization_id", organizationId).eq("lead_id", lead.id)
    .order("last_message_at", { ascending: false }).order("id", { ascending: false });
  if (conversationsResult.error) throw conversationsResult.error;
  const conversations = (conversationsResult.data ?? []) as ConversationRow[];
  const instanceIds = uniqueStrings(conversations.map((conversation) => conversation.whatsapp_instance_id));
  if (!instanceIds.length && !conversations.some(socialChat)) return null;
  const instancesResult = !instanceIds.length ? {data: [], error: null} : await client.from("whatsapp_instances")
    .select("id, organization_id, connectyhub_api_client_id, connectyhub_api_visibility, phone_number, display_name, status, metadata")
    .eq("organization_id", organizationId).in("id", instanceIds);
  if (instancesResult.error) throw instancesResult.error;
  const instances = new Map(((instancesResult.data ?? []) as WhatsappInstanceQueueRow[])
    .filter(isLeadCrmWhatsappInstance).map((instance) => [instance.id, instance]));
  const visibleConversations = conversations.filter((conversation) => socialChat(conversation) || instances.has(conversation.whatsapp_instance_id ?? "")
    && !isSelfEchoConversation(conversation, instances));
  if (!visibleConversations.length) return null;

  if (input.kind === "events") {
    let position = input.cursor.events;
    const matched: IntelligenceEventRow[] = [];
    // Scan bounded pages so older tracking events remain reachable even when
    // another lead generates most of the organization's recent activity.
    for (let page = 0; page < 3 && position !== null && matched.length < 30; page += 1) {
      let query = client.from("intelligence_events")
        .select("id, organization_id, source_type, source_id, event_type, title, summary, tags, payload, occurred_at")
        .eq("organization_id", organizationId)
        .order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(501);
      if (position) query = query.or(historyBeforeFilter("occurred_at", position));
      const result = await query;
      if (result.error) throw result.error;
      const rows = (result.data ?? []) as IntelligenceEventRow[];
      const batch = rows.slice(0, 500);
      matched.push(...matchLeadEvents(lead, visibleConversations, batch));
      const last = batch.at(-1);
      position = rows.length > 500 && last?.occurred_at ? { at: last.occurred_at, id: last.id } : null;
    }
    const activities = buildActivities(lead, visibleConversations, matched);
    return { messages: [], activities, trackingEvents: activities.filter(isTrackingActivity), technical: withIpLocation(resolveLeadTechnicalTracking(readRecord(lead.metadata) ?? {}, matched)), cursor: position ? { events: position } : null };
  }

  const conversation = visibleConversations.find((item) => item.id === input.conversationId);
  if (!conversation) return null;
  const [whatsappResult, commerceResult] = await Promise.all([
    (async () => {
      if (input.cursor.whatsapp === null) return [];
      let query = client.from("conversation_messages").select(conversationMessageColumns)
        .eq("organization_id", organizationId).eq("conversation_id", conversation.id)
        .order("occurred_at", { ascending: false }).order("id", { ascending: false }).limit(51);
      if (input.cursor.whatsapp) query = query.or(historyBeforeFilter("occurred_at", input.cursor.whatsapp));
      const result = await query;
      if (result.error) throw result.error;
      return (result.data ?? []) as MessageRow[];
    })(),
    (async () => {
      if (input.cursor.commerce === null) return [];
      let query = client.from("commerce_agent_messages").select(commerceAgentMessageColumns)
        .eq("organization_id", organizationId).in("role", ["lead", "assistant"])
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(51);
      query = conversation.id === visibleConversations[0].id
        ? query.or(`conversation_id.eq.${conversation.id},and(conversation_id.is.null,lead_id.eq.${lead.id})`)
        : query.eq("conversation_id", conversation.id);
      if (input.cursor.commerce) query = query.or(historyBeforeFilter("created_at", input.cursor.commerce));
      const result = await query;
      if (result.error) throw result.error;
      return (result.data ?? []) as CommerceAgentMessageRow[];
    })(),
  ]);
  const whatsapp = whatsappResult.slice(0, 50);
  const commerce = commerceResult.slice(0, 50);
  const lastWhatsapp = whatsapp.at(-1);
  const lastCommerce = commerce.at(-1);
  const cursor = {
    whatsapp: whatsappResult.length > 50 && lastWhatsapp?.occurred_at ? { at: lastWhatsapp.occurred_at, id: lastWhatsapp.id } : null,
    commerce: commerceResult.length > 50 && lastCommerce?.created_at ? { at: lastCommerce.created_at, id: lastCommerce.id } : null,
  };
  const fallback = new Map([[lead.id, visibleConversations[0].id]]);
  const rows = [...whatsapp, ...commerce.map((row) => mapCommerceAgentMessageToConversationMessage(row, fallback)).filter((row): row is MessageRow => Boolean(row))]
    .sort((a, b) => compareDateAsc(a.occurred_at, b.occurred_at) || a.id.localeCompare(b.id));
  await attachTemplateButtonLabels(client, rows);
  return { messages: rows.map((row) => mapMessage(row, rows, conversation.channel)), activities: [], trackingEvents: [], cursor: cursor.whatsapp || cursor.commerce ? cursor : null };
}

type LeadCrmLoadOptions = {
  includeEvents?: boolean;
  leadLimit?: number;
  messageLimit?: number;
  syncAvatars?: boolean;
};

export async function getClientLeadCrmWorkspace(input: {
  userId: string;
  organizationId?: string | null;
  company?: ClientCompany | null;
  client?: SupabaseClient;
} & LeadCrmLoadOptions): Promise<ClientLeadCrmWorkspace> {
  const client = input.client ?? createServiceClient();
  let companies: ClientCompany[];

  try {
    companies = await listClientCompanies(input.userId, client);
  } catch (error) {
    return buildEmptyWorkspace([], [toLoadWarning("empresas", error)]);
  }

  const resolvedCompanies = resolveClientWorkspaceCompanies({
    companies,
    organizationId: input.organizationId,
    company: input.company,
  });

  if (resolvedCompanies.warning) {
    return buildEmptyWorkspace(resolvedCompanies.companies, [resolvedCompanies.warning]);
  }

  return getLeadCrmWorkspaceForCompanies({
    client,
    companies: resolvedCompanies.companies,
    includeEvents: input.includeEvents,
    leadLimit: input.leadLimit,
    messageLimit: input.messageLimit,
    syncAvatars: input.syncAvatars,
  });
}

export async function getAdminLeadCrmWorkspace(input: {
  client?: SupabaseClient;
  limit?: number;
  scope?: AdminLeadCrmWorkspaceScope;
} & LeadCrmLoadOptions = {}): Promise<ClientLeadCrmWorkspace> {
  const client = input.client ?? createServiceClient();
  const scope = input.scope ?? "all";
  let organizationRows: OrganizationRow[] = [];

  try {
    let organizationsQuery = client
      .from("organizations")
      .select("id, name, slug, plan_code, status, created_at")
      .order("created_at", { ascending: false });

    if (scope === "platform_internal") {
      organizationsQuery = organizationsQuery
        .eq("slug", platformWhatsappOrganizationSlug)
        .limit(1);
    } else {
      organizationsQuery = organizationsQuery.limit(500);
    }

    const organizationsResult = await organizationsQuery;

    if (organizationsResult.error) {
      return buildEmptyWorkspace([], [toLoadWarning("organizacoes", organizationsResult.error)]);
    }

    organizationRows = (organizationsResult.data ?? []) as OrganizationRow[];
    // The platform's own operation can be older than the recent customer window.
    if (scope === "all" && !organizationRows.some(row => row.slug === platformWhatsappOrganizationSlug)) {
      const internalResult = await client.from("organizations")
        .select("id, name, slug, plan_code, status, created_at")
        .eq("slug", platformWhatsappOrganizationSlug).eq("plan_code", "internal").limit(1);
      if (internalResult.error) throw internalResult.error;
      organizationRows.push(...((internalResult.data ?? []) as OrganizationRow[]));
    }
  } catch (error) {
    return buildEmptyWorkspace([], [toLoadWarning("organizacoes", error)]);
  }

  const companies = organizationRows.map((organization) => ({
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    brandLogoUrl: null,
    brandLogoAlt: organization.name,
    planCode: organization.plan_code,
    status: organization.status,
    role: "platform_admin",
    createdAt: organization.created_at,
  } satisfies ClientCompany));

  return getLeadCrmWorkspaceForCompanies({
    client,
    companies,
    includeEvents: input.includeEvents,
    leadLimit: input.limit ?? 300,
    messageLimit: input.messageLimit,
    syncAvatars: input.syncAvatars,
  });
}

function buildEmptyWorkspace(companies: ClientCompany[], warnings: string[] = []): ClientLeadCrmWorkspace {
  return {
    companies,
    attendanceQueues: [],
    leads: [],
    stats: {
      total: 0,
      new: 0,
      active: 0,
      qualified: 0,
      converted: 0,
      archived: 0,
    },
    ...(warnings.length ? { warnings } : {}),
  };
}

function resolveClientWorkspaceCompanies(input: {
  companies: ClientCompany[];
  organizationId?: string | null;
  company?: ClientCompany | null;
}) {
  let companies = input.companies;
  const trustedCompany = input.company ?? null;

  if (trustedCompany && input.organizationId && trustedCompany.id !== input.organizationId) {
    return {
      companies: [],
      warning: "Empresa selecionada nao corresponde ao workspace atual.",
    };
  }

  if (trustedCompany) {
    if (!companies.some((company) => company.id === trustedCompany.id)) {
      companies = [trustedCompany, ...companies];
    }

    return {
      companies: [trustedCompany],
      warning: null,
    };
  }

  if (input.organizationId) {
    const selectedCompany = companies.find((company) => company.id === input.organizationId) ?? null;

    if (!selectedCompany) {
      return {
        companies: [],
        warning: "Empresa selecionada nao esta vinculada a sua conta.",
      };
    }

    return {
      companies: [selectedCompany],
      warning: null,
    };
  }

  return {
    companies,
    warning: null,
  };
}

async function getLeadCrmWorkspaceForCompanies(input: {
  client: SupabaseClient;
  companies: ClientCompany[];
  includeEvents?: boolean;
  leadLimit?: number;
  messageLimit?: number;
  syncAvatars?: boolean;
}): Promise<ClientLeadCrmWorkspace> {
  const companyIds = input.companies.map((company) => company.id);

  if (!companyIds.length) {
    return buildEmptyWorkspace(input.companies);
  }

  // Bound PostgREST URLs (also returned in response headers) for the admin workspace.
  if (input.companies.length > 50) {
    const workspaces: ClientLeadCrmWorkspace[] = [];
    for (const batch of chunkArray(chunkArray(input.companies, 50), 2)) {
      workspaces.push(...await Promise.all(batch.map(companies => (
        getLeadCrmWorkspaceForCompanies({ ...input, companies })
      ))));
    }
    const leads = workspaces.flatMap(workspace => workspace.leads)
      .sort((a, b) => compareDateDesc(a.updatedAt, b.updatedAt))
      .slice(0, input.leadLimit ?? 160);
    const warnings = uniqueStrings(workspaces.flatMap(workspace => workspace.warnings ?? []));
    return {
      companies: input.companies,
      attendanceQueues: workspaces.flatMap(workspace => workspace.attendanceQueues),
      leads,
      stats: buildStats(leads),
      ...(warnings.length ? { warnings } : {}),
    };
  }

  const warnings: string[] = [];
  let leadRows: LeadRow[] = [];
  let conversationRows: ConversationRow[] = [];
  let agentRows: AgentRow[] = [];
  let whatsappInstanceRows: WhatsappInstanceQueueRow[] = [];
  let eventRows: IntelligenceEventRow[] = [];

  try {
    // The head office's own agents live in the platform scope, without a company.
    const headOffice = input.companies.find((company) => company.slug === platformWhatsappOrganizationSlug && company.planCode === "internal");
    const [agentsResult, whatsappInstancesResult, headOfficeAgentsResult] = await Promise.all([
      input.client
        .from("agent_registry")
        .select("id, organization_id, name, persona_name, avatar_url, status, requires_human_approval, metadata")
        .eq("scope", "organization")
        .in("organization_id", companyIds)
        .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
        .order("updated_at", { ascending: false })
        .limit(240),
      input.client
        .from("whatsapp_instances")
        .select("id, organization_id, connectyhub_api_client_id, connectyhub_api_visibility, phone_number, display_name, status, metadata")
        .in("organization_id", companyIds)
        .neq("status", "archived")
        .order("updated_at", { ascending: false })
        .limit(240),
      headOffice ? input.client
        .from("agent_registry")
        .select("id, organization_id, name, persona_name, avatar_url, status, requires_human_approval, metadata")
        .eq("scope", "platform")
        .is("organization_id", null)
        .contains("metadata", internalAgentMetadata)
        .neq("status", "archived")
        .order("updated_at", { ascending: false })
        .limit(40) : { data: [], error: null },
    ]);

    if (agentsResult.error) {
      warnings.push(toLoadWarning("agentes", agentsResult.error));
    } else {
      agentRows = (agentsResult.data ?? []) as AgentRow[];
    }

    if (headOfficeAgentsResult.error) {
      warnings.push(toLoadWarning("agentes da sede", headOfficeAgentsResult.error));
    } else if (headOffice && headOfficeAgentsResult.data?.length) {
      // As in the social queue, the head office is served only by its platform agents.
      agentRows = [
        ...(headOfficeAgentsResult.data as AgentRow[]).map((agent) => ({ ...agent, organization_id: headOffice.id })),
        ...agentRows.filter((agent) => agent.organization_id !== headOffice.id),
      ];
    }

    if (whatsappInstancesResult.error) {
      warnings.push(toLoadWarning("instancias WhatsApp", whatsappInstancesResult.error));
    } else {
      whatsappInstanceRows = (whatsappInstancesResult.data ?? []) as WhatsappInstanceQueueRow[];
    }

    if (input.includeEvents ?? true) {
      const eventsResult = await input.client
        .from("intelligence_events")
        .select("id, organization_id, source_type, source_id, event_type, title, summary, tags, payload, occurred_at")
        .in("organization_id", companyIds)
        .order("occurred_at", { ascending: false })
        .limit(1200);

      if (eventsResult.error) {
        warnings.push(toLoadWarning("eventos dos leads", eventsResult.error));
      } else {
        eventRows = (eventsResult.data ?? []) as IntelligenceEventRow[];
      }
    }
  } catch (error) {
    warnings.push(toLoadWarning("dados complementares dos leads", error));
  }

  const leadCrmWhatsappInstanceRows = whatsappInstanceRows.filter(isLeadCrmWhatsappInstance);
  const leadCrmWhatsappInstanceIds = leadCrmWhatsappInstanceRows.map((instance) => instance.id);
  const whatsappInstanceById = new Map(leadCrmWhatsappInstanceRows.map((instance) => [instance.id, instance]));

  try {
    if (companyIds.length) {
      const leadLimit = input.leadLimit ?? 160;
      const conversationLimit = Math.max(leadLimit, leadLimit * 2);
      const conversationsResult = await input.client
        .from("conversations")
        .select("id, organization_id, lead_id, whatsapp_instance_id, channel, provider, provider_chat_id, status, last_message_preview, last_message_at, metadata, created_at, updated_at")
        .in("organization_id", companyIds)
        .or([
          ...(leadCrmWhatsappInstanceIds.length ? [`whatsapp_instance_id.in.(${leadCrmWhatsappInstanceIds.join(",")})`] : []),
          "and(provider.eq.meta,whatsapp_instance_id.is.null,channel.in.(instagram_direct,facebook_messenger))",
        ].join(","))
        .not("lead_id", "is", null)
        .order("updated_at", { ascending: false })
        .limit(conversationLimit);

      if (conversationsResult.error) {
        warnings.push(toLoadWarning("conversas", conversationsResult.error));
      } else {
        conversationRows = (conversationsResult.data ?? []) as ConversationRow[];
      }
    }
  } catch (error) {
    warnings.push(toLoadWarning("conversas", error));
  }

  conversationRows = conversationRows.filter((conversation) => socialChat(conversation) || (whatsappInstanceById.has(conversation.whatsapp_instance_id ?? "") && !isSelfEchoConversation(conversation, whatsappInstanceById)));

  let leadIds = uniqueStrings(conversationRows.map((conversation) => conversation.lead_id));
  // Leads that stay in the list even when another agent of the company is much busier.
  let reservedLeadIds = new Set<string>();

  try {
    const leadLimit = input.leadLimit ?? 160;
    if (companyIds.length === 1 && leadCrmWhatsappInstanceIds.length > 1 && leadIds.length > leadLimit * 0.5) {
      const share = Math.floor(leadLimit / leadCrmWhatsappInstanceIds.length);
      const perLine = share ? await Promise.all(leadCrmWhatsappInstanceIds.map((instanceId) => input.client
        .from("conversations")
        .select("id, organization_id, lead_id, whatsapp_instance_id, channel, provider, provider_chat_id, status, last_message_preview, last_message_at, metadata, created_at, updated_at")
        .in("organization_id", companyIds)
        .eq("whatsapp_instance_id", instanceId)
        .not("lead_id", "is", null)
        .order("updated_at", { ascending: false })
        .limit(share))) : [];
      const failed = perLine.find((result) => result.error);
      if (failed) throw failed.error;
      const lineRows = perLine.flatMap((result) => (result.data ?? []) as ConversationRow[])
        .filter((conversation) => !isSelfEchoConversation(conversation, whatsappInstanceById));
      conversationRows = [...new Map([...conversationRows, ...lineRows].map((conversation) => [conversation.id, conversation])).values()];
      reservedLeadIds = new Set(uniqueStrings(lineRows.map((conversation) => conversation.lead_id)));
      leadIds = [...new Set([...reservedLeadIds, ...leadIds])].slice(0, leadLimit);
    }
  } catch (error) {
    warnings.push(toLoadWarning("conversas de cada agente", error));
  }

  try {
    if (leadIds.length) {
      const leadsResult = await input.client
        .from("leads")
        .select("id, organization_id, channel, phone_number, display_name, status, score, source, last_event_summary, last_message_at, metadata, created_at, updated_at")
        .in("organization_id", companyIds)
        .in("id", leadIds)
        .order("updated_at", { ascending: false })
        .limit(input.leadLimit ?? 160);

      if (leadsResult.error) {
        warnings.push(toLoadWarning("leads", leadsResult.error));
      } else {
        leadRows = (leadsResult.data ?? []) as LeadRow[];
      }
    }
  } catch (error) {
    warnings.push(toLoadWarning("leads", error));
  }

  // Instant forms create CRM records before any conversation or outreach exists.
  try {
    const result = await input.client.from("leads")
      .select("id, organization_id, channel, phone_number, display_name, status, score, source, last_event_summary, last_message_at, metadata, created_at, updated_at")
      .in("organization_id", companyIds)
      .eq("source", "meta_lead_ads")
      .eq("channel", "meta_lead_ads")
      .order("updated_at", { ascending: false })
      .limit(input.leadLimit ?? 160);
    if (result.error) {
      warnings.push(toLoadWarning("leads dos formularios Meta", result.error));
    } else {
      leadRows = [...new Map([...leadRows, ...((result.data ?? []) as LeadRow[])]
        .map(lead => [lead.id, lead])).values()]
        .sort((a, b) => Number(reservedLeadIds.has(b.id)) - Number(reservedLeadIds.has(a.id)) || compareDateDesc(a.updated_at, b.updated_at))
        .slice(0, input.leadLimit ?? 160)
        .sort((a, b) => compareDateDesc(a.updated_at, b.updated_at));
    }
  } catch (error) {
    warnings.push(toLoadWarning("leads dos formularios Meta", error));
  }

  const loadedLeadIds = new Set(leadRows.map((lead) => lead.id));
  conversationRows = conversationRows.filter((conversation) => (
    Boolean(conversation.lead_id) && loadedLeadIds.has(conversation.lead_id as string)
  ));

  const conversationIds = conversationRows.map((conversation) => conversation.id);
  let messageRows: MessageRow[] = [];
  let commerceMessageRows: MessageRow[] = [];

  try {
    if (conversationIds.length) {
      const messagesResult = await loadConversationMessageRows({
        client: input.client,
        companyIds,
        conversationIds,
        messageLimit: input.messageLimit,
      });

      messageRows = messagesResult.rows;
      warnings.push(...messagesResult.warnings);
    }
  } catch (error) {
    warnings.push(toLoadWarning("mensagens", error));
  }

  try {
    if (conversationIds.length || leadIds.length) {
      const commerceMessagesResult = await loadCommerceAgentMessageRows({
        client: input.client,
        companyIds,
        conversationIds,
        fallbackConversationIdByLead: buildFallbackConversationIdByLead(conversationRows),
        leadIds,
        messageLimit: input.messageLimit,
      });

      commerceMessageRows = commerceMessagesResult.rows;
      warnings.push(...commerceMessagesResult.warnings);
    }
  } catch (error) {
    warnings.push(toLoadWarning("mensagens da loja", error));
  }

  const companyById = new Map(input.companies.map((company) => [company.id, company]));
  const accountContactNames = new Map<string, string>();
  const platformLeadIds = leadRows.filter(lead => lead.channel === "whatsapp" && companyById.get(lead.organization_id)?.slug === platformWhatsappOrganizationSlug).map(lead => lead.id);
  if (platformLeadIds.length) {
    try {
      const result = await input.client.rpc("platform_notice_contact_names", { p_leads: platformLeadIds });
      if (result.error) throw result.error;
      for (const contact of result.data ?? []) accountContactNames.set(contact.lead_id, contact.contact_name);
    } catch (error) {
      warnings.push(toLoadWarning("nomes dos contatos dos avisos", error));
    }
  }
  const agentByOrgId = new Map<string, AgentRow>();
  const agentById = new Map(agentRows.map((agent) => [agent.id, agent]));
  let syncedAvatarMetadata = new Map<string, JsonRecord>();

  if (input.syncAvatars ?? true) {
    try {
      syncedAvatarMetadata = await syncMissingLeadAvatarsForCrm({
        client: input.client,
        leads: leadRows,
        conversations: conversationRows,
        connectedInstanceIds: new Set(leadCrmWhatsappInstanceRows.filter(instance => instance.status === "connected").map(instance => instance.id)),
      });
    } catch (error) {
      warnings.push(toLoadWarning("fotos dos leads", error));
    }
  }

  const hydratedLeadRows = leadRows.map((lead) => {
    const metadata = syncedAvatarMetadata.get(lead.id);

    return metadata ? { ...lead, metadata } : lead;
  });

  const agentsByOrgId = groupBy(agentRows, (agent) => agent.organization_id ?? "none");
  const socialAgentByOrgChannel = new Map([...agentsByOrgId].flatMap(([organizationId, agents]) => (["instagram_direct", "facebook_messenger"] as const)
    .map((channel) => [`${organizationId}:${channel}`, socialAttendant(agents, channel)] as const)));
  const lineAvatarByAgentId = new Map([...leadCrmWhatsappInstanceRows]
    .sort((a, b) => Number(a.status === "connected") - Number(b.status === "connected"))
    .map((instance) => [readString(readRecord(instance.metadata)?.agent_id) ?? "", readWhatsappInstanceAvatarUrl(instance)] as const)
    .filter((entry) => entry[0] && entry[1]));

  for (const agent of agentRows) {
    if (agent.organization_id && !agentByOrgId.has(agent.organization_id)) {
      agentByOrgId.set(agent.organization_id, agent);
    }
  }

  const conversationsByLead = groupBy(conversationRows, (conversation) => conversation.lead_id ?? "none");
  await attachTemplateButtonLabels(input.client, messageRows);
  const messagesByConversation = groupBy([...messageRows, ...commerceMessageRows], (message) => message.conversation_id ?? "none");
  const leads = hydratedLeadRows.map((lead) => {
    const company = companyById.get(lead.organization_id);
    const conversations = conversationsByLead.get(lead.id) ?? [];
    const events = matchLeadEvents(lead, conversations, eventRows);
    const agent = agentByOrgId.get(lead.organization_id) ?? null;

    return mapLeadRecord({
      lead,
      accountContactName: accountContactNames.get(lead.id),
      company,
      agent,
      conversations,
      agentById,
      socialAgentByOrgChannel,
      lineAvatarByAgentId,
      whatsappInstanceById,
      messagesByConversation,
      events,
    });
  });

  return {
    companies: input.companies,
    attendanceQueues: buildAttendanceQueues({
      agents: agentRows,
      companies: input.companies,
      instances: leadCrmWhatsappInstanceRows,
    }),
    leads,
    stats: buildStats(leads),
    ...(warnings.length ? { warnings } : {}),
  };
}

function toLoadWarning(scope: string, error: unknown) {
  logLeadCrmLoadError(scope, error);
  return `Nao foi possivel atualizar ${scope} agora. Tente novamente em instantes.`;
}

function logLeadCrmLoadError(scope: string, error: unknown) {
  console.error(`[LeadCRM] Falha ao carregar ${scope}`, error);
}

const conversationMessageColumns = "id, organization_id, conversation_id, lead_id, whatsapp_instance_id, provider, provider_message_id, provider_chat_id, direction, message_type, text_content, payload, occurred_at, created_at";
const conversationMessageSlimColumns = "id, organization_id, conversation_id, lead_id, whatsapp_instance_id, provider, provider_message_id, provider_chat_id, direction, message_type, text_content, occurred_at, created_at";
const commerceAgentMessageColumns = "id, organization_id, commerce_session_id, lead_id, conversation_id, role, channel, surface, content, metadata, created_at";

async function loadConversationMessageRows(input: {
  client: SupabaseClient;
  companyIds: string[];
  conversationIds: string[];
  messageLimit?: number;
}): Promise<{ rows: MessageRow[]; warnings: string[] }> {
  const rows: MessageRow[] = [];
  const failedConversationIds: string[] = [];

  for (const batch of chunkArray(input.conversationIds, 8)) {
    const results = await Promise.all(
      batch.map((conversationId) => loadMessagesForConversation({
        client: input.client,
        companyIds: input.companyIds,
        conversationId,
        messageLimit: input.messageLimit,
      })),
    );

    for (const result of results) {
      rows.push(...result.rows);

      if (result.error) {
        failedConversationIds.push(result.conversationId);
      }
    }
  }

  const seen = new Set<string>();
  const dedupedRows = rows.filter((row) => {
    if (seen.has(row.id)) {
      return false;
    }

    seen.add(row.id);
    return true;
  });

  dedupedRows.sort((a, b) => compareDateAsc(a.occurred_at ?? a.created_at, b.occurred_at ?? b.created_at));

  return {
    rows: dedupedRows,
    warnings: failedConversationIds.length
      ? ["Algumas mensagens antigas nao carregaram nesta tentativa. As demais conversas continuam disponiveis."]
      : [],
  };
}

async function loadMessagesForConversation(input: {
  client: SupabaseClient;
  companyIds: string[];
  conversationId: string;
  messageLimit?: number;
}): Promise<{ conversationId: string; rows: MessageRow[]; error: unknown | null }> {
  const messageLimit = input.messageLimit ?? 120;
  const queryMessages = (columns: string) => input.client
    .from("conversation_messages")
    .select(columns)
    .in("organization_id", input.companyIds)
    .eq("conversation_id", input.conversationId)
    .order("occurred_at", { ascending: false })
    .limit(messageLimit);
  const fullResult = await queryMessages(conversationMessageColumns);

  if (!fullResult.error) {
    return {
      conversationId: input.conversationId,
      rows: ((fullResult.data ?? []) as unknown as MessageRow[]).reverse(),
      error: null,
    };
  }

  logLeadCrmLoadError(`mensagens da conversa ${input.conversationId}`, fullResult.error);

  const slimResult = await queryMessages(conversationMessageSlimColumns);

  if (!slimResult.error) {
    return {
      conversationId: input.conversationId,
      rows: ((slimResult.data ?? []) as unknown as Array<Omit<MessageRow, "payload">>).reverse().map((row) => ({
        ...row,
        payload: null,
      })),
      error: null,
    };
  }

  logLeadCrmLoadError(`mensagens leves da conversa ${input.conversationId}`, slimResult.error);

  return {
    conversationId: input.conversationId,
    rows: [],
    error: slimResult.error,
  };
}

async function loadCommerceAgentMessageRows(input: {
  client: SupabaseClient;
  companyIds: string[];
  conversationIds: string[];
  leadIds: string[];
  fallbackConversationIdByLead: Map<string, string>;
  messageLimit?: number;
}): Promise<{ rows: MessageRow[]; warnings: string[] }> {
  const rawRows: CommerceAgentMessageRow[] = [];
  const warnings: string[] = [];

  for (const batch of chunkArray(input.conversationIds, 24)) {
    const result = await loadCommerceAgentMessagesByColumn({
      client: input.client,
      column: "conversation_id",
      companyIds: input.companyIds,
      values: batch,
      messageLimit: input.messageLimit,
    });

    rawRows.push(...result.rows);
    if (result.error) warnings.push("Algumas mensagens da loja nao carregaram nesta tentativa.");
  }

  for (const batch of chunkArray(input.leadIds, 24)) {
    const result = await loadCommerceAgentMessagesByColumn({
      client: input.client,
      column: "lead_id",
      companyIds: input.companyIds,
      values: batch,
      messageLimit: input.messageLimit,
    });

    rawRows.push(...result.rows);
    if (result.error) warnings.push("Algumas mensagens da loja por lead nao carregaram nesta tentativa.");
  }

  const seen = new Set<string>();
  const rows = rawRows
    .filter((row) => {
      if (seen.has(row.id)) {
        return false;
      }

      seen.add(row.id);
      return row.role === "lead" || row.role === "assistant";
    })
    .map((row) => mapCommerceAgentMessageToConversationMessage(row, input.fallbackConversationIdByLead))
    .filter((row): row is MessageRow => Boolean(row))
    .sort((a, b) => compareDateAsc(a.occurred_at ?? a.created_at, b.occurred_at ?? b.created_at));

  return {
    rows,
    warnings: Array.from(new Set(warnings)),
  };
}

async function loadCommerceAgentMessagesByColumn(input: {
  client: SupabaseClient;
  column: "conversation_id" | "lead_id";
  companyIds: string[];
  values: string[];
  messageLimit?: number;
}): Promise<{ rows: CommerceAgentMessageRow[]; error: unknown | null }> {
  if (!input.values.length) {
    return { rows: [], error: null };
  }

  const result = await input.client
    .from("commerce_agent_messages")
    .select(commerceAgentMessageColumns)
    .in("organization_id", input.companyIds)
    .in(input.column, input.values)
    .in("role", ["lead", "assistant"])
    .order("created_at", { ascending: false })
    .limit((input.messageLimit ?? 120) * input.values.length);

  if (result.error) {
    logLeadCrmLoadError(`mensagens da loja por ${input.column}`, result.error);
    return { rows: [], error: result.error };
  }

  return {
    rows: (result.data ?? []) as CommerceAgentMessageRow[],
    error: null,
  };
}

function mapCommerceAgentMessageToConversationMessage(
  row: CommerceAgentMessageRow,
  fallbackConversationIdByLead: Map<string, string>,
): MessageRow | null {
  const conversationId = row.conversation_id
    ?? (row.lead_id ? fallbackConversationIdByLead.get(row.lead_id) ?? null : null);

  if (!conversationId) {
    return null;
  }

  const metadata = readRecord(row.metadata) ?? {};
  const channel = normalizeCommerceMessageChannel(row.channel, row.surface);
  const authorType = row.role === "lead" ? "lead" : "ai";
  const authorLabel = row.role === "lead"
    ? "Lead"
    : readString(metadata.agent_name) ?? "Agente IA";
  const authorSource = row.role === "lead" ? "store_agent_dock" : "commerce_agent_dock";
  const originSource = row.role === "lead" ? "lead_storefront" : "connectyhub_ai_storefront";

  return {
    id: `commerce:${row.id}`,
    organization_id: row.organization_id,
    conversation_id: conversationId,
    lead_id: row.lead_id,
    whatsapp_instance_id: null,
    provider: "connectyhub_storefront",
    provider_message_id: null,
    provider_chat_id: readString(metadata.session_cookie_id) ?? readString(metadata.visitor_cookie_id),
    direction: row.role === "lead" ? "inbound" : "outbound",
    message_type: "text",
    text_content: row.content,
    payload: {
      ...metadata,
      author_type: authorType,
      author_label: authorLabel,
      author_source: authorSource,
      commerce_session_id: row.commerce_session_id,
      origin_channel: channel,
      origin_confidence: readString(metadata.origin_confidence) ?? "high",
      origin_device: readString(metadata.origin_device),
      origin_source: readString(metadata.origin_source) ?? originSource,
      surface: row.surface,
      message_author: {
        type: authorType,
        label: authorLabel,
        source: authorSource,
        agent_id: readString(metadata.agent_id),
        commerce_session_id: row.commerce_session_id,
      },
    },
    occurred_at: row.created_at,
    created_at: row.created_at,
  };
}

function normalizeCommerceMessageChannel(channel: string | null, surface: string | null) {
  const value = (surface || channel || "storefront").toLowerCase();

  if (value === "checkout") return "checkout";
  if (value === "cart") return "cart";
  if (value === "product") return "product";
  return "storefront";
}

function isLeadCrmWhatsappInstance(instance: WhatsappInstanceQueueRow) {
  const metadata = readRecord(instance.metadata) ?? {};
  const visibility = (instance.connectyhub_api_visibility ?? "").toLowerCase();
  const createdFrom = readString(metadata.created_from)?.toLowerCase();

  if (visibility === "api_customer") {
    return false;
  }

  if (instance.connectyhub_api_client_id || metadata.api_gateway === true) {
    return false;
  }

  return metadata.client_agent === true
    || Boolean(readString(metadata.agent_id))
    || createdFrom === "client_dashboard";
}

function isSelfEchoConversation(
  conversation: ConversationRow,
  whatsappInstanceById: Map<string, WhatsappInstanceQueueRow>,
) {
  if (!conversation.whatsapp_instance_id || /@g\.us$/i.test(conversation.provider_chat_id ?? "")) {
    return false;
  }

  const instance = whatsappInstanceById.get(conversation.whatsapp_instance_id);
  const instancePhone = normalizePhone(instance?.phone_number);
  const providerPhone = normalizePhone(conversation.provider_chat_id);

  return Boolean(instancePhone && providerPhone && instancePhone === providerPhone);
}

async function syncMissingLeadAvatarsForCrm(input: {
  client: SupabaseClient;
  leads: LeadRow[];
  conversations: ConversationRow[];
  connectedInstanceIds: Set<string>;
}) {
  const updatedMetadata = new Map<string, JsonRecord>();
  const conversationsByLead = groupBy(input.conversations, (conversation) => conversation.lead_id ?? "none");
  const candidates = input.leads
    .filter((lead) => {
      if (lead.channel !== "whatsapp" || !lead.phone_number || !shouldAttemptLeadAvatarSync(lead.metadata)) {
        return false;
      }

      return (conversationsByLead.get(lead.id) ?? []).some((conversation) => input.connectedInstanceIds.has(conversation.whatsapp_instance_id ?? ""));
    })
    .slice(0, 6);

  if (!candidates.length) {
    return updatedMetadata;
  }

  const instanceIds = Array.from(
    new Set(
      candidates.flatMap((lead) =>
        (conversationsByLead.get(lead.id) ?? [])
          .map((conversation) => conversation.whatsapp_instance_id)
          .filter((id): id is string => Boolean(id)),
      ),
    ),
  );

  if (!instanceIds.length) {
    return updatedMetadata;
  }

  const organizationIds = Array.from(new Set(input.leads.map((lead) => lead.organization_id).filter(Boolean)));
  const { data, error } = await input.client
    .from("whatsapp_instances")
    .select("id, instance_token_encrypted, metadata")
    .in("organization_id", organizationIds)
    .eq("status", "connected")
    .in("id", instanceIds);

  if (error) {
    return updatedMetadata;
  }

  const instanceById = new Map(
    ((data ?? []) as WhatsappInstanceAvatarRow[]).map((instance) => [instance.id, instance]),
  );

  await Promise.all(candidates.map(async lead => {
    const conversation = (conversationsByLead.get(lead.id) ?? [])
      .find((item) => item.whatsapp_instance_id && instanceById.has(item.whatsapp_instance_id));
    const instance = conversation?.whatsapp_instance_id ? instanceById.get(conversation.whatsapp_instance_id) ?? null : null;

    if (!instance?.instance_token_encrypted) {
      return;
    }

    const metadata = await syncLeadAvatarFromUazapi({
      client: input.client,
      leadId: lead.id,
      phoneNumber: lead.phone_number,
      providerChatId: conversation?.provider_chat_id ?? null,
      instance,
      existingMetadata: readRecord(lead.metadata),
    }).catch(() => null);

    if (metadata) {
      updatedMetadata.set(lead.id, metadata);
    }
  }));

  return updatedMetadata;
}

function mapLeadRecord(input: {
  lead: LeadRow;
  accountContactName?: string;
  company?: ClientCompany;
  agent: AgentRow | null;
  conversations: ConversationRow[];
  agentById: Map<string, AgentRow>;
  socialAgentByOrgChannel: Map<string, AgentRow | null>;
  lineAvatarByAgentId: Map<string, string | null>;
  whatsappInstanceById: Map<string, WhatsappInstanceQueueRow>;
  messagesByConversation: Map<string, MessageRow[]>;
  events: IntelligenceEventRow[];
}): ClientLeadRecord {
  const metadata = readRecord(input.lead.metadata) ?? {};
  const eventMetadata = mergeEventPayloads(input.events);
  const activeConversation = pickActiveConversation(input.conversations);
  const avatarUrl = readLeadProfileImageUrl(metadata)
    ?? readLeadProfileImageUrl(eventMetadata)
    ?? readLeadProfileImageUrl(input.conversations.map((conversation) => conversation.metadata));
  const formName = input.lead.channel === "meta_lead_ads" && input.lead.source === "meta_lead_ads"
    ? readString(input.lead.display_name) : null;
  const socialName = isSocialChat(activeConversation?.channel ?? input.lead.channel)
    ? readString(input.lead.display_name) ?? readString(metadata.external_username)
      ?? (activeConversation?.channel === "instagram_direct" ? "Contato do Instagram" : "Contato do Messenger")
    : null;
  const name = formName ?? socialName ?? resolveAttendanceLeadName({
    displayName: input.lead.display_name,
    metadata,
    accountContactName: input.accountContactName,
  }) ?? fallbackLeadName(input.lead.phone_number);
  const email = readString(metadata.email) ?? readString(metadata.customer_email) ?? readString(metadata.lead_email);
  const source = readString(input.lead.source) ?? readString(metadata.source) ?? input.lead.channel ?? "whatsapp";
  const qualificationMetadata = readRecord(metadata.qualification) ?? {};
  const leadQualification = readRecord(metadata.lead_qualification) ?? {};
  const qualification = {
    purpose: readString(qualificationMetadata.purpose) ?? readString(metadata.purpose) ?? readString(metadata.finality) ?? readString(metadata.finalidade) ?? readString(metadata.lead_purpose),
    budget: readString(qualificationMetadata.budget) ?? readString(metadata.budget) ?? readString(metadata.investment) ?? readString(metadata.investimento) ?? readString(metadata.lead_budget),
    timeframe: readString(qualificationMetadata.timeframe) ?? readString(metadata.timeframe) ?? readString(metadata.deadline) ?? readString(metadata.prazo) ?? readString(metadata.lead_timeframe),
    objections: readString(qualificationMetadata.objections) ?? readString(metadata.objections) ?? readString(metadata.objection) ?? readString(metadata.objecoes),
    mainPain: readString(qualificationMetadata.main_pain) ?? readString(metadata.main_pain),
    volumeOrContext: readString(qualificationMetadata.volume_or_context) ?? readString(metadata.volume_or_context),
    decisionAuthority: readString(qualificationMetadata.decision_authority) ?? readString(metadata.decision_authority),
    nextStepAcceptance: readString(qualificationMetadata.next_step_acceptance) ?? readString(metadata.next_step_acceptance),
    temperature: normalizeTemperature(readString(leadQualification.temperature) ?? readString(metadata.lead_temperature)),
    nextBestQuestion: readString(leadQualification.next_best_question),
    nextBestAction: readString(leadQualification.next_best_action),
    answeredQuestionIds: readStringList(leadQualification.answered_question_ids),
    missingQuestionIds: readStringList(leadQualification.missing_question_ids),
    scoring: readString(leadQualification.config_fingerprint) ? {
      rawScore: Number(leadQualification.raw_score) || 0, maxScore: Number(leadQualification.max_score) || 0,
      disqualified: leadQualification.disqualified === true,
      reasons: readStringList(leadQualification.disqualification_reasons),
      answers: (Array.isArray(leadQualification.answers) ? leadQualification.answers : []).flatMap(value => {
        const answer = readRecord(value);
        return answer && readString(answer.question) ? [{ question: readString(answer.question)!, answer: readString(answer.answer) ?? "",
          optionLabel: readString(answer.optionLabel) ?? "", points: Number(answer.points) || 0, disqualifies: answer.disqualifies === true }] : [];
      }),
    } : undefined,
    updatedAt: readString(leadQualification.updated_at) ?? readString(metadata.last_qualification_updated_at),
    fields: mapQualificationFields(qualificationMetadata),
  };
  const technicalTracking = withIpLocation(resolveLeadTechnicalTracking(metadata, input.events));
  const deliveryAddress = readString(metadata.delivery_address)
    ?? readString(metadata.destination_address)
    ?? readString(metadata.address);
  const billingAddressData = readRecord(metadata.billing_address);
  const billingAddress = billingAddressData ? [
    [readString(billingAddressData.street), readString(billingAddressData.number)].filter(Boolean).join(", "),
    readString(billingAddressData.complement), readString(billingAddressData.neighborhood),
    [readString(billingAddressData.city), readString(billingAddressData.state)].filter(Boolean).join("/"),
    readString(billingAddressData.postalCode) ? `CEP ${readString(billingAddressData.postalCode)}` : null,
  ].filter(Boolean).join(" · ") : null;
  const deliveryCep = readString(metadata.delivery_cep)
    ?? readString(metadata.destination_cep)
    ?? readString(metadata.cep);
  const customerDocument = readString(metadata.customer_document)
    ?? readString(metadata.cpf_cnpj)
    ?? readString(metadata.cpf)
    ?? readString(metadata.cnpj);
  const summary = readString(metadata.ai_summary)
    ?? (socialName ? readString(readRecord(metadata.lead_memory)?.summary) : null)
    ?? readString(metadata.summary)
    ?? readHumanMessageText(input.lead.last_event_summary)
    ?? readHumanMessageText(activeConversation?.last_message_preview)
    ?? "Ainda sem resumo automatico.";
  const conversationFiles = buildConversationFiles({
    agentById: input.agentById,
    socialAgentByOrgChannel: input.socialAgentByOrgChannel,
    lineAvatarByAgentId: input.lineAvatarByAgentId,
    conversations: input.conversations,
    messagesByConversation: input.messagesByConversation,
    whatsappInstanceById: input.whatsappInstanceById,
  });
  const activeConversationFile = activeConversation
    ? conversationFiles.find((conversation) => conversation.id === activeConversation.id) ?? null
    : conversationFiles[0] ?? null;
  const messages = activeConversationFile?.messages ?? [];
  const humanIntervention = activeConversationFile?.humanIntervention ?? emptyHumanIntervention();
  const activities = buildActivities(input.lead, input.conversations, input.events);
  const trackingEvents = activities.filter(isTrackingActivity);
  const intelligenceEvents = activities.filter((activity) => !isTrackingActivity(activity));
  const messageDates = conversationFiles.flatMap((conversation) => conversation.messages.map((message) => message.occurredAt));
  const fileDates = [
    input.lead.created_at,
    input.lead.updated_at,
    input.lead.last_message_at,
    ...input.conversations.flatMap((conversation) => [conversation.created_at, conversation.updated_at, conversation.last_message_at]),
    ...input.events.map((event) => event.occurred_at),
    ...messageDates,
  ];
  const companyName = input.company?.name ?? "Empresa sem nome";

  return {
    id: input.lead.id,
    companyId: input.lead.organization_id,
    companyName,
    companyPlan: input.company ? `${input.company.planCode} / ${input.company.status}` : "sem plano",
    // The agent of the conversation; the company's one only answers for leads that never talked to any.
    agentName: activeConversationFile ? activeConversationFile.agentName : readString(input.agent?.persona_name) ?? input.agent?.name ?? null,
    agentAvatarUrl: activeConversationFile?.agentAvatarUrl ?? input.agent?.avatar_url ?? null,
    avatarUrl,
    name,
    phone: input.lead.phone_number,
    whatsappBlocked: Boolean(readString(metadata.whatsapp_blocked_at)),
    phoneBusinesses: leadCompanies(readRecord(readRecord(metadata.intelligence_verifications)?.[COMPANY_PHONE_SERVICE])?.businesses, input.lead.phone_number),
    email,
    status: normalizeLeadStatus(input.lead.status),
    score: clampScore(input.lead.score),
    channel: input.lead.channel,
    source,
    summary,
    qualification,
    technical: {
      origin: source,
      adReferral: readLeadAdReferral(metadata.ad_referral),
      ...technicalTracking,
      deliveryAddress,
      billingAddress,
      billingDocumentPreview: readString(metadata.document_preview),
      deliveryCep,
      customerDocument,
    },
    conversation: {
      id: activeConversationFile?.id ?? null,
      whatsappInstanceId: activeConversationFile?.whatsappInstanceId ?? null,
      whatsappInstanceName: activeConversationFile?.whatsappInstanceName ?? null,
      whatsappInstancePhone: activeConversationFile?.whatsappInstancePhone ?? null,
      whatsappInstanceStatus: activeConversationFile?.whatsappInstanceStatus ?? null,
      agentId: activeConversationFile?.agentId ?? null,
      agentName: activeConversationFile?.agentName ?? null,
      agentAvatarUrl: activeConversationFile?.agentAvatarUrl ?? null,
      status: activeConversationFile?.status ?? null,
      preview: activeConversationFile?.preview ?? null,
      messageCount: messages.length,
      messages,
      humanIntervention,
    },
    leadFile: {
      conversationCount: conversationFiles.length,
      messageCount: conversationFiles.reduce((total, conversation) => total + conversation.messageCount, 0),
      trackingEventCount: trackingEvents.length,
      intelligenceEventCount: intelligenceEvents.length,
      firstSeenAt: pickDate(fileDates, "asc"),
      lastSeenAt: pickDate(fileDates, "desc"),
      conversations: conversationFiles,
      trackingEvents,
      intelligenceEvents,
    },
    activities,
    createdAt: input.lead.created_at,
    updatedAt: input.lead.updated_at,
    lastMessageAt: input.lead.last_message_at ?? activeConversationFile?.lastMessageAt ?? null,
  };
}

function buildAttendanceQueues(input: {
  agents: AgentRow[];
  companies: ClientCompany[];
  instances: WhatsappInstanceQueueRow[];
}): ClientLeadAttendanceQueue[] {
  const agentById = new Map(input.agents.map((agent) => [agent.id, agent]));
  const companyById = new Map(input.companies.map((company) => [company.id, company]));
  const agentIdsWithInstance = new Set<string>();
  const seenKeys = new Set<string>();
  const queues: ClientLeadAttendanceQueue[] = [];

  const pushQueue = (queue: ClientLeadAttendanceQueue) => {
    if (seenKeys.has(queue.key)) {
      return;
    }

    seenKeys.add(queue.key);
    queues.push(queue);
  };

  for (const instance of input.instances) {
    const metadata = readRecord(instance.metadata) ?? {};
    const agentId = readString(metadata.agent_id);
    const agent = agentId ? agentById.get(agentId) ?? null : null;
    const company = companyById.get(instance.organization_id);
    // The registry has the current name; the copy kept with the connection may be from before a rename.
    const label = readString(agent?.persona_name)
      ?? agent?.name
      ?? readString(metadata.agent_name)
      ?? instance.display_name
      ?? instance.phone_number
      ?? "WhatsApp";
    const detail = formatLocation([
      instance.display_name,
      instance.phone_number,
      company?.name ?? null,
    ]);

    if (agentId) {
      agentIdsWithInstance.add(agentId);
    }

    pushQueue({
      key: `instance:${instance.id}`,
      companyId: instance.organization_id,
      agentId,
      whatsappInstanceId: instance.id,
      label,
      detail,
      phone: instance.phone_number,
      status: instance.status,
      avatarUrl: readWhatsappInstanceAvatarUrl(instance) ?? agent?.avatar_url ?? null,
    });
  }

  for (const agent of input.agents) {
    if (!agent.organization_id || agentIdsWithInstance.has(agent.id)) {
      continue;
    }

    const company = companyById.get(agent.organization_id);

    pushQueue({
      key: `agent:${agent.id}`,
      companyId: agent.organization_id,
      agentId: agent.id,
      whatsappInstanceId: null,
      label: readString(agent.persona_name) ?? agent.name,
      detail: company ? `${company.name} / Sem WhatsApp conectado` : "Sem WhatsApp conectado",
      phone: null,
      status: null,
      avatarUrl: agent.avatar_url,
    });
  }

  return queues.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

function readWhatsappInstanceAvatarUrl(instance: WhatsappInstanceQueueRow | null | undefined) {
  return readWhatsappInstanceProfileImageUrl(instance?.metadata);
}

/** The same reading of a stored message for other screens of Atendimento (groups). */
export function mapConversationMessages(rows: unknown[]) {
  const messages = rows as MessageRow[];
  return messages.map(row => mapMessage(row, messages));
}

function mapMessage(row: MessageRow, conversationMessages: MessageRow[] = [], channel?: string): ClientLeadMessage {
  const payload = readRecord(row.payload) ?? {};
  const author = resolveMessageAuthor(row, payload);
  const origin = resolveMessageOrigin(row, payload, author);
  if (row.provider === "meta" && isSocialChat(channel)) {
    origin.channel = channel;
    origin.surface = channel;
    origin.source = "meta";
  }
  const media = resolveConversationMessageMedia(row, {
    proxyBasePath: "/api/dashboard/attendance/media",
  });
  const quotedMessage = buildQuotedMessagePreview(row, conversationMessages);
  const reaction = readMessageReaction(row, payload);
  const contact = readMessageContact(row, payload);
  const location = readMessageLocation(row, payload);
  const template = /template|interactive/i.test(row.message_type ?? "")
    ? templateMessageView(readRecord(readProviderMessage(payload).content), readRecord(payload.template_button_labels) as TemplateButtonLabels | null)
    : null;

  return {
    id: row.id,
    direction: row.direction,
    author: author.type,
    authorLabel: isSocialChat(channel) && author.type === "ai" ? readString(payload.agent_name) ?? author.label : author.label,
    authorSource: author.source,
    channel: origin.channel,
    surface: origin.surface,
    originSource: origin.source,
    originDevice: origin.device,
    originConfidence: origin.confidence,
    agentRunId: readString(payload.agent_run_id),
    agentId: readString(payload.agent_id),
    provider: row.provider,
    providerMessageId: row.provider_message_id,
    providerChatId: row.provider_chat_id,
    type: reaction ? "reaction" : contact ? "contact" : location ? "location" : media.kind === "unknown" ? "text" : media.kind,
    text: row.provider === "meta" ? [
      row.text_content || "[Mídia ou conteúdo da Meta]",
      readStringList(payload.button_labels).join("  ·  "),
      payload.manual_inbox_reply && payload.delivery_status !== "sent"
        ? (payload.delivery_status === "failed" ? "Envio recusado" : "Envio sem confirmação") : null,
    ].filter(Boolean).join(" · ") : reaction?.emoji ?? readDisplayText(row, payload, media.url ?? media.directUrl, media.kind),
    quotedMessage,
    mediaKind: media.kind,
    mediaMimeType: media.mimeType,
    mediaFileName: media.fileName,
    mediaTranscription: media.transcription,
    mediaUrl: media.url,
    reaction,
    contact,
    location,
    template,
    deleted: readRecord(payload.provider_change)?.deleted === true,
    edited: Boolean(readRecord(payload.provider_change)) && readRecord(payload.provider_change)?.deleted !== true,
    occurredAt: row.occurred_at ?? row.created_at,
  };
}

function readProviderMessage(payload: JsonRecord) {
  return readRecord(payload.message) ?? {};
}

function readMessageReaction(row: MessageRow, payload: JsonRecord): ClientLeadMessage["reaction"] {
  const message = readProviderMessage(payload);
  if (row.message_type !== "ReactionMessage" && message.messageType !== "ReactionMessage") return null;
  const content = readRecord(message.content);
  const target = readString(readRecord(content?.key)?.ID) ?? readString(message.reaction) ?? readString(payload.reaction_to);
  return {
    emoji: readString(row.text_content) ?? readString(message.text) ?? readString(content?.text) ?? "",
    targetProviderMessageId: target ? target.split(":").at(-1) ?? target : null,
  };
}

function readMessageContact(row: MessageRow, payload: JsonRecord): ClientLeadMessage["contact"] {
  const message = readProviderMessage(payload);
  if (row.message_type !== "ContactMessage" && row.message_type !== "ContactsArrayMessage") return null;
  const content = readRecord(message.content) ?? {};
  const vcard = readString(content.vcard) ?? "";
  const name = readString(content.displayName) ?? vcard.match(/^FN:(.+)$/m)?.[1]?.trim() ?? readString(row.text_content)?.split(/\r?\n/)[0] ?? "Contato";
  const phone = vcard.match(/TEL[^:]*:(.+)$/m)?.[1]?.trim() ?? null;
  return { name, phone };
}

function readMessageLocation(row: MessageRow, payload: JsonRecord): ClientLeadMessage["location"] {
  const message = readProviderMessage(payload);
  if (row.message_type !== "LocationMessage" && row.message_type !== "LiveLocationMessage") return null;
  const content = readRecord(message.content) ?? {};
  const latitude = Number(content.degreesLatitude ?? content.latitude);
  const longitude = Number(content.degreesLongitude ?? content.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { latitude, longitude, name: readString(content.name) ?? readString(content.address) ?? null };
}

/** What the chat shows as the message text: exactly what was typed, never an internal note or placeholder. */
function readDisplayText(row: MessageRow, payload: JsonRecord, mediaUrl: string | null, mediaKind: WhatsappMessageMediaKind) {
  if (row.message_type === "AlbumMessage") {
    const content = readRecord(readProviderMessage(payload).content) ?? {};
    const images = Number(content.expectedImageCount ?? 0);
    const videos = Number(content.expectedVideoCount ?? 0);
    const parts = [images ? `${images} ${images === 1 ? "foto" : "fotos"}` : null, videos ? `${videos} ${videos === 1 ? "vídeo" : "vídeos"}` : null].filter(Boolean);
    return parts.length ? `Álbum com ${parts.join(" e ")}` : "Álbum";
  }
  const text = readMessageText(row, payload, mediaKind === "audio" ? mediaUrl : null, mediaKind) ?? "";
  // Legacy rows where the automatic media analysis took the place of the caption.
  if (/^an[aá]lise autom[aá]tica de /i.test(text)) return "";
  return text;
}

function readMessageText(row: MessageRow, payload = readRecord(row.payload) ?? {}, mediaUrl: string | null = null, mediaKind: WhatsappMessageMediaKind = "unknown") {
  return readHumanMessageText(row.text_content)
    ?? readProviderMessageText(payload)
    ?? readProviderMessageText(payload.message ?? payload.msg ?? (Array.isArray(payload.messages) ? payload.messages[0] : null))
    ?? (mediaUrl ? `${formatMessageMediaKind(mediaKind, row.message_type)} recebido.` : null);
}

function formatMessageMediaKind(kind: WhatsappMessageMediaKind, fallbackType: string | null) {
  if (kind === "audio") return "Áudio";
  if (kind === "image") return "Imagem";
  if (kind === "video") return "Vídeo";
  if (kind === "document") return "Documento";
  return fallbackType && fallbackType !== "text" ? fallbackType : "Mídia";
}

function buildQuotedMessagePreview(row: MessageRow, conversationMessages: MessageRow[]): ClientLeadQuotedMessage | null {
  const payload = readRecord(row.payload);
  if (!payload) return null;

  const quotedProviderMessageId = findQuotedProviderMessageId(payload);
  const directText =
    findNestedQuotedMessageContext(payload, "quotedMsg") ??
    findNestedQuotedMessageContext(payload, "quotedMessage") ??
    findNestedQuotedMessageContext(payload, "contextInfo");
  const referencedMessage = quotedProviderMessageId
    ? findQuotedMessageByProviderId(conversationMessages, quotedProviderMessageId, row.id)
    : null;
  const referencedPayload = readRecord(referencedMessage?.payload) ?? {};
  const referencedAuthor = referencedMessage ? resolveMessageAuthor(referencedMessage, referencedPayload) : null;
  const referencedText = referencedMessage ? readMessageText(referencedMessage, referencedPayload) : null;
  const text = directText ?? referencedText;

  if (!text) {
    return null;
  }

  return {
    providerMessageId: referencedMessage?.provider_message_id ?? quotedProviderMessageId ?? null,
    direction: referencedMessage?.direction ?? null,
    authorLabel: referencedAuthor?.label ?? null,
    type: referencedMessage?.message_type ?? findQuotedMessageType(payload),
    text: text.trim().slice(0, 500),
  };
}

function findNestedQuotedMessageContext(payload: JsonRecord, rootKey: string): string | null {
  for (const [key, value] of Object.entries(payload)) {
    if (key.toLowerCase() === rootKey.toLowerCase() && readRecord(value)) {
      return describeQuotedMessageContext(value as JsonRecord);
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        const itemRecord = readRecord(item);
        if (!itemRecord) continue;

        const found = findNestedQuotedMessageContext(itemRecord, rootKey);
        if (found) return found;
      }
    }

    const record = readRecord(value);
    if (record) {
      const found = findNestedQuotedMessageContext(record, rootKey);
      if (found) return found;
    }
  }

  return null;
}

function describeQuotedMessageContext(value: JsonRecord): string | null {
  const text = readQuotedMessageText(value);

  if (text) {
    return text;
  }

  const mediaKind = detectQuotedPayloadMediaKind(value);

  if (mediaKind) {
    const caption = findString(value, ["caption", "fileName", "filename", "title", "name"]);
    return caption
      ? `${formatQuotedMediaKind(mediaKind)} citado: ${caption}`
      : `${formatQuotedMediaKind(mediaKind)} citado sem texto legivel.`;
  }

  return null;
}

function readQuotedMessageText(value: JsonRecord): string | null {
  const text = readProviderMessageText(value);

  if (text) return text;

  for (const inner of Object.values(value)) {
    const innerRecord = readRecord(inner);
    if (!innerRecord) continue;

    const innerText = readProviderMessageText(innerRecord);

    if (innerText) return innerText;
  }

  return null;
}

function detectQuotedPayloadMediaKind(value: JsonRecord): "audio" | "image" | "video" | "document" | null {
  const signature = normalizeSearch(collectQuotedPayloadSignature(value).join(" "));

  if (signature.includes("audio") || signature.includes("voice") || signature.includes("ptt") || signature.includes("ogg") || signature.includes("opus")) {
    return "audio";
  }

  if (signature.includes("image") || signature.includes("photo") || signature.includes("jpeg") || signature.includes("png") || signature.includes("webp") || signature.includes("imagem")) {
    return "image";
  }

  if (signature.includes("video") || signature.includes("mp4") || signature.includes("quicktime")) {
    return "video";
  }

  if (signature.includes("document") || signature.includes("file") || signature.includes("pdf") || signature.includes("application") || signature.includes("arquivo")) {
    return "document";
  }

  return null;
}

function collectQuotedPayloadSignature(value: unknown, depth = 0): string[] {
  if (!value || depth > 4) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectQuotedPayloadSignature(item, depth + 1));
  }

  const record = readRecord(value) ?? readSerializedMediaRecord(value);
  if (!record) {
    return [];
  }

  const parts: string[] = [];

  for (const [key, item] of Object.entries(record)) {
    parts.push(key);

    if (readSerializedMediaRecord(item)) {
      parts.push(...collectQuotedPayloadSignature(item, depth + 1));
    } else if (typeof item === "string") {
      const normalizedKey = normalizeSearch(key);
      if (/\b(type|kind|mimetype|mime type|media type|message type|caption|filename|file name|url)\b/.test(normalizedKey)) {
        parts.push(item);
      }
    } else if (typeof item === "boolean" && item) {
      parts.push(key);
    } else if (readRecord(item) || Array.isArray(item)) {
      parts.push(...collectQuotedPayloadSignature(item, depth + 1));
    }
  }

  return parts;
}

function findQuotedProviderMessageId(payload: JsonRecord) {
  return findString(payload, [
    "quoted",
    "quotedId",
    "quoted_id",
    "quotedMsgId",
    "quoted_msg_id",
    "quotedMessageId",
    "quoted_message_id",
    "quotedStanzaId",
    "quoted_stanza_id",
    "stanzaId",
    "stanza_id",
  ]);
}

function findQuotedMessageType(payload: JsonRecord) {
  return findString(payload, [
    "quotedMessageType",
    "quoted_message_type",
    "messageType",
    "message_type",
    "mediaType",
    "media_type",
  ]) ?? detectQuotedPayloadMediaKind(payload);
}

function findQuotedMessageByProviderId(messages: MessageRow[], quotedProviderMessageId: string, activeMessageId: string) {
  for (const candidate of [...messages].reverse()) {
    if (candidate.id === activeMessageId || !candidate.provider_message_id) {
      continue;
    }

    if (providerMessageIdsMatch(candidate.provider_message_id, quotedProviderMessageId)) {
      return candidate;
    }
  }

  return null;
}

function providerMessageIdsMatch(left: string, right: string) {
  const normalizedLeft = normalizeProviderMessageId(left);
  const normalizedRight = normalizeProviderMessageId(right);

  if (!normalizedLeft || !normalizedRight) {
    return false;
  }

  if (normalizedLeft === normalizedRight) {
    return true;
  }

  return normalizedLeft.length >= 8
    && normalizedRight.length >= 8
    && (normalizedLeft.endsWith(normalizedRight) || normalizedRight.endsWith(normalizedLeft));
}

function normalizeProviderMessageId(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findString(value: unknown, keys: string[], depth = 0): string | null {
  if (!value || depth > 5) return null;

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findString(item, keys, depth + 1);
      if (found) return found;
    }

    return null;
  }

  const record = readRecord(value);
  if (!record) return null;

  const keySet = new Set(keys.map((key) => key.toLowerCase()));

  for (const [key, item] of Object.entries(record)) {
    if (keySet.has(key.toLowerCase())) {
      const found = readString(item);
      if (found) return found;
    }
  }

  for (const item of Object.values(record)) {
    if (readRecord(item) || Array.isArray(item)) {
      const found = findString(item, keys, depth + 1);
      if (found) return found;
    }
  }

  return null;
}

function normalizeSearch(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function formatQuotedMediaKind(value: "audio" | "image" | "video" | "document") {
  if (value === "audio") return "Audio";
  if (value === "image") return "Imagem";
  if (value === "video") return "Video";
  return "Documento";
}

function resolveMessageAuthor(row: MessageRow, payload: JsonRecord): {
  type: ClientLeadMessageAuthor;
  label: string;
  source: string;
} {
  if (row.provider === "meta" && payload.manual_inbox_reply === true)
    return {type:"human",label:"Humano",source:"dashboard"};
  const nestedAuthor = readRecord(payload.message_author);
  const rawType = readString(payload.author_type) ?? readString(nestedAuthor?.type);
  const type = normalizeMessageAuthor(rawType);
  const label = readString(payload.author_label) ?? readString(nestedAuthor?.label);
  const source = readString(payload.author_source) ?? readString(nestedAuthor?.source);

  if (type) {
    return {
      type,
      label: label ?? defaultMessageAuthorLabel(type),
      source: source ?? "payload",
    };
  }

  if (readString(payload.agent_run_id) || readString(payload.agent_id) || source === "agent_runtime") {
    return { type: "ai", label: label ?? "Agente IA", source: source ?? "agent_runtime" };
  }

  if (row.direction === "inbound") {
    return { type: "lead", label: "Lead", source: "direction_inbound" };
  }

  if (row.direction === "outbound") {
    return { type: "human", label: "Humano", source: "direction_outbound" };
  }

  if (row.direction === "system") {
    return { type: "system", label: "Sistema", source: "direction_system" };
  }

  return { type: "unknown", label: "Desconhecido", source: "direction_unknown" };
}

function resolveMessageOrigin(
  row: MessageRow,
  payload: JsonRecord,
  author: { type: ClientLeadMessageAuthor; source: string },
): {
  channel: string;
  surface: string | null;
  source: string;
  device: string | null;
  confidence: "high" | "medium" | "low";
} {
  const nestedAuthor = readRecord(payload.message_author);
  const explicitSource =
    readString(payload.origin_source)
    ?? readString(payload.message_origin_source)
    ?? readString(readRecord(payload.message_origin)?.source)
    ?? readString(nestedAuthor?.origin_source);
  const channel =
    normalizeOriginChannel(readString(payload.origin_channel) ?? readString(payload.channel), row.provider)
    ?? inferOriginChannel(row, payload);
  const surface =
    readString(payload.surface)
    ?? readString(payload.commerce_surface)
    ?? readString(payload.page_surface)
    ?? null;
  const device =
    normalizeOriginDevice(readString(payload.origin_device) ?? readString(readRecord(payload.message_origin)?.device))
    ?? inferOriginDevice(payload);
  const source = explicitSource ?? inferOriginSource({ row, payload, author, device, channel });
  const confidence =
    normalizeOriginConfidence(readString(payload.origin_confidence) ?? readString(readRecord(payload.message_origin)?.confidence))
    ?? inferOriginConfidence(source, device);

  return {
    channel,
    surface,
    source,
    device,
    confidence,
  };
}

function inferOriginChannel(row: MessageRow, payload: JsonRecord) {
  if (row.provider === "connectyhub_storefront") {
    return normalizeOriginChannel(readString(payload.surface), row.provider) ?? "storefront";
  }

  return "whatsapp";
}

function inferOriginSource(input: {
  row: MessageRow;
  payload: JsonRecord;
  author: { type: ClientLeadMessageAuthor; source: string };
  device: string | null;
  channel: string;
}) {
  if (input.row.provider === "connectyhub_storefront" || input.channel !== "whatsapp") {
    if (input.author.type === "lead") return "lead_storefront";
    if (input.author.type === "ai") return "connectyhub_ai_storefront";
    if (input.author.type === "human") return "connectyhub_dashboard_storefront";
    return "storefront_system";
  }

  if (input.author.type === "lead" || input.row.direction === "inbound") {
    return "lead_whatsapp";
  }

  if (input.author.source === "agent_runtime" || readString(input.payload.agent_run_id)) {
    return "connectyhub_ai_whatsapp";
  }

  if (input.author.source === "connectyhub_dashboard") {
    return "connectyhub_dashboard_human";
  }

  if (input.author.source === "connectyhub_admin") {
    return "connectyhub_admin_human";
  }

  if (input.author.type === "human" && input.row.direction === "outbound") {
    if (input.device === "mobile") return "connected_whatsapp_mobile";
    if (input.device === "web") return "connected_whatsapp_web";
    if (input.device === "desktop") return "connected_whatsapp_desktop";
    return "connected_whatsapp_external";
  }

  return input.row.direction === "system" ? "whatsapp_system" : "unknown_external";
}

function inferOriginConfidence(source: string, device: string | null): "high" | "medium" | "low" {
  if (source.startsWith("connectyhub_") || source === "lead_storefront") {
    return "high";
  }

  if (source === "connected_whatsapp_external") {
    return device ? "medium" : "low";
  }

  if (source.startsWith("connected_whatsapp_")) {
    return "medium";
  }

  return "low";
}

function normalizeOriginChannel(value: string | null, provider?: string | null) {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "checkout") return "checkout";
  if (normalized === "cart" || normalized === "carrinho") return "cart";
  if (normalized === "product" || normalized === "produto") return "product";
  if (normalized === "store" || normalized === "storefront" || normalized === "loja") return "storefront";
  if (normalized === "whatsapp" || provider === "uazapi") return "whatsapp";

  return null;
}

function normalizeOriginDevice(value: string | null) {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) return null;
  if (["android", "ios", "iphone", "mobile", "celular", "phone"].some((item) => normalized.includes(item))) return "mobile";
  if (["web", "browser", "chrome", "firefox", "edge", "safari", "navegador"].some((item) => normalized.includes(item))) return "web";
  if (["desktop", "windows", "mac", "linux", "computer", "computador"].some((item) => normalized.includes(item))) return "desktop";

  return normalized.slice(0, 40);
}

function inferOriginDevice(payload: JsonRecord, depth = 0): string | null {
  if (depth > 3) {
    return null;
  }

  for (const [key, value] of Object.entries(payload)) {
    const normalizedKey = key.toLowerCase();
    const directValue = readString(value);

    if (
      directValue
      && ["device", "devicetype", "device_type", "platform", "client", "browser", "os", "source", "source_device", "sourcedevice"].includes(normalizedKey)
    ) {
      const device = normalizeOriginDevice(directValue);
      if (device) return device;
    }

    const record = readRecord(value);
    if (record) {
      const nested = inferOriginDevice(record, depth + 1);
      if (nested) return nested;
    }
  }

  return null;
}

function normalizeOriginConfidence(value: string | null): "high" | "medium" | "low" | null {
  if (value === "high" || value === "medium" || value === "low") {
    return value;
  }

  return null;
}

function normalizeMessageAuthor(value: string | null): ClientLeadMessageAuthor | null {
  if (value === "lead" || value === "ai" || value === "human" || value === "system" || value === "unknown") {
    return value;
  }

  return null;
}

function defaultMessageAuthorLabel(type: ClientLeadMessageAuthor) {
  if (type === "lead") return "Lead";
  if (type === "ai") return "Agente IA";
  if (type === "human") return "Humano";
  if (type === "system") return "Sistema";
  return "Desconhecido";
}

function buildConversationFiles(input: {
  conversations: ConversationRow[];
  messagesByConversation: Map<string, MessageRow[]>;
  agentById: Map<string, AgentRow>;
  socialAgentByOrgChannel?: Map<string, AgentRow | null>;
  lineAvatarByAgentId?: Map<string, string | null>;
  whatsappInstanceById: Map<string, WhatsappInstanceQueueRow>;
}): ClientLeadConversationFile[] {
  const resolveInstanceAgent = (conversation: ConversationRow) => {
    const instance = conversation.whatsapp_instance_id
      ? input.whatsappInstanceById.get(conversation.whatsapp_instance_id) ?? null
      : null;
    const instanceMetadata = readRecord(instance?.metadata);
    // Whoever has the account on answers it, even before the first reply; the last one to reply is only the fallback.
    const chosen = socialChat(conversation) ? input.socialAgentByOrgChannel?.get(`${conversation.organization_id}:${conversation.channel}`) ?? null : null;
    const latestAgent = socialChat(conversation) && !chosen
      ? [...(input.messagesByConversation.get(conversation.id) ?? [])].reverse()
        .find(row => row.direction === "outbound" && readString(readRecord(row.payload)?.agent_id))
      : null;
    const socialAgent = readRecord(latestAgent?.payload);
    const agentId = readString(instanceMetadata?.agent_id) ?? chosen?.id ?? readString(socialAgent?.agent_id);
    const agent = agentId ? input.agentById.get(agentId) ?? null : null;
    const agentName = readString(agent?.persona_name)
      ?? agent?.name
      ?? readString(instanceMetadata?.agent_name) ?? readString(socialAgent?.agent_name)
      ?? instance?.display_name
      ?? null;

    return {
      agent,
      agentId,
      agentName,
      instance,
    };
  };

  return input.conversations
    .map((conversation) => {
      const conversationMessages = input.messagesByConversation.get(conversation.id) ?? [];
      const messages = conversationMessages.map((message) => mapMessage(message, conversationMessages, conversation.channel));
      const latestMessage = messages.at(-1) ?? null;
      const humanIntervention = readConversationHumanIntervention(conversation.metadata);
      const { agent, agentId, agentName, instance } = resolveInstanceAgent(conversation);

      return {
        id: conversation.id,
        whatsappInstanceId: conversation.whatsapp_instance_id,
        whatsappInstanceName: instance?.display_name ?? null,
        whatsappInstancePhone: instance?.phone_number ?? null,
        whatsappInstanceStatus: instance?.status ?? null,
        agentId,
        agentName,
        agentAvatarUrl: readWhatsappInstanceAvatarUrl(instance) ?? input.lineAvatarByAgentId?.get(agentId ?? "") ?? agent?.avatar_url ?? null,
        channel: conversation.channel,
        provider: conversation.provider,
        providerChatId: conversation.provider_chat_id,
        status: conversation.status,
        preview: latestMessage?.text ?? readHumanMessageText(conversation.last_message_preview),
        messageCount: messages.length,
        messages,
        humanIntervention,
        createdAt: conversation.created_at,
        updatedAt: conversation.updated_at,
        lastMessageAt: latestMessage?.occurredAt ?? conversation.last_message_at ?? conversation.updated_at,
      };
    })
    .sort((a, b) => compareDateDesc(a.lastMessageAt ?? a.updatedAt, b.lastMessageAt ?? b.updatedAt));
}

function emptyHumanIntervention(): ClientLeadHumanIntervention {
  return {
    active: false,
    pausedUntil: null,
    reason: null,
    source: null,
    updatedAt: null,
  };
}

function readConversationHumanIntervention(metadata: JsonRecord | null): ClientLeadHumanIntervention {
  const human = readRecord(metadata?.human_intervention);
  const pausedUntil = readString(human?.paused_until);
  const pausedDate = pausedUntil ? new Date(pausedUntil) : null;
  const pauseIsFuture = pausedDate !== null && !Number.isNaN(pausedDate.getTime()) && pausedDate.getTime() > Date.now();
  const active = human?.active === true && (!pausedUntil || pauseIsFuture);

  return {
    active,
    pausedUntil,
    reason: readString(human?.reason),
    source: readString(human?.source),
    updatedAt: readString(human?.updated_at),
  };
}

function buildActivities(
  lead: LeadRow,
  conversations: ConversationRow[],
  events: IntelligenceEventRow[],
): ClientLeadActivity[] {
  const activities: ClientLeadActivity[] = [];

  if (lead.created_at) {
    activities.push({
      id: `${lead.id}-created`,
      title: "Lead criado",
      summary: `Origem: ${lead.source ?? lead.channel}.`,
      type: "lead.created",
      occurredAt: lead.created_at,
      tone: "cyan",
    });
  }

  for (const conversation of conversations) {
    activities.push({
      id: `${conversation.id}-conversation`,
      title: "Conversa aberta",
      summary: readHumanMessageText(conversation.last_message_preview) ?? "Primeira conversa vinculada ao lead.",
      type: "conversation.opened",
      occurredAt: conversation.created_at,
      tone: "green",
    });
  }

  for (const event of events) {
    activities.push({
      id: event.id,
      title: event.title,
      summary: event.summary ?? event.event_type,
      type: event.event_type,
      occurredAt: event.occurred_at,
      tone: getActivityTone(event),
    });
  }

  return activities.sort((a, b) => compareDateDesc(a.occurredAt, b.occurredAt));
}

function isTrackingActivity(activity: ClientLeadActivity) {
  const value = `${activity.type} ${activity.title} ${activity.summary}`.toLowerCase();

  return [
    "track",
    "tracked",
    "click",
    "cookie",
    "push",
    "gps",
    "location",
    "localizacao",
    "visitor",
    "session",
    "utm",
    "page",
    "lead_tracking",
  ].some((needle) => value.includes(needle));
}

function getActivityTone(event: IntelligenceEventRow): ClientLeadActivity["tone"] {
  if (event.event_type.includes("clicked")) return "amber";
  if (event.event_type.includes("responded") || event.event_type.includes("message")) return "green";
  if (event.event_type.includes("error")) return "rose";
  if (event.tags?.includes("lead_tracking")) return "cyan";
  return "zinc";
}

function matchLeadEvents(
  lead: LeadRow,
  conversations: ConversationRow[],
  events: IntelligenceEventRow[],
) {
  const metadata = readRecord(lead.metadata) ?? {};
  const normalizedLeadPhone = normalizePhone(lead.phone_number);
  const conversationIds = new Set(conversations.map((conversation) => conversation.id));
  const chatIds = new Set(conversations.map((conversation) => conversation.provider_chat_id).filter(Boolean));
  const leadTrackingIds = collectTrackingIds(metadata);

  return events.filter((event) => {
    if (event.organization_id !== lead.organization_id) {
      return false;
    }

    if (event.source_id && (event.source_id === lead.id || conversationIds.has(event.source_id))) {
      return true;
    }

    const payload = readRecord(event.payload) ?? {};
    const payloadLeadId = readString(payload.lead_id) ?? readString(payload.leadId);
    const payloadConversationId = readString(payload.conversation_id) ?? readString(payload.conversationId);
    const payloadLeadPhone = normalizePhone(readString(payload.lead_phone) ?? readString(payload.phone_number) ?? readString(payload.phone));
    const payloadChatId = readString(payload.provider_chat_id) ?? readString(payload.chat_id);
    const eventTrackingIds = collectTrackingIds({
      ...payload,
      visitor_id: event.source_id,
    });

    return (
      payloadLeadId === lead.id ||
      Boolean(payloadConversationId && conversationIds.has(payloadConversationId)) ||
      Boolean(normalizedLeadPhone && payloadLeadPhone === normalizedLeadPhone) ||
      Boolean(payloadChatId && chatIds.has(payloadChatId)) ||
      intersectsSet(leadTrackingIds, eventTrackingIds)
    );
  });
}

function collectTrackingIds(record: JsonRecord, depth = 0): Set<string> {
  const ids = new Set<string>();
  const allowedKeys = new Set([
    "anonymous_id",
    "anon_id",
    "connecty_visitor_id",
    "session_cookie_id",
    "session_id",
    "user_id",
    "visitor_cookie_id",
    "visitor_id",
  ]);

  if (depth > 3) {
    return ids;
  }

  for (const [key, value] of Object.entries(record)) {
    const normalizedKey = key.toLowerCase();
    const stringValue = readString(value);

    if (allowedKeys.has(normalizedKey) && stringValue) {
      ids.add(stringValue);
    }

    const nested = readRecord(value);

    if (nested) {
      for (const id of collectTrackingIds(nested, depth + 1)) {
        ids.add(id);
      }
    }
  }

  return ids;
}

function intersectsSet(a: Set<string>, b: Set<string>) {
  for (const item of a) {
    if (b.has(item)) {
      return true;
    }
  }

  return false;
}

function mergeEventPayloads(events: IntelligenceEventRow[]) {
  return [...events].reverse().reduce<JsonRecord>((acc, event) => {
    return {
      ...acc,
      ...(readRecord(event.payload) ?? {}),
    };
  }, {});
}

function buildStats(leads: ClientLeadRecord[]): ClientLeadCrmWorkspace["stats"] {
  return {
    total: leads.length,
    new: leads.filter((lead) => lead.status === "new").length,
    active: leads.filter((lead) => lead.status === "active").length,
    qualified: leads.filter((lead) => lead.status === "qualified").length,
    converted: leads.filter((lead) => lead.status === "won").length,
    archived: leads.filter((lead) => lead.status === "lost" || lead.status === "archived").length,
  };
}

function pickActiveConversation(conversations: ConversationRow[]) {
  return [...conversations].sort((a, b) => compareDateDesc(a.last_message_at ?? a.updated_at, b.last_message_at ?? b.updated_at))[0];
}

function buildFallbackConversationIdByLead(conversations: ConversationRow[]) {
  const map = new Map<string, string>();
  const sorted = [...conversations].sort((a, b) => compareDateDesc(a.last_message_at ?? a.updated_at, b.last_message_at ?? b.updated_at));

  for (const conversation of sorted) {
    if (conversation.lead_id && !map.has(conversation.lead_id)) {
      map.set(conversation.lead_id, conversation.id);
    }
  }

  return map;
}

function groupBy<T>(items: T[], keyFn: (item: T) => string) {
  const map = new Map<string, T[]>();

  for (const item of items) {
    const key = keyFn(item);
    map.set(key, [...(map.get(key) ?? []), item]);
  }

  return map;
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

function chunkArray<T>(items: T[], size: number) {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

function compareDateAsc(a: string | null | undefined, b: string | null | undefined) {
  return new Date(a ?? 0).getTime() - new Date(b ?? 0).getTime();
}

function compareDateDesc(a: string | null | undefined, b: string | null | undefined) {
  return new Date(b ?? 0).getTime() - new Date(a ?? 0).getTime();
}

function pickDate(values: Array<string | null | undefined>, direction: "asc" | "desc") {
  const dates = values.filter((value): value is string => Boolean(value));

  if (!dates.length) {
    return null;
  }

  return dates.sort((a, b) => {
    const diff = new Date(a).getTime() - new Date(b).getTime();
    return direction === "asc" ? diff : -diff;
  })[0];
}

function normalizeLeadStatus(value: string): ClientLeadStatus {
  if (["new", "active", "qualified", "won", "lost", "archived"].includes(value)) {
    return value as ClientLeadStatus;
  }

  return "new";
}

function normalizeTemperature(value: string | null): ClientLeadRecord["qualification"]["temperature"] {
  if (value === "cold" || value === "warm" || value === "hot" || value === "vip") {
    return value;
  }

  return null;
}

function readStringList(value: unknown) {
  return Array.isArray(value)
    ? value.map(readString).filter((item): item is string => Boolean(item))
    : [];
}

function mapQualificationFields(value: JsonRecord) {
  const hiddenKeys = new Set([
    "purpose",
    "budget",
    "investment",
    "timeframe",
    "urgency",
    "objections",
    "objection",
    "main_pain",
    "volume_or_context",
    "decision_authority",
    "next_step_acceptance",
  ]);

  return Object.entries(value)
    .map(([key, item]) => ({
      key,
      label: formatFieldLabel(key),
      value: readString(item),
    }))
    .filter((item): item is { key: string; label: string; value: string } => Boolean(item.value) && !hiddenKeys.has(item.key))
    .slice(0, 20);
}

function formatFieldLabel(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .slice(0, 80);
}

function clampScore(value: number | null) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(value ?? 0)));
}

function fallbackLeadName(phone: string | null) {
  if (phone) {
    return `WhatsApp ${phone.slice(-4)}`;
  }

  return "Lead sem nome";
}

function formatLocation(parts: Array<string | null>) {
  const value = parts.filter(Boolean).join(", ");
  return value || null;
}

function normalizePhone(value: string | null | undefined) {
  const phone = value?.replace(/\D/g, "") ?? "";
  return phone || null;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * WhatsApp hides the button labels of a template in the echo the WhatsApp number receives. When the same
 * template went out through the official API to this lead moments before, its record has them.
 */
async function attachTemplateButtonLabels(client: SupabaseClient, rows: MessageRow[]) {
  const candidates = rows.filter((row) => row.direction === "outbound" && row.message_type === "TemplateMessage" && row.provider_chat_id?.endsWith("@s.whatsapp.net") && row.occurred_at && row.organization_id);
  if (!candidates.length) return;
  try {
    const byOrg = groupBy(candidates, (row) => row.organization_id as string);
    for (const [organizationId, orgRows] of byOrg) {
      const phones = uniqueStrings(orgRows.map((row) => row.provider_chat_id!.split("@")[0].replace(/\D/g, "")));
      const times = orgRows.map((row) => Date.parse(row.occurred_at!)).filter(Number.isFinite);
      if (!phones.length || !times.length) continue;
      const { data } = await client.from("meta_whatsapp_messages").select("phone, occurred_at, content")
        .eq("organization_id", organizationId).eq("direction", "outbound").eq("message_type", "template").in("phone", phones)
        .gte("occurred_at", new Date(Math.min(...times) - 180_000).toISOString()).lte("occurred_at", new Date(Math.max(...times) + 60_000).toISOString()).limit(200);
      const official = (data ?? []) as Array<{ phone: string; occurred_at: string; content: unknown }>;
      for (const row of orgRows) {
        const phone = row.provider_chat_id!.split("@")[0].replace(/\D/g, "");
        const at = Date.parse(row.occurred_at!);
        const match = official.filter((item) => item.phone === phone && Math.abs(Date.parse(item.occurred_at) - at) <= 180_000)
          .sort((a, b) => Math.abs(Date.parse(a.occurred_at) - at) - Math.abs(Date.parse(b.occurred_at) - at))[0];
        const display = match ? templateDisplay(match.content) : null;
        if (display) row.payload = { ...(readRecord(row.payload) ?? {}), template_button_labels: { buttons: display.buttons.map((b) => b.text), cards: display.cards.map((card) => card.buttons.map((b) => b.text)) } };
      }
    }
  } catch {
    // Labels are a nicety: the message still shows without them.
  }
}

/** Visits recorded without edge geo headers still have the IP: the approximate place comes from the local IP database. */
function withIpLocation(technical: LeadTechnicalTracking): LeadTechnicalTracking {
  if (technical.location || !technical.ipAddress) return technical;
  const found = lookupIpLocation(technical.ipAddress);
  return found ? { ...technical, location: [found.city, found.region, found.country].filter(Boolean).join(" / ") } : technical;
}

function readLeadAdReferral(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const text = (key: string) => (typeof record[key] === "string" && (record[key] as string).trim() ? (record[key] as string).trim() : null);
  const referral = { headline: text("headline"), sourceUrl: text("sourceUrl"), sourceId: text("sourceId"), at: text("at") };
  return referral.headline || referral.sourceUrl || referral.sourceId ? referral : null;
}
