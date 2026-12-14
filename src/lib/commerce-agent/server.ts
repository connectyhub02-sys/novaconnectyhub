import { geminiLowThinkingConfig } from "@/lib/gemini/models";
import { buildStoreInsightLines, loadStoreInsights, type StoreInsights } from "@/lib/sales-catalog/store-intelligence";
import { isPublicCommerceAvailable, storeUnavailableMessage } from "@/lib/sales-catalog/public-commerce-access";
import { readAgendaActivation, agendaUnavailableCustomerReply } from "@/lib/automations/agenda-activation";
import { loadCommerceOffers } from "@/lib/sales-catalog/commerce-offers";
import { loadStorefrontAgentId } from "@/lib/storefront-pro/server";
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getOrganizationSalesCatalogSettings,
  mapSalesCatalogItem,
} from "@/lib/client-os/sales-catalog";
import { normalizeCurrencyAmount } from "@/lib/sales-catalog/mercado-pago";
import {
  formatSalesCatalogBillingCycleWithInterval,
  isSalesCatalogDisplayableProduct,
  salesCatalogAsaasPaymentMethodOptions,
  type ClientSalesCatalogItem,
  type ClientSalesCatalogSettings,
  type SalesCatalogBillingCycle,
  type SalesCatalogBillingInterval,
  type SalesCatalogCommerceAgentSurface,
  type SalesCatalogAsaasPaymentMethod,
} from "@/lib/sales-catalog/shared";
import { createServiceClient } from "@/lib/supabase/service";
import { verifyOrganizationTrackingToken } from "@/lib/tracking/organization-attribution";
import { resolveLeadTrackingContext } from "@/lib/tracking/lead-context";
import { meterGeminiGenerationUsage } from "@/lib/billing/gemini-metering";
import { assertBillableAccess, BillingAccessError } from "@/lib/billing/trial";
import { loadGeminiCredentials, normalizeGeminiModel, type GeminiCredentials } from "@/lib/gemini/credentials";
import {
  defaultWhatsappAgentPrompt,
  defaultWhatsappGlobalPrompt,
  normalizeWhatsappBehaviorSettings,
} from "@/lib/whatsapp/agent-behavior";
import {
  buildAgentPromptFromTemplate,
  normalizeAgentPromptBuilderConfig,
  promptBuilderMetadataKey,
} from "@/lib/whatsapp/agent-prompt-templates";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";
import { isPublicStoreAgent, resolveAgentStoreSettings, resolveStoreLeadName } from "./agent-settings";

type JsonRecord = Record<string, unknown>;

type CommerceAgentBody = {
  organization_id?: unknown;
  tracking_token?: unknown;
  lead_id?: unknown;
  lead_phone?: unknown;
  conversation_id?: unknown;
  agent_id?: unknown;
  agentId?: unknown;
  tracking_link_id?: unknown;
  order_id?: unknown;
  payment_session_id?: unknown;
  product_id?: unknown;
  catalog_item_id?: unknown;
  visitor_cookie_id?: unknown;
  session_cookie_id?: unknown;
  commerce_session_id?: unknown;
  surface?: unknown;
  page_path?: unknown;
  page_url?: unknown;
  page_title?: unknown;
  referrer?: unknown;
  message?: unknown;
  action_type?: unknown;
  actionType?: unknown;
  status?: unknown;
  request_payload?: unknown;
  requestPayload?: unknown;
  result_payload?: unknown;
  resultPayload?: unknown;
  reason?: unknown;
};

type OrganizationRow = {
  id: string;
  name: string;
  metadata: JsonRecord | null;
};

type LeadRow = {
  id: string;
  display_name: string | null;
  phone_number: string | null;
  metadata: JsonRecord | null;
};

type AgentRow = {
  agent_code?: string | null;
  id: string;
  name: string | null;
  persona_name: string | null;
  prompt: string | null;
  model_id: string | null;
  avatar_url: string | null;
  avatar_alt: string | null;
  metadata: JsonRecord | null;
};

type WhatsappRow = {
  phone_number: string | null;
  metadata: JsonRecord | null;
};

type CommerceSessionRow = {
  id: string;
  lead_id?: string | null;
  conversation_id?: string | null;
  current_path?: string | null;
  status?: string | null;
  lead_name?: string | null;
  lead_phone?: string | null;
  metadata?: JsonRecord | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
};

type CommerceSessionContextRow = {
  id: string | null;
  lead_id: string | null;
  conversation_id: string | null;
  tracking_link_id: string | null;
  order_id: string | null;
  payment_session_id: string | null;
  lead_name: string | null;
  lead_phone: string | null;
  metadata: JsonRecord | null;
  status?: string | null;
  first_seen_at?: string | null;
  last_seen_at?: string | null;
  restored_from_identity?: boolean;
  identity_type?: string | null;
  identity_value?: string | null;
  identity_first_seen_at?: string | null;
  identity_last_seen_at?: string | null;
};

type LeadWebIdentityContextRow = {
  id: string;
  lead_id: string | null;
  conversation_id: string | null;
  identity_type: string;
  identity_value: string;
  confidence: number | string | null;
  metadata: JsonRecord | null;
  first_seen_at: string | null;
  last_seen_at: string | null;
};

type CommerceAgentMessageRow = {
  id: string;
  lead_id?: string | null;
  conversation_id?: string | null;
  role: "lead" | "assistant" | "system" | "tool";
  content: string;
  metadata: JsonRecord | null;
  created_at: string;
};

type WhatsappConversationMessageRow = {
  id: string;
  direction: "inbound" | "outbound" | "system" | "unknown";
  message_type: string | null;
  text_content: string | null;
  payload: JsonRecord | null;
  occurred_at: string;
};

type CommerceTrackingEventRow = {
  event_type: string;
  title: string | null;
  summary: string | null;
  payload: JsonRecord | null;
  created_at: string | null;
};

type CommerceOrderItem = {
  title: string;
  quantity: number;
  totalLabel: string | null;
  catalogItemId: string | null;
  skuCode: string | null;
};

import { activityDefaultDestination, buildActivityProfileInstruction } from "@/lib/whatsapp/activity-profile";

type OfferProduct = {
  id: string;
  title: string;
  category: string | null;
  description: string | null;
  tag: string | null;
  priceLabel: string | null;
  billingCycle: SalesCatalogBillingCycle;
  billingInterval: SalesCatalogBillingInterval;
  salesDestination?: ClientSalesCatalogItem["salesDestination"];
  actionLabel?: string;
};

type CommerceAgentPromptContext = {
  agendaEnabled: boolean;
  currentProduct: OfferProduct | null;
  contextualOffer: OfferProduct | null;
  recentProductViews: OfferProduct[];
  orderItems: CommerceOrderItem[];
  commerceMessages: CommerceAgentMessageRow[];
  whatsappMessages: WhatsappConversationMessageRow[];
  recentEvents: CommerceTrackingEventRow[];
  catalogProducts: OfferProduct[];
  persistentMemory: string | null;
  returningVisitor: boolean;
  storeInsights?: StoreInsights | null;
};

const geminiSafetySettings = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" },
];

const commerceAgentResponseTimeoutMs = 45000;
const commerceAgentMaxOutputTokens = 1024;
const commerceAgentAssistantMaxLength = 1600;
const commerceAgentWelcomeBackAfterMs = 24 * 60 * 60 * 1000;

function stripNonBookingScheduleTerms(text: string) {
  return text
    .replace(/\bhor[aá]rios?\s+(?:de\s+)?(?:funcionamento|atendimento|entrega|retirada|abertura|fechamento|pico)\b/gi, "")
    .replace(/\b(?:ate|at[ée])\s+que\s+hor[aá]rio\b/gi, "")
    .replace(/\b(?:nosso|meu|o)\s+hor[aá]rio\s+(?:[ée]|fica|funciona|de\s+funcionamento|de\s+atendimento)(?=\s|$|[.,!?])/gi, "")
    .replace(/\bhor[aá]rio\s+(?:das|de)\s+\d{1,2}(?::\d{2}|h)/gi, "")
    .replace(/\b(?:chave|pe[çc]a|pneu|estepe|bateria)\s+reserva\b/gi, "");
}

function guardCommerceAgendaReply(text: string, userText: string, enabled: boolean) {
  const cleaned = stripNonBookingScheduleTerms(`${text} ${userText}`);
  if (!enabled && /\b(agend\w*|reserv\w*|remarc\w*|marcar|marcad[oa]|hor[aá]rios?)\b/i.test(cleaned)) return agendaUnavailableCustomerReply;
  if (/\b(agendei|reservei|marquei|remarquei|(?:hor[aá]rio|agendamento|reserva|visita|atendimento)\s+(?:(?:est[aá]|ficou|foi)\s+)?(?:reservad[oa]|agendad[oa]|marcad[oa]|confirmad[oa]))\b/i.test(text)) return enabled ? "Para consultar os horários e confirmar uma reserva, use a agenda na página do item." : agendaUnavailableCustomerReply;
  return text;
}

export type CommerceAgentResolvedContext =
  | {
      ok: false;
      status: number;
      error: string;
    }
  | {
      ok: true;
      client: SupabaseClient;
      organization: OrganizationRow;
      settings: ClientSalesCatalogSettings;
      lead: LeadRow | null;
      leadId: string | null;
      leadName: string | null;
      leadPhone: string | null;
      conversationId: string | null;
      surface: SalesCatalogCommerceAgentSurface | "unknown";
      commerceSessionId: string | null;
      visitorId: string | null;
      sessionId: string | null;
      trackingLinkId: string | null;
      orderId: string | null;
      paymentSessionId: string | null;
      productId: string | null;
      pagePath: string | null;
      pageUrl: string | null;
      agentId: string | null;
      agentName: string;
      agentPrompt: string | null;
      agentModelId: string | null;
      agentMetadata: JsonRecord | null;
      globalAgentPrompt: string | null;
      agentAvatarUrl: string | null;
      agentAvatarAlt: string | null;
      whatsappHref: string | null;
      returningVisitor: boolean;
      welcomeBackEligible: boolean;
      humanInterventionActive?: boolean;
    };

export type CommerceAgentSessionPayload = {
  enabled: boolean;
  commerceSessionId: string | null;
  mode: ClientSalesCatalogSettings["commerceAgent"]["mode"];
  surface: SalesCatalogCommerceAgentSurface | "unknown";
  checkoutQuietMode: boolean;
  dockLabel: string;
  agentId: string | null;
  agentName: string;
  agentAvatarUrl: string | null;
  agentAvatarAlt: string | null;
  leadName: string | null;
  currentProductId: string | null;
  currentProductTitle: string | null;
  recentProductViewCount: number;
  welcomeMessage: string | null;
  whisperMessage: string | null;
  contextualIntentMessage: string | null;
  contextualAssistantOpener: string | null;
  whatsappHref: string | null;
  quickActions: Array<{
    id: string;
    label: string;
    message: string;
  }>;
  messages: Array<{
    id: string;
    role: "lead" | "assistant" | "system";
    content: string;
  }>;
};

export class CommerceAgentBillingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommerceAgentBillingError";
  }
}

export function isCommerceAgentBillingError(error: unknown) {
  return error instanceof BillingAccessError || error instanceof CommerceAgentBillingError;
}

export async function resolveCommerceAgentContext(body: CommerceAgentBody): Promise<CommerceAgentResolvedContext> {
  const organizationId = readUuid(body.organization_id);
  const trackingToken = readString(body.tracking_token);
  const surface = normalizeSurface(readString(body.surface) ?? inferSurface(readString(body.page_path)));
  const requestedCommerceSessionId = readUuid(body.commerce_session_id);
  const requestedOrderId = readUuid(body.order_id);
  const requestedPaymentSessionId = readUuid(body.payment_session_id);
  const requestedTrackingLinkId = readUuid(body.tracking_link_id);
  const visitorId = readString(body.visitor_cookie_id);
  const sessionId = readString(body.session_cookie_id);
  const pagePath = readString(body.page_path);
  const pageUrl = readString(body.page_url);
  const client = createServiceClient();

  if (!organizationId) {
    return { ok: false, status: 403, error: "Contexto da loja nao autorizado." };
  }

  const storedSession = await findCommerceSessionContext(client, organizationId, {
    commerceSessionId: requestedCommerceSessionId,
    visitorId,
    sessionId,
    trackingLinkId: requestedTrackingLinkId,
  }).catch(() => null);
  const explicitLeadId = readUuid(body.lead_id);
  const hydratedSession = explicitLeadId && storedSession?.lead_id && explicitLeadId !== storedSession.lead_id
    ? null
    : storedSession;
  const hasValidTrackingToken = verifyOrganizationTrackingToken(organizationId, trackingToken);
  const hasValidCheckoutContext = hasValidTrackingToken
    ? false
    : await validateCheckoutCommerceAgentContext(client, {
        organizationId,
        surface,
        orderId: requestedOrderId,
        paymentSessionId: requestedPaymentSessionId,
      }).catch(() => false);
  const hasValidTrackedLinkContext = hasValidTrackingToken || hasValidCheckoutContext
    ? false
    : await validateTrackedLinkCommerceAgentContext(client, {
        organizationId,
        trackingLinkId: requestedTrackingLinkId,
      }).catch(() => false);
  const hasValidHydratedSessionContext = Boolean(
    hydratedSession
      && (hydratedSession.lead_id || hydratedSession.conversation_id || hydratedSession.tracking_link_id || hydratedSession.order_id || hydratedSession.payment_session_id),
  );

  if (!hasValidTrackingToken && !hasValidCheckoutContext && !hasValidTrackedLinkContext && !hasValidHydratedSessionContext) {
    return { ok: false, status: 403, error: "Contexto da loja nao autorizado." };
  }

  const { data: organization, error: organizationError } = await client
    .from("organizations")
    .select("id, name, metadata")
    .eq("id", organizationId)
    .maybeSingle<OrganizationRow>();

  if (organizationError || !organization) {
    return { ok: false, status: 404, error: "Loja nao encontrada." };
  }

  if (!(await isPublicCommerceAvailable(organization.id, client))) return { ok: false, status: 503, error: storeUnavailableMessage };
  const settings = await getOrganizationSalesCatalogSettings(client, organization.id);
  if (!settings) {
    return { ok: false, status: 200, error: "Agente da loja inativo." };
  }

  const hydratedSessionMetadata = readRecord(hydratedSession?.metadata);
  const explicitAgentId = readUuid(body.agent_id) ?? readUuid(body.agentId);
  const inheritsSessionConversation = (!explicitAgentId || explicitAgentId === readUuid(hydratedSessionMetadata?.agent_id))
    && (!explicitLeadId || explicitLeadId === hydratedSession?.lead_id);
  const hasExplicitLeadContext = Boolean(
    readString(body.lead_id)
      || readString(body.conversation_id)
      || readString(body.lead_phone)
      || requestedTrackingLinkId
      || requestedOrderId
      || requestedPaymentSessionId,
  );
  const trackingLinkId = requestedTrackingLinkId ?? readUuid(hydratedSession?.tracking_link_id);
  const orderId = requestedOrderId ?? readUuid(hydratedSession?.order_id);
  const paymentSessionId = requestedPaymentSessionId ?? readUuid(hydratedSession?.payment_session_id);
  const leadContext = await resolveLeadTrackingContext(client, {
    organizationId: organization.id,
    leadId: readString(body.lead_id) ?? readString(hydratedSession?.lead_id),
    conversationId: readString(body.conversation_id) ?? (inheritsSessionConversation ? readString(hydratedSession?.conversation_id) : null),
    leadPhone: readString(body.lead_phone) ?? readString(hydratedSession?.lead_phone),
  });
  const lead = leadContext.leadId
    ? await loadLead(client, organization.id, leadContext.leadId)
    : null;
  const sameSessionLead = !hydratedSession?.lead_id || hydratedSession.lead_id === leadContext.leadId;

  const preferredAgentId = explicitAgentId
    ?? (sameSessionLead ? readUuid(hydratedSessionMetadata?.agent_id) : null);
  const storeConversation = await loadStoreConversation(client, {
    organizationId: organization.id,
    leadId: leadContext.leadId,
    conversationId: leadContext.conversationId,
    preferredAgentId,
  });
  const requestedAgentId = storeConversation?.agentId ?? preferredAgentId;
  const productId = inferProductIdFromPagePath(pagePath) ?? readUuid(body.product_id) ?? readUuid(body.catalog_item_id);
  let agent = requestedAgentId ? await loadCommerceAgent(client, organization.id, requestedAgentId) : null;
  if (!agent && productId) {
    const productAgentId = await loadProductStoreAgentId(client, organization.id, productId);
    if (productAgentId) agent = await loadCommerceAgent(client, organization.id, productAgentId);
  }

  if (!agent) {
    // Agente escolhido no editor da loja ("WhatsApp e botões").
    const storefrontAgentId = await loadStorefrontAgentId(client, organization.id);
    if (storefrontAgentId) agent = await loadCommerceAgent(client, organization.id, storefrontAgentId);
  }

  if (!agent && settings.automationSettings.defaultAgentId) {
    agent = await loadCommerceAgent(client, organization.id, settings.automationSettings.defaultAgentId);
  }

  if (!agent) agent = await loadCommerceAgent(client, organization.id, null);
  if (!agent) return { ok: false, status: 200, error: "Agente da loja inativo." };
  settings.commerceAgent = resolveAgentStoreSettings(agent, settings.commerceAgent);
  if (!settings.commerceAgent.enabled || !settings.commerceAgent.surfaces.includes(surface as SalesCatalogCommerceAgentSurface)) return { ok: false, status: 200, error: "Agente da loja inativo." };

  const globalAgent = await loadGlobalCommerceAgent(client, organization.id).catch(() => null);
  const agentName = readString(agent?.persona_name) ?? readString(agent?.name) ?? "Agente ConnectyHub";
  const leadName = resolveStoreLeadName(lead, agentName);
  const agentWhatsappInstance = await loadAgentWhatsappInstance(client, organization.id, agent?.id ?? null);
  const fallbackWhatsappInstance = agentWhatsappInstance
    ? null
    : await loadFallbackWhatsappInstance(client, organization.id);
  const whatsappInstance = agentWhatsappInstance ?? fallbackWhatsappInstance;
  const whatsappHref = buildWhatsappHref({
    organizationName: organization.name,
    instance: whatsappInstance,
    agentName,
    leadName,
  });
  const agentAvatarUrl = readWhatsappInstanceProfileImageUrl(whatsappInstance?.metadata)
    ?? readString(agent?.avatar_url);
  const returningVisitor = Boolean(
    hydratedSession?.restored_from_identity
      || (!hasExplicitLeadContext && (hydratedSession?.lead_id || hydratedSession?.conversation_id)),
  );
  const context = {
    ok: true,
    client,
    organization,
    settings,
    lead,
    leadId: leadContext.leadId,
    leadName,
    leadPhone: leadContext.leadPhone,
    conversationId: storeConversation?.id ?? leadContext.conversationId,
    surface,
    commerceSessionId: sameSessionLead ? hydratedSession?.id ?? (storedSession ? null : requestedCommerceSessionId) : null,
    visitorId,
    sessionId,
    trackingLinkId: sameSessionLead ? trackingLinkId : requestedTrackingLinkId,
    orderId: sameSessionLead ? orderId : requestedOrderId,
    paymentSessionId: sameSessionLead ? paymentSessionId : requestedPaymentSessionId,
    productId,
    pagePath,
    pageUrl,
    agentId: agent?.id ?? null,
    agentName,
    agentPrompt: readString(agent?.prompt),
    agentModelId: readString(agent?.model_id),
    agentMetadata: readRecord(agent?.metadata),
    globalAgentPrompt: readString(globalAgent?.prompt),
    agentAvatarUrl,
    agentAvatarAlt: readString(agent?.avatar_alt) ?? agentName,
    whatsappHref,
    returningVisitor,
    welcomeBackEligible: returningVisitor && isCommerceAgentWelcomeBackEligible(hydratedSession),
    humanInterventionActive: storeConversation?.humanInterventionActive === true,
  } satisfies Extract<CommerceAgentResolvedContext, { ok: true }>;

  const commerceSessionId = await ensureCommerceSession(context).catch(() => null);
  if (!commerceSessionId) return { ok: false, status: 503, error: "Não foi possível preparar o histórico do atendimento. Tente novamente." };

  return {
    ...context,
    commerceSessionId,
  };
}

export async function buildCommerceAgentSessionPayload(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
): Promise<CommerceAgentSessionPayload> {
  const promptContext = await loadCommerceAgentPromptContext(context, { includeMessages: false }).catch(() => emptyPromptContext());
  await recordCommerceAgentPageContext(context, promptContext).catch(() => undefined);
  const messages = await loadRecentMessages(context).catch(() => []);
  const visibleMessages = messages.filter((message) => message.role === "lead" || message.role === "assistant");
  const welcomeMessage = buildWelcomeMessage(context, promptContext);

  return {
    enabled: true,
    commerceSessionId: context.commerceSessionId,
    mode: context.settings.commerceAgent.mode,
    surface: context.surface,
    checkoutQuietMode: context.settings.commerceAgent.checkoutQuietMode,
    dockLabel: context.settings.commerceAgent.agentDockLabel ?? "Estou por aqui",
    agentId: context.agentId,
    agentName: context.agentName,
    agentAvatarUrl: context.agentAvatarUrl,
    agentAvatarAlt: context.agentAvatarAlt,
    leadName: context.leadName,
    currentProductId: promptContext.currentProduct?.id ?? context.productId,
    currentProductTitle: promptContext.currentProduct?.title ?? null,
    recentProductViewCount: promptContext.recentProductViews.length,
    welcomeMessage,
    whisperMessage: buildWhisperMessage(context, promptContext),
    contextualIntentMessage: buildContextualIntentMessage(context, promptContext),
    contextualAssistantOpener: buildContextualAssistantOpener(context, promptContext),
    whatsappHref: context.whatsappHref,
    quickActions: buildQuickActions(context, promptContext),
    messages: visibleMessages.map((message) => ({
      id: message.id,
      role: message.role === "lead" || message.role === "assistant" ? message.role : "system",
      content: message.content,
    })),
  };
}

export async function persistCommerceAgentMessage(input: {
  context: Extract<CommerceAgentResolvedContext, { ok: true }>;
  role: "lead" | "assistant" | "system";
  content: string;
}) {
  if (!input.context.commerceSessionId) {
    throw new Error("Não foi possível registrar a mensagem no histórico do atendimento.");
  }

  const origin = buildCommerceAgentMessageOrigin(input.role, input.context);

  const { data, error } = await input.context.client
    .from("commerce_agent_messages")
    .insert({
      organization_id: input.context.organization.id,
      commerce_session_id: input.context.commerceSessionId,
      lead_id: input.context.leadId,
      conversation_id: input.context.conversationId,
      role: input.role,
      channel: normalizeCommerceAgentMessageChannel(input.context.surface),
      surface: input.context.surface,
      content: input.content.slice(0, 4000),
      metadata: {
        agent_id: input.context.agentId,
        agent_name: input.context.agentName,
        author_label: origin.label,
        author_source: origin.authorSource,
        author_type: origin.authorType,
        origin_channel: origin.channel,
        origin_confidence: origin.confidence,
        origin_device: null,
        origin_source: origin.source,
        visitor_cookie_id: input.context.visitorId,
        session_cookie_id: input.context.sessionId,
        page_path: input.context.pagePath,
        page_url: input.context.pageUrl,
        returning_visitor: input.context.returningVisitor,
        welcome_back_eligible: input.context.welcomeBackEligible,
        message_author: {
          type: origin.authorType,
          label: origin.label,
          source: origin.authorSource,
          agent_id: input.context.agentId,
          commerce_session_id: input.context.commerceSessionId,
        },
      },
    })
    .select("id, role, content, created_at")
    .single<CommerceAgentMessageRow>();

  if (error || !data?.id) throw new Error("Não foi possível registrar a mensagem no histórico do atendimento.");
  return data;
}

function buildCommerceAgentMessageOrigin(
  role: "lead" | "assistant" | "system",
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
) {
  const channel = normalizeCommerceAgentMessageChannel(context.surface);

  if (role === "lead") {
    return {
      authorType: "lead",
      label: "Lead",
      authorSource: "store_agent_dock",
      channel,
      confidence: "high",
      source: "lead_storefront",
    };
  }

  if (role === "assistant") {
    return {
      authorType: "ai",
      label: context.agentName,
      authorSource: "commerce_agent_dock",
      channel,
      confidence: "high",
      source: "connectyhub_ai_storefront",
    };
  }

  return {
    authorType: "system",
    label: "Sistema",
    authorSource: "commerce_agent_system",
    channel,
    confidence: "high",
    source: "storefront_system",
  };
}

function normalizeCommerceAgentMessageChannel(surface: SalesCatalogCommerceAgentSurface | "unknown") {
  if (surface === "checkout") return "checkout";
  if (surface === "cart") return "cart";
  if (surface === "product") return "product";
  return "storefront";
}

export async function recordCommerceAgentAction(input: {
  context: Extract<CommerceAgentResolvedContext, { ok: true }>;
  actionType: string;
  status: string;
  requestPayload?: JsonRecord;
  resultPayload?: JsonRecord;
  reason?: string | null;
}) {
  if (!input.context.commerceSessionId) {
    return;
  }

  await input.context.client.from("commerce_agent_actions").insert({
    organization_id: input.context.organization.id,
    commerce_session_id: input.context.commerceSessionId,
    lead_id: input.context.leadId,
    conversation_id: input.context.conversationId,
    created_by_agent_id: input.context.agentId,
    action_type: input.actionType,
    status: input.status,
    surface: input.context.surface,
    catalog_item_id: input.context.productId,
    order_id: input.context.orderId,
    payment_session_id: input.context.paymentSessionId,
    request_payload: input.requestPayload ?? {},
    result_payload: input.resultPayload ?? {},
    reason: input.reason ?? null,
    applied_at: input.status === "applied" ? new Date().toISOString() : null,
      metadata: {
        agent_id: input.context.agentId,
        agent_name: input.context.agentName,
        visitor_cookie_id: input.context.visitorId,
        session_cookie_id: input.context.sessionId,
        page_path: input.context.pagePath,
        page_url: input.context.pageUrl,
        returning_visitor: input.context.returningVisitor,
        welcome_back_eligible: input.context.welcomeBackEligible,
      },
  });

  // Persist contextual openers into commerce_agent_messages so returning to WhatsApp sees what the storefront agent said.
  if (input.actionType === "contextual_opener") {
    const openerText = readString(input.requestPayload?.opener);
    if (openerText) {
      const recent = await loadRecentMessages(input.context).catch(() => []);
      const alreadySaved = recent.slice(-3).some((msg) => msg.role === "assistant" && msg.content.trim() === openerText);
      if (!alreadySaved) {
        await persistCommerceAgentMessage({
          context: input.context,
          role: "assistant",
          content: openerText,
        }).catch(() => undefined);
      }
    }
  }
}

export async function buildCommerceAgentReply(input: {
  context: Extract<CommerceAgentResolvedContext, { ok: true }>;
  message: string;
}) {
  if (input.context.humanInterventionActive) {
    return "Um atendente da nossa equipe já assumiu sua conversa no WhatsApp e segue falando com você por lá.";
  }

  try {
    const generated = await generateCommerceAgentReply(input);

    if (generated) {
      return generated;
    }
  } catch (error) {
    if (isCommerceAgentBillingError(error)) {
      throw error;
    }
  }

  return buildFallbackCommerceAgentReply(input);
}

async function generateCommerceAgentReply(input: {
  context: Extract<CommerceAgentResolvedContext, { ok: true }>;
  message: string;
}) {
  const promptContext = await loadCommerceAgentPromptContext(input.context);
  await assertBillableAccess({
    client: input.context.client,
    organizationId: input.context.organization.id,
  });
  const credentials = await loadGeminiCredentials(input.context.client);
  const modelId = normalizeGeminiModel(input.context.agentModelId || credentials.model);
  const systemInstruction = buildCommerceAgentSystemInstruction(input.context, promptContext);
  const turnPrompt = buildCommerceAgentTurnPrompt(input.context, input.message, promptContext);
  const data = await callGeminiCommerceAgent({
    credentials,
    modelId,
    systemInstruction,
    turnPrompt,
  });
  const rawExtracted = extractGeminiText(data);
  const finishReason = extractGeminiFinishReason(data);
  const cleanedRaw = finishReason === "MAX_TOKENS" ? trimCutOffSentence(rawExtracted) : rawExtracted;
  const text = normalizeCommerceAssistantText(cleanedRaw);

  if (!text) {
    const blockReason = extractGeminiBlockReason(data);
    throw new Error(blockReason ? `Gemini bloqueou a resposta: ${blockReason}.` : "Gemini nao retornou resposta.");
  }

  try {
    await meterGeminiGenerationUsage({
      client: input.context.client,
      organizationId: input.context.organization.id,
      featureCode: "chat_completion",
      modelId,
      agentId: input.context.agentId,
      conversationId: input.context.conversationId,
      leadId: input.context.leadId,
      promptText: [systemInstruction, turnPrompt],
      outputText: text,
      responseData: data,
      requestId: buildCommerceAgentRequestId(input.context, input.message),
      debitDescription: "Atendimento do agente na loja",
      metadata: {
        source: "commerce_agent",
        channel: "storefront",
        billing_owner: "store_organization",
        bill_to_organization_id: input.context.organization.id,
        surface: input.context.surface,
        commerce_session_id: input.context.commerceSessionId,
        tracking_link_id: input.context.trackingLinkId,
      },
    });
  } catch (error) {
    throw new CommerceAgentBillingError(
      error instanceof Error
        ? error.message
        : "Nao foi possivel contabilizar os creditos do atendimento na loja.",
    );
  }

  const enabled = (await readAgendaActivation(input.context.client, input.context.organization.id).catch(() => ({ enabled: false }))).enabled;
  return guardCommerceAgendaReply(text, input.message, enabled);
}

async function callGeminiCommerceAgent(input: {
  credentials: GeminiCredentials;
  modelId: string;
  systemInstruction: string;
  turnPrompt: string;
}) {
  const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(input.modelId)}:generateContent`);
  url.searchParams.set("key", input.credentials.apiKey);

  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: input.systemInstruction }],
      },
      contents: [{
        role: "user",
        parts: [{ text: input.turnPrompt }],
      }],
      generationConfig: {
        ...geminiLowThinkingConfig(input.modelId),
        temperature: 0.62,
        topP: 0.9,
        maxOutputTokens: commerceAgentMaxOutputTokens,
      },
      safetySettings: geminiSafetySettings,
    }),
    cache: "no-store",
  }, commerceAgentResponseTimeoutMs, "Gemini commerce agent");
  const data = await withTimeout(readProviderResponse(response), commerceAgentResponseTimeoutMs, "leitura Gemini commerce agent");

  if (!response.ok) {
    throw new Error(readProviderError(data) ?? `Gemini respondeu status ${response.status}.`);
  }

  return data;
}

async function buildFallbackCommerceAgentReply(input: {
  context: Extract<CommerceAgentResolvedContext, { ok: true }>;
  message: string;
}) {
  const text = input.message.toLowerCase();
  const promptContext = await loadCommerceAgentPromptContext(input.context, { includeMessages: false }).catch(() => emptyPromptContext());
  const offer = promptContext.contextualOffer ?? await resolveContextualOffer(input.context).catch(() => null);

  if (isAppointmentJourney(input.context, promptContext)) {
    if (!promptContext.agendaEnabled) return agendaUnavailableCustomerReply;
    return promptContext.currentProduct
      ? `Posso ajudar com os detalhes de ${promptContext.currentProduct.title}. Para consultar horários, abra a opção Agendar na página. Se não houver horários disponíveis, podemos continuar pelo WhatsApp.`
      : "Posso ajudar a escolher o atendimento e orientar o agendamento. Qual opção você quer conhecer melhor?";
  }

  if (text.includes("whatsapp")) {
    return input.context.whatsappHref
      ? "Claro. Se quiser, voce pode voltar para o WhatsApp pelo atalho daqui, e eu continuo com o contexto desta compra."
      : "Posso continuar por aqui. Seu atendimento permanece conectado ao pedido.";
  }

  if (text.includes("carrinho") || text.includes("pedido") || text.includes("revisar")) {
    return offer
      ? `Seu pedido esta no caminho certo. Tambem posso sugerir ${offer.title}, que combina com essa compra. Quer que eu te mostre?`
      : "Posso revisar seu pedido com voce antes de finalizar. Se quiser, me diga o que esta em duvida.";
  }

  if (text.includes("sugest") || text.includes("combina") || text.includes("oferta") || text.includes("adicionar")) {
    return offer
      ? `A melhor sugestao agora e ${offer.title}${offer.priceLabel ? ` (${offer.priceLabel})` : ""}. Ela faz sentido como complemento para esta compra.`
      : buildNoOfferMessage(input.context);
  }

  if (input.context.surface === "product" && promptContext.currentProduct) {
    return offer && offer.id !== promptContext.currentProduct.id
      ? `${promptContext.currentProduct.title} esta na tela agora. Se quiser montar uma compra mais completa, eu comparo com ${offer.title} e te digo qual encaixa melhor.`
      : `${promptContext.currentProduct.title} e o produto que voce esta vendo agora. Me diz o que voce quer comparar nele que eu te ajudo a decidir.`;
  }

  if (input.context.surface === "checkout") {
    const orderLine = formatOrderItemsForSentence(promptContext.orderItems);

    return offer
      ? `${orderLine ? `Seu pedido esta com ${orderLine}. ` : ""}Antes de pagar, ${offer.title} pode ser uma boa adicao se fizer sentido pra voce.`
      : "Estou aqui para ajudar na finalizacao. Se algo travar no pagamento ou no pedido, me chama por aqui.";
  }

  return offer
    ? `Posso te ajudar com essa escolha. Pelo contexto, ${offer.title} parece uma boa opcao complementar.`
    : "Estou acompanhando sua compra por aqui. Me diga sua duvida e eu te ajudo a escolher ou finalizar.";
}

async function ensureCommerceSession(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  const now = new Date().toISOString();
  const candidateSession = context.commerceSessionId
    ? await loadCommerceSessionById(context.client, context.organization.id, context.commerceSessionId)
    : await findCommerceSession(context);
  const mismatchedLead = candidateSession?.lead_id && context.leadId !== candidateSession.lead_id;
  const mismatchedUnidentifiedConversation = candidateSession?.conversation_id
    && candidateSession.conversation_id !== context.conversationId
    && (!candidateSession.lead_id || !context.leadId);
  const currentSession = mismatchedLead || mismatchedUnidentifiedConversation
    ? null
    : candidateSession;
  const sessionLeadId = context.leadId;
  const sessionConversationId = context.conversationId;
  const sessionLeadName = context.leadName;
  const sessionLeadPhone = context.leadPhone;
  const payload = {
    organization_id: context.organization.id,
    lead_id: sessionLeadId,
    conversation_id: sessionConversationId,
    visitor_cookie_id: context.visitorId,
    session_cookie_id: context.sessionId,
    tracking_link_id: context.trackingLinkId,
    order_id: context.orderId,
    payment_session_id: context.paymentSessionId,
    status: "active",
    current_url: context.pageUrl,
    current_path: context.pagePath,
    last_surface: context.surface,
    lead_name: sessionLeadName,
    lead_phone: sessionLeadPhone,
    metadata: buildCommerceSessionMetadata(context, currentSession, now),
    last_seen_at: now,
  };

  if (currentSession) {
    let update = context.client.from("commerce_sessions").update(payload).eq("id", currentSession.id).eq("organization_id", context.organization.id);
    update = currentSession.lead_id ? update.eq("lead_id", currentSession.lead_id) : update.is("lead_id", null);
    update = currentSession.conversation_id ? update.eq("conversation_id", currentSession.conversation_id) : update.is("conversation_id", null);
    const { data, error } = await update.select("id").maybeSingle<{ id: string }>();
    if (error || !data) throw new Error("Não foi possível atualizar o histórico do atendimento.");
    if (context.leadId) {
      const { error: linkError } = await context.client.from("commerce_agent_messages")
        .update({ lead_id: context.leadId, conversation_id: context.conversationId })
        .eq("organization_id", context.organization.id)
        .eq("commerce_session_id", currentSession.id)
        .is("lead_id", null)
        .is("conversation_id", null);
      if (linkError) throw new Error("Não foi possível vincular o histórico do atendimento.");
    }
    await upsertLeadWebIdentities(context, now);
    return currentSession.id;
  }

  const { data } = await context.client
    .from("commerce_sessions")
    .insert({
      ...payload,
      landing_url: context.pageUrl,
      first_seen_at: now,
    })
    .select("id")
    .single<CommerceSessionRow>();

  if (data?.id) await upsertLeadWebIdentities(context, now);
  return data?.id ?? null;
}

function buildCommerceSessionMetadata(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  currentSession: CommerceSessionRow | null,
  now: string,
) {
  const existing = readRecord(currentSession?.metadata) ?? {};
  const existingLatestProductId = readString(existing.latest_product_id) ?? readString(existing.product_id);
  const existingLatestPagePath = readString(existing.latest_page_path) ?? currentSession?.current_path ?? null;
  const previousProductId = existingLatestProductId && existingLatestProductId !== context.productId
    ? existingLatestProductId
    : readString(existing.previous_product_id);
  const previousPagePath = existingLatestPagePath && existingLatestPagePath !== context.pagePath
    ? existingLatestPagePath
    : readString(existing.previous_page_path);
  const journeyEntry = {
    at: now,
    surface: context.surface,
    page_path: context.pagePath,
    page_url: context.pageUrl,
    product_id: context.productId,
    order_id: context.orderId,
    payment_session_id: context.paymentSessionId,
  };

  return {
    ...existing,
    source: "commerce_agent_session",
    agent_id: context.agentId ?? readString(existing.agent_id),
    agent_name: context.agentName || readString(existing.agent_name),
    lead_name: context.leadName,
    lead_phone: context.leadPhone,
    product_id: context.productId ?? readString(existing.product_id),
    previous_product_id: previousProductId,
    previous_page_path: previousPagePath,
    latest_product_id: context.productId ?? readString(existing.latest_product_id),
    latest_surface: context.surface,
    latest_page_path: context.pagePath,
    latest_page_url: context.pageUrl,
    returning_visitor: context.returningVisitor || existing.returning_visitor === true,
    welcome_back_eligible: context.welcomeBackEligible,
    last_seen_at: now,
    commerce_journey: appendCommerceJourney(existing.commerce_journey, journeyEntry),
  };
}

function appendCommerceJourney(value: unknown, entry: JsonRecord) {
  const current = Array.isArray(value)
    ? value.filter((item): item is JsonRecord => Boolean(readRecord(item)))
    : [];
  const signature = [
    readString(entry.surface),
    readString(entry.page_path),
    readString(entry.product_id),
    readString(entry.order_id),
    readString(entry.payment_session_id),
  ].join(":");
  const withoutDuplicate = current.filter((item) => {
    const itemSignature = [
      readString(item.surface),
      readString(item.page_path),
      readString(item.product_id),
      readString(item.order_id),
      readString(item.payment_session_id),
    ].join(":");

    return itemSignature !== signature;
  });

  return [...withoutDuplicate, entry].slice(-18);
}

function isCommerceAgentWelcomeBackEligible(session: CommerceSessionContextRow | null) {
  if (!session) {
    return false;
  }

  const metadata = readRecord(session.metadata);
  const lastSeenTimes = [
    session.identity_last_seen_at,
    session.last_seen_at,
    readString(metadata?.last_seen_at),
  ]
    .map(parseTimestampMs)
    .filter((value): value is number => value !== null);
  const mostRecentSeenAt = lastSeenTimes.length > 0 ? Math.max(...lastSeenTimes) : null;

  return mostRecentSeenAt !== null && Date.now() - mostRecentSeenAt >= commerceAgentWelcomeBackAfterMs;
}

function parseTimestampMs(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  const time = Date.parse(value);

  return Number.isFinite(time) ? time : null;
}

async function upsertLeadWebIdentities(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  now: string,
) {
  const rows = [
    context.visitorId ? { identity_type: "visitor_cookie", identity_value: context.visitorId } : null,
    context.sessionId ? { identity_type: "session_cookie", identity_value: context.sessionId } : null,
    context.trackingLinkId ? { identity_type: "tracking_link", identity_value: context.trackingLinkId } : null,
  ].filter((row): row is { identity_type: string; identity_value: string } => Boolean(row));

  if (rows.length === 0) {
    return;
  }

  await Promise.all(rows.map((row) => upsertLeadWebIdentity(context, row, now)));
}

async function upsertLeadWebIdentity(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  row: { identity_type: string; identity_value: string },
  now: string,
) {
  const { data: existing } = await context.client
    .from("lead_web_identities")
    .select("id, lead_id, conversation_id, confidence, metadata, first_seen_at, last_seen_at")
    .eq("organization_id", context.organization.id)
    .eq("identity_type", row.identity_type)
    .eq("identity_value", row.identity_value)
    .maybeSingle<LeadWebIdentityContextRow>();
  const existingMetadata = readRecord(existing?.metadata) ?? {};
  const existingLatestProductId = readString(existingMetadata.latest_product_id);
  const existingLatestPagePath = readString(existingMetadata.latest_page_path);
  const previousProductId = existingLatestProductId && existingLatestProductId !== context.productId
    ? existingLatestProductId
    : readString(existingMetadata.previous_product_id);
  const previousPagePath = existingLatestPagePath && existingLatestPagePath !== context.pagePath
    ? existingLatestPagePath
    : readString(existingMetadata.previous_page_path);
  const metadata = {
    ...existingMetadata,
    source: "commerce_agent",
    agent_id: context.agentId ?? readString(existingMetadata.agent_id),
    agent_name: context.agentName || readString(existingMetadata.agent_name),
    lead_name: context.leadName,
    lead_phone: context.leadPhone,
    previous_product_id: previousProductId,
    previous_page_path: previousPagePath,
    latest_surface: context.surface,
    latest_page_path: context.pagePath,
    latest_page_url: context.pageUrl,
    latest_product_id: context.productId ?? readString(existingMetadata.latest_product_id),
    returning_visitor: context.returningVisitor || existingMetadata.returning_visitor === true,
    welcome_back_eligible: context.welcomeBackEligible,
  };
  const payload = {
    organization_id: context.organization.id,
    lead_id: context.leadId,
    conversation_id: context.conversationId,
    identity_type: row.identity_type,
    identity_value: row.identity_value,
    confidence: context.leadId ? 0.95 : readNumber(existing?.confidence) ?? 0.65,
    last_seen_at: now,
    metadata,
  };

  if (existing?.id) {
    await context.client
      .from("lead_web_identities")
      .update(payload)
      .eq("id", existing.id)
      .eq("organization_id", context.organization.id);
    return;
  }

  await context.client.from("lead_web_identities").insert({
    ...payload,
    first_seen_at: now,
  });
}

async function loadCommerceAgentPromptContext(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  options: { includeMessages?: boolean } = {},
): Promise<CommerceAgentPromptContext> {
  const includeMessages = options.includeMessages !== false;
  const [
    currentProduct,
    contextualOffer,
    orderItems,
    commerceMessages,
    whatsappMessages,
    recentEvents,
    catalogProducts,
    persistentMemory,
  ] = await Promise.all([
    loadCurrentProduct(context),
    resolveContextualOffer(context).catch(() => null),
    loadCurrentOrderItems(context).catch(() => []),
    includeMessages ? loadRecentMessages(context).catch(() => []) : Promise.resolve([]),
    includeMessages ? loadWhatsappConversationMessages(context).catch(() => []) : Promise.resolve([]),
    loadRecentCommerceEvents(context).catch(() => []),
    loadCatalogProducts(context.client, context.organization.id).catch(() => []),
    loadPersistentLeadCommerceMemory(context).catch(() => null),
  ]);
  const recentProductViews = await loadRecentProductViews(context, recentEvents, currentProduct).catch(() => []);
  const agendaEnabled = (await readAgendaActivation(context.client, context.organization.id).catch(() => ({ enabled: false }))).enabled;
  const storeInsights = await loadStoreInsights(context.client, context.organization.id).catch(() => null);
  const applyAgendaState = (product: OfferProduct | null) => product && product.salesDestination === "appointment" && !agendaEnabled
    ? { ...product, actionLabel: "Agendamento online indisponível; solicitar atendimento" } : product;

  return {
    agendaEnabled,
    currentProduct: applyAgendaState(currentProduct),
    contextualOffer: applyAgendaState(contextualOffer),
    recentProductViews: recentProductViews.map(product => applyAgendaState(product)!),
    orderItems,
    commerceMessages,
    whatsappMessages,
    recentEvents,
    catalogProducts: catalogProducts.map(product => applyAgendaState(product)!),
    persistentMemory,
    returningVisitor: context.returningVisitor,
    storeInsights,
  };
}

function emptyPromptContext(): CommerceAgentPromptContext {
  return {
    agendaEnabled: false,
    currentProduct: null,
    contextualOffer: null,
    recentProductViews: [],
    orderItems: [],
    commerceMessages: [],
    whatsappMessages: [],
    recentEvents: [],
    catalogProducts: [],
    persistentMemory: null,
    returningVisitor: false,
  };
}

async function recordCommerceAgentPageContext(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  if (!context.commerceSessionId) {
    return;
  }

  const pageKey = buildPageContextKey(context);
  // Check only the most recent page_context entry so A -> B -> A revisits are properly recorded.
  const { data: latestPageContext } = await context.client
    .from("commerce_agent_messages")
    .select("id, metadata")
    .eq("organization_id", context.organization.id)
    .eq("commerce_session_id", context.commerceSessionId)
    .eq("role", "system")
    .filter("metadata->>event_type", "eq", "page_context")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; metadata: JsonRecord | null }>();

  if (latestPageContext && readString(readRecord(latestPageContext.metadata)?.page_key) === pageKey) {
    return;
  }

  const content = buildPageContextMessage(context, promptContext);

  await context.client.from("commerce_agent_messages").insert({
    organization_id: context.organization.id,
    commerce_session_id: context.commerceSessionId,
    lead_id: context.leadId,
    conversation_id: context.conversationId,
    role: "system",
    channel: normalizeCommerceAgentMessageChannel(context.surface),
    surface: context.surface,
    content,
    metadata: {
      event_type: "page_context",
      page_key: pageKey,
      agent_id: context.agentId,
      agent_name: context.agentName,
      visitor_cookie_id: context.visitorId,
      session_cookie_id: context.sessionId,
      page_path: context.pagePath,
      page_url: context.pageUrl,
      surface: context.surface,
      returning_visitor: context.returningVisitor,
      product_id: context.productId,
      current_product_title: promptContext.currentProduct?.title ?? null,
      order_item_titles: promptContext.orderItems.map((item) => item.title).slice(0, 8),
    },
  });
}

function buildPageContextKey(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  return [
    context.surface,
    context.pagePath,
    context.productId,
    context.orderId,
    context.paymentSessionId,
  ].filter(Boolean).join(":").slice(0, 700);
}

function buildPageContextMessage(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  if (context.surface === "product" && promptContext.currentProduct) {
    return `O lead abriu a pagina do produto ${promptContext.currentProduct.title}${promptContext.currentProduct.priceLabel ? ` (${promptContext.currentProduct.priceLabel})` : ""}.`;
  }

  if (context.surface === "checkout") {
    const order = formatOrderItemsForSentence(promptContext.orderItems);
    return order
      ? `O lead chegou ao checkout com ${order}.`
      : "O lead chegou ao checkout.";
  }

  if (context.surface === "cart") {
    const order = formatOrderItemsForSentence(promptContext.orderItems);
    return order
      ? `O lead abriu o carrinho com ${order}.`
      : "O lead abriu o carrinho da loja.";
  }

  if (context.surface === "store") {
    return "O lead abriu a loja publica e esta navegando pelo catalogo.";
  }

  return "O lead mudou de pagina dentro da loja.";
}

async function loadCommerceSessionById(client: SupabaseClient, organizationId: string, sessionId: string) {
  const { data } = await client
    .from("commerce_sessions")
    .select("id, lead_id, conversation_id, status, lead_name, lead_phone, metadata, first_seen_at, last_seen_at")
    .eq("id", sessionId)
    .eq("organization_id", organizationId)
    .maybeSingle<CommerceSessionRow>();

  return data ?? null;
}

async function findCommerceSessionContext(
  client: SupabaseClient,
  organizationId: string,
  input: {
    commerceSessionId: string | null;
    visitorId: string | null;
    sessionId: string | null;
    trackingLinkId: string | null;
  },
) {
  const select = "id, lead_id, conversation_id, tracking_link_id, order_id, payment_session_id, status, lead_name, lead_phone, metadata, first_seen_at, last_seen_at";

  if (input.commerceSessionId) {
    const { data } = await client
      .from("commerce_sessions")
      .select(select)
      .eq("id", input.commerceSessionId)
      .eq("organization_id", organizationId)
      .maybeSingle<CommerceSessionContextRow>();

    if (data) return data;
  }

  if (input.sessionId) {
    const { data } = await client
      .from("commerce_sessions")
      .select(select)
      .eq("organization_id", organizationId)
      .eq("session_cookie_id", input.sessionId)
      .eq("status", "active")
      .order("last_seen_at", { ascending: false })
      .limit(1)
      .maybeSingle<CommerceSessionContextRow>();

    if (data) return data;
  }

  if (input.visitorId) {
    const { data } = await client
      .from("commerce_sessions")
      .select(select)
      .eq("organization_id", organizationId)
      .eq("visitor_cookie_id", input.visitorId)
      .eq("status", "active")
      .order("last_seen_at", { ascending: false })
      .limit(1)
      .maybeSingle<CommerceSessionContextRow>();

    if (data) return data;
  }

  const identity = await findLeadWebIdentityContext(client, organizationId, input);

  if (!identity) {
    return null;
  }

  const identityMetadata = readRecord(identity.metadata) ?? {};
  const latestSession = await findLatestCommerceSessionByLeadIdentity(client, organizationId, identity, select);
  const latestMetadata = readRecord(latestSession?.metadata) ?? {};
  const metadata = {
    ...identityMetadata,
    ...latestMetadata,
    restored_from_identity: true,
    identity_type: identity.identity_type,
    identity_value: identity.identity_value,
    identity_first_seen_at: identity.first_seen_at,
    identity_last_seen_at: identity.last_seen_at,
  };

  return {
    id: latestSession?.status === "active" ? latestSession.id : null,
    lead_id: latestSession?.lead_id ?? identity.lead_id,
    conversation_id: latestSession?.conversation_id ?? identity.conversation_id,
    tracking_link_id: latestSession?.tracking_link_id ?? null,
    order_id: latestSession?.order_id ?? null,
    payment_session_id: latestSession?.payment_session_id ?? null,
    status: latestSession?.status ?? null,
    lead_name: latestSession?.lead_name ?? readString(identityMetadata.lead_name),
    lead_phone: latestSession?.lead_phone ?? readString(identityMetadata.lead_phone),
    metadata,
    first_seen_at: latestSession?.first_seen_at ?? null,
    last_seen_at: latestSession?.last_seen_at ?? null,
    restored_from_identity: true,
    identity_type: identity.identity_type,
    identity_value: identity.identity_value,
    identity_first_seen_at: identity.first_seen_at,
    identity_last_seen_at: identity.last_seen_at,
  } satisfies CommerceSessionContextRow;
}

async function findLeadWebIdentityContext(
  client: SupabaseClient,
  organizationId: string,
  input: {
    visitorId: string | null;
    sessionId: string | null;
    trackingLinkId: string | null;
  },
) {
  const identities = [
    input.visitorId ? { identity_type: "visitor_cookie", identity_value: input.visitorId } : null,
    input.sessionId ? { identity_type: "session_cookie", identity_value: input.sessionId } : null,
    input.trackingLinkId ? { identity_type: "tracking_link", identity_value: input.trackingLinkId } : null,
  ].filter((row): row is { identity_type: string; identity_value: string } => Boolean(row));

  if (identities.length === 0) {
    return null;
  }

  const filters = identities
    .map((row) => `and(identity_type.eq.${row.identity_type},identity_value.eq.${escapeSupabaseOrValue(row.identity_value)})`)
    .join(",");
  const { data } = await client
    .from("lead_web_identities")
    .select("id, lead_id, conversation_id, identity_type, identity_value, confidence, metadata, first_seen_at, last_seen_at")
    .eq("organization_id", organizationId)
    .or(filters)
    .order("confidence", { ascending: false })
    .order("last_seen_at", { ascending: false })
    .limit(1)
    .maybeSingle<LeadWebIdentityContextRow>();

  if (!data?.lead_id && !data?.conversation_id) {
    return null;
  }

  return data;
}

async function findLatestCommerceSessionByLeadIdentity(
  client: SupabaseClient,
  organizationId: string,
  identity: LeadWebIdentityContextRow,
  select: string,
) {
  let query = client
    .from("commerce_sessions")
    .select(select)
    .eq("organization_id", organizationId)
    .order("last_seen_at", { ascending: false })
    .limit(1);

  if (identity.lead_id && identity.conversation_id) {
    query = query.or(`lead_id.eq.${identity.lead_id},conversation_id.eq.${identity.conversation_id}`);
  } else if (identity.lead_id) {
    query = query.eq("lead_id", identity.lead_id);
  } else if (identity.conversation_id) {
    query = query.eq("conversation_id", identity.conversation_id);
  } else {
    return null;
  }

  const { data } = await query.maybeSingle<CommerceSessionContextRow>();
  return data ?? null;
}

function escapeSupabaseOrValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/\)/g, "\\)");
}

async function findCommerceSession(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (context.sessionId) {
    const { data } = await context.client
      .from("commerce_sessions")
      .select("id, lead_id, conversation_id, status, lead_name, lead_phone, metadata, first_seen_at, last_seen_at")
      .eq("organization_id", context.organization.id)
      .eq("session_cookie_id", context.sessionId)
      .eq("status", "active")
      .order("last_seen_at", { ascending: false })
      .limit(1)
      .maybeSingle<CommerceSessionRow>();

    if (data) return data;
  }

  if (!context.visitorId) {
    return null;
  }

  const { data } = await context.client
    .from("commerce_sessions")
    .select("id, lead_id, conversation_id, status, lead_name, lead_phone, metadata, first_seen_at, last_seen_at")
    .eq("organization_id", context.organization.id)
    .eq("visitor_cookie_id", context.visitorId)
    .eq("status", "active")
    .order("last_seen_at", { ascending: false })
    .limit(1)
    .maybeSingle<CommerceSessionRow>();

  return data ?? null;
}

async function loadRecentMessages(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.commerceSessionId && !context.leadId && !context.conversationId) {
    return [];
  }

  const [sessionResult, leadResult] = await Promise.all([
    context.commerceSessionId
      ? context.client
          .from("commerce_agent_messages")
          .select("id, lead_id, conversation_id, role, content, metadata, created_at")
          .eq("organization_id", context.organization.id)
          .eq("commerce_session_id", context.commerceSessionId)
          .order("created_at", { ascending: false })
          .limit(24)
          .returns<CommerceAgentMessageRow[]>()
      : Promise.resolve({ data: [] as CommerceAgentMessageRow[] }),
    loadRecentLeadCommerceMessages(context),
  ]);

  return mergeRecentCommerceMessages([
    ...(sessionResult.data ?? []),
    ...(leadResult ?? []),
  ]).filter((message) => {
    if (message.lead_id && message.lead_id !== context.leadId) return false;
    if (!message.lead_id && message.conversation_id && message.conversation_id !== context.conversationId) return false;
    const authorAgentId = readUuid(message.metadata?.agent_id);
    return message.role !== "assistant" || !authorAgentId || authorAgentId === context.agentId;
  });
}

async function loadRecentLeadCommerceMessages(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.leadId && !context.conversationId) {
    return [];
  }

  let query = context.client
    .from("commerce_agent_messages")
    .select("id, lead_id, conversation_id, role, content, metadata, created_at")
    .eq("organization_id", context.organization.id)
    .order("created_at", { ascending: false })
    .limit(18);

  if (context.leadId && context.conversationId) {
    query = query.or(`lead_id.eq.${context.leadId},and(lead_id.is.null,conversation_id.eq.${context.conversationId})`);
  } else if (context.leadId) {
    query = query.eq("lead_id", context.leadId);
  } else if (context.conversationId) {
    query = query.eq("conversation_id", context.conversationId);
  }

  const { data } = await query.returns<CommerceAgentMessageRow[]>();
  return data ?? [];
}

function mergeRecentCommerceMessages(messages: CommerceAgentMessageRow[]) {
  const seen = new Set<string>();

  return messages
    .filter((message) => {
      if (seen.has(message.id)) {
        return false;
      }

      seen.add(message.id);
      return true;
    })
    .sort((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at))
    .slice(-28);
}

async function loadLead(client: SupabaseClient, organizationId: string, leadId: string) {
  const { data } = await client
    .from("leads")
    .select("id, display_name, phone_number, metadata")
    .eq("id", leadId)
    .eq("organization_id", organizationId)
    .maybeSingle<LeadRow>();

  return data ?? null;
}

async function loadWhatsappConversationMessages(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.conversationId) {
    return [];
  }

  const { data } = await context.client
    .from("conversation_messages")
    .select("id, direction, message_type, text_content, payload, occurred_at")
    .eq("organization_id", context.organization.id)
    .eq("conversation_id", context.conversationId)
    .order("occurred_at", { ascending: false })
    .limit(18)
    .returns<WhatsappConversationMessageRow[]>();

  return (data ?? []).reverse();
}

async function loadStoreConversation(
  client: SupabaseClient,
  input: { organizationId: string; leadId: string | null; conversationId: string | null; preferredAgentId: string | null },
) {
  if (!input.leadId && !input.conversationId) return null;
  let query = client.from("conversations")
    .select("id, whatsapp_instance_id, metadata")
    .eq("organization_id", input.organizationId)
    .eq("channel", "whatsapp");
  if (input.leadId) query = query.eq("lead_id", input.leadId);
  if (input.conversationId) query = query.eq("id", input.conversationId);
  const { data, error } = await query.order("last_message_at", { ascending: false, nullsFirst: false }).limit(20);
  if (error) throw new Error("Não foi possível verificar a continuidade do atendimento.");
  const conversations = (data ?? []) as Array<{ id: string; whatsapp_instance_id: string | null; metadata?: JsonRecord | null }>;
  const instanceIds = conversations.map(row => row.whatsapp_instance_id).filter((id): id is string => Boolean(id));
  if (instanceIds.length === 0) return null;
  const instancesResult = await client.from("whatsapp_instances").select("id, metadata")
    .eq("organization_id", input.organizationId).in("id", instanceIds);
  if (instancesResult.error) throw new Error("Não foi possível verificar o agente do atendimento.");
  const instances = (instancesResult.data ?? []) as Array<{ id: string; metadata: JsonRecord | null }>;
  for (const conversation of conversations) {
    const instanceMeta = instances.find(row => row.id === conversation.whatsapp_instance_id)?.metadata;
    const agentId = readUuid(instanceMeta?.agent_id);
    const humanInterventionActive = isConversationHumanInterventionActive(conversation.metadata);
    // A linked conversation owns its attendant. Without a conversation link,
    // an explicitly selected attendant must not inherit another one's WhatsApp.
    if (agentId) {
      if (!input.conversationId && input.preferredAgentId && agentId !== input.preferredAgentId) continue;
      return { id: conversation.id, agentId, humanInterventionActive };
    }
    // Global WhatsApp instance (no explicit agent_id on instance metadata): allow continuity when no competing agent was chosen.
    if (input.conversationId || !input.preferredAgentId) {
      return { id: conversation.id, agentId: null, humanInterventionActive };
    }
  }
  return null;
}

function isConversationHumanInterventionActive(metadata: JsonRecord | null | undefined) {
  const intervention = readRecord(readRecord(metadata)?.human_intervention);
  if (!intervention || intervention.active !== true) return false;
  const pausedUntil = readString(intervention.paused_until);
  if (pausedUntil) {
    const expiresAt = Date.parse(pausedUntil);
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) return false;
  }
  return true;
}

async function loadRecentCommerceEvents(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.visitorId) {
    return [];
  }

  const { data } = await context.client
    .from("intelligence_events")
    .select("event_type, title, summary, payload, created_at")
    .eq("organization_id", context.organization.id)
    .eq("source_id", context.visitorId)
    .contains("tags", ["commerce_tracking"])
    .order("created_at", { ascending: false })
    .limit(14)
    .returns<CommerceTrackingEventRow[]>();

  return (data ?? []).reverse();
}

async function loadRecentProductViews(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  events: CommerceTrackingEventRow[],
  currentProduct: OfferProduct | null,
) {
  const ids = collectRecentProductViewIds(context, events);

  if (ids.length === 0) {
    return [];
  }

  const products = await loadOfferProducts(context.client, context.organization.id, ids);
  const byId = new Map<string, OfferProduct>(products.map((product) => [product.id, product]));
  const ordered: OfferProduct[] = [];

  for (const id of ids) {
    const product = byId.get(id);

    if (product) {
      ordered.push(product);
    }
  }

  if (currentProduct && !ordered.some((product) => product.id === currentProduct.id)) {
    return [currentProduct, ...ordered].slice(0, 6);
  }

  return ordered.slice(0, 6);
}

function collectRecentProductViewIds(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  events: CommerceTrackingEventRow[],
) {
  const ids: string[] = [];

  if (context.productId) {
    ids.push(context.productId);
  }

  for (const event of [...events].reverse()) {
    const productId = readProductIdFromTrackingEvent(event);

    if (productId) {
      ids.push(productId);
    }
  }

  return uniqueStrings(ids).slice(0, 8);
}

function readProductIdFromTrackingEvent(event: CommerceTrackingEventRow) {
  const payload = readRecord(event.payload);
  const commerceContext = readRecord(payload?.commerce_context);

  return readUuid(payload?.product_id)
    ?? readUuid(payload?.catalog_item_id)
    ?? readUuid(commerceContext?.product_id)
    ?? readUuid(commerceContext?.catalog_item_id)
    ?? inferProductIdFromPagePath(readString(payload?.page_path));
}

async function loadPersistentLeadCommerceMemory(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  const lines: string[] = [];

  if (context.returningVisitor) {
    lines.push("- Lead reconhecido pelo navegador desta loja. Trate como retorno de atendimento, nao como primeira visita.");
  }

  if (context.leadName) {
    lines.push(`- Nome do lead reconhecido: ${context.leadName}.`);
  }

  if (context.agentName) {
    lines.push(`- Agente que deve continuar a relacao: ${context.agentName}.`);
  }

  const identity = await findLeadWebIdentityContext(context.client, context.organization.id, {
    visitorId: context.visitorId,
    sessionId: context.sessionId,
    trackingLinkId: context.trackingLinkId,
  }).catch(() => null);
  const identityMetadata = readRecord(identity?.metadata) ?? {};
  const latestProductId = readString(identityMetadata.latest_product_id);
  const previousProductId = readString(identityMetadata.previous_product_id);
  const latestPagePath = readString(identityMetadata.latest_page_path);
  const previousPagePath = readString(identityMetadata.previous_page_path);

  if (identity?.first_seen_at) {
    lines.push(`- Primeira identificacao deste navegador na loja: ${identity.first_seen_at}.`);
  }

  if (identity?.last_seen_at) {
    lines.push(`- Ultimo retorno identificado: ${identity.last_seen_at}.`);
  }

  const rememberedPagePath = previousPagePath && previousPagePath !== context.pagePath ? previousPagePath : latestPagePath;
  if (rememberedPagePath) {
    lines.push(`- Ultima pagina lembrada: ${rememberedPagePath}.`);
  }

  const rememberedProductId = latestProductId && latestProductId !== context.productId
    ? latestProductId
    : previousProductId && previousProductId !== context.productId
      ? previousProductId
      : null;
  if (rememberedProductId) {
    const previousProduct = (await loadOfferProducts(context.client, context.organization.id, [rememberedProductId]).catch(() => []))[0];

    if (previousProduct) {
      lines.push(`- Produto visto anteriormente: ${previousProduct.title}${previousProduct.priceLabel ? ` (${previousProduct.priceLabel})` : ""}.`);
    }
  }

  const sessions = await loadRecentCommerceSessionsForMemory(context).catch(() => []);
  for (const session of sessions) {
    const metadata = readRecord(session.metadata) ?? {};
    const path = session.current_path ?? readString(metadata.latest_page_path);
    const surface = session.last_surface ?? readString(metadata.latest_surface);
    const productId = readString(metadata.latest_product_id) ?? readString(metadata.product_id);
    lines.push([
      "- Jornada recente",
      surface ? `superficie ${formatSurfaceForPrompt(normalizeSurface(surface))}` : null,
      path ? `pagina ${path}` : null,
      productId ? `produto ${productId}` : null,
      session.last_seen_at ? `em ${session.last_seen_at}` : null,
    ].filter(Boolean).join(" | "));
  }

  return lines.length > 0 ? lines.slice(0, 12).join("\n") : null;
}

async function loadRecentCommerceSessionsForMemory(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  let query = context.client
    .from("commerce_sessions")
    .select("id, lead_id, conversation_id, status, current_path, last_surface, lead_name, lead_phone, metadata, first_seen_at, last_seen_at")
    .eq("organization_id", context.organization.id)
    .order("last_seen_at", { ascending: false })
    .limit(4);

  if (context.leadId && context.conversationId) {
    query = query.or(`lead_id.eq.${context.leadId},conversation_id.eq.${context.conversationId}`);
  } else if (context.leadId) {
    query = query.eq("lead_id", context.leadId);
  } else if (context.conversationId) {
    query = query.eq("conversation_id", context.conversationId);
  } else if (context.visitorId) {
    query = query.eq("visitor_cookie_id", context.visitorId);
  } else {
    return [];
  }

  const { data } = await query.returns<Array<CommerceSessionRow & {
    current_path: string | null;
    last_surface: string | null;
  }>>();

  return data ?? [];
}

async function loadCurrentProduct(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.productId) {
    return null;
  }

  return (await loadOfferProducts(context.client, context.organization.id, [context.productId]))[0] ?? null;
}

async function loadCurrentOrderItems(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  const orderId = context.orderId ?? await loadOrderIdFromPaymentSession(context);

  if (!orderId) {
    return [];
  }

  const { data } = await context.client
    .from("sales_catalog_order_items")
    .select("catalog_item_id, sku_code, title, quantity, total")
    .eq("organization_id", context.organization.id)
    .eq("order_id", orderId)
    .order("created_at", { ascending: true })
    .returns<Array<{
      catalog_item_id: string | null;
      sku_code: string | null;
      title: string;
      quantity: number | string | null;
      total: number | string | null;
    }>>();

  return (data ?? []).map((item) => ({
    title: item.title,
    quantity: normalizeQuantity(item.quantity),
    totalLabel: formatNullableCurrency(readNumber(item.total)),
    catalogItemId: item.catalog_item_id,
    skuCode: item.sku_code,
  }));
}

async function loadOrderIdFromPaymentSession(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (!context.paymentSessionId) {
    return null;
  }

  const { data } = await context.client
    .from("sales_catalog_payment_sessions")
    .select("order_id")
    .eq("organization_id", context.organization.id)
    .eq("id", context.paymentSessionId)
    .maybeSingle<{ order_id: string | null }>();

  return data?.order_id ?? null;
}

async function validateCheckoutCommerceAgentContext(
  client: SupabaseClient,
  input: {
    organizationId: string;
    surface: SalesCatalogCommerceAgentSurface | "unknown";
    orderId: string | null;
    paymentSessionId: string | null;
  },
) {
  if (input.surface !== "checkout" || !input.paymentSessionId) {
    return false;
  }

  const { data } = await client
    .from("sales_catalog_payment_sessions")
    .select("id, order_id")
    .eq("id", input.paymentSessionId)
    .eq("organization_id", input.organizationId)
    .maybeSingle<{ id: string; order_id: string | null }>();

  return Boolean(data?.id && (!input.orderId || data.order_id === input.orderId));
}

async function validateTrackedLinkCommerceAgentContext(
  client: SupabaseClient,
  input: {
    organizationId: string;
    trackingLinkId: string | null;
  },
) {
  if (!input.trackingLinkId) {
    return false;
  }

  const { data } = await client
    .from("intelligence_memory")
    .select("id")
    .eq("id", input.trackingLinkId)
    .eq("organization_id", input.organizationId)
    .eq("scope", "organization")
    .contains("tags", ["tracked_link_button"])
    .maybeSingle<{ id: string }>();

  return Boolean(data?.id);
}

async function loadProductStoreAgentId(client: SupabaseClient, organizationId: string, productId: string) {
  const { data } = await client.from("intelligence_memory").select("metadata")
    .eq("organization_id", organizationId).eq("scope", "organization")
    .eq("memory_type", "sales_catalog_item").eq("id", productId).maybeSingle<{ metadata: JsonRecord | null }>();
  const metadata = readRecord(data?.metadata);
  const assigned = metadata?.assigned_agent_ids ?? metadata?.agent_ids;
  const ids = Array.isArray(assigned) ? assigned.map(readUuid).filter((id): id is string => Boolean(id)) : [];
  if (ids.length === 1) return ids[0];
  const source = readUuid(metadata?.source_agent_id) ?? readUuid(metadata?.agent_id);
  return source && (ids.length === 0 || ids.includes(source)) ? source : null;
}

async function loadCommerceAgent(client: SupabaseClient, organizationId: string, agentId: string | null) {
  let query = client
    .from("agent_registry")
    .select("id, agent_code, name, persona_name, prompt, model_id, avatar_url, avatar_alt, metadata")
    .eq("organization_id", organizationId)
    .neq("status", "archived");

  if (agentId) {
    const { data } = await query.eq("id", agentId).maybeSingle<AgentRow>();
    return data && isPublicStoreAgent(data) ? data : null;
  }
  query = query.order("created_at", { ascending: true });
  const { data } = await query;
  const candidates = (data ?? []).filter((candidate: AgentRow) => isPublicStoreAgent(candidate));
  // Prefer an explicitly enabled attendant; never pick the internal controller.
  return candidates.find((candidate: AgentRow) => {
    const behavior = readRecord(candidate.metadata?.whatsapp_behavior_config) ?? {};
    return behavior.storefrontEnabled === true && behavior.agentEnabled !== false;
  }) ?? candidates.find((candidate: AgentRow) => {
    const behavior = readRecord(candidate.metadata?.whatsapp_behavior_config) ?? {};
    return behavior.storefrontEnabled !== false && behavior.agentEnabled !== false;
  }) ?? null;
}

async function loadGlobalCommerceAgent(client: SupabaseClient, organizationId: string) {
  const { data } = await client
    .from("agent_registry")
    .select("id, name, persona_name, prompt, model_id, avatar_url, avatar_alt, metadata")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("agent_code", "agente-whatsapp-global")
    .maybeSingle<AgentRow>();

  return data ?? null;
}

function buildWhatsappHref(input: {
    organizationName: string;
    instance: WhatsappRow | null;
    agentName: string;
    leadName: string | null;
}) {
  const phone = normalizePhone(input.instance?.phone_number ?? null);

  if (!phone) {
    return null;
  }

  const intro = input.leadName ? `Olá, sou ${firstName(input.leadName)}, ` : "Olá, ";
  const message = `${intro}vim da loja ${input.organizationName} e quero continuar meu atendimento com ${input.agentName}.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

async function loadAgentWhatsappInstance(
  client: SupabaseClient,
  organizationId: string,
  agentId: string | null,
) {
  if (!agentId) {
    return null;
  }

  const { data } = await client
    .from("whatsapp_instances")
    .select("phone_number, metadata")
    .eq("organization_id", organizationId)
    .eq("status", "connected")
    .not("phone_number", "is", null)
    .contains("metadata", { agent_id: agentId })
    .order("connected_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle<WhatsappRow>();

  return data ?? null;
}

async function loadFallbackWhatsappInstance(client: SupabaseClient, organizationId: string) {
  const { data } = await client
    .from("whatsapp_instances")
    .select("phone_number, metadata")
    .eq("organization_id", organizationId)
    .eq("status", "connected")
    .not("phone_number", "is", null)
    .order("connected_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle<WhatsappRow>();

  return data ?? null;
}

async function resolveContextualOffer(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (context.surface === "unknown" || context.surface === "checkout" && context.settings.commerceAgent.checkoutQuietMode) return null;
  const { data: orderItems } = context.orderId ? await context.client.from("sales_catalog_order_items").select("catalog_item_id").eq("organization_id", context.organization.id).eq("order_id", context.orderId) : { data: [] };
  const offers = await loadCommerceOffers({ client: context.client, organizationId: context.organization.id, surface: context.surface, leadId: context.leadId, currentProductIds: [context.productId, ...(orderItems ?? []).map(item => item.catalog_item_id)].filter((id): id is string => Boolean(id)) });
  if (!offers.length) return null;
  const products = await loadOfferProducts(context.client, context.organization.id, offers.map(offer => offer.productId));
  const manual = context.settings.orderBumps.items.find(item => item.active && products.some(product => product.id === item.productId));
  if (manual) return products.find(product => product.id === manual.productId) ?? null;
  const hints = getPlaybookCategoryHints(context.settings.commerceAgent.verticalPlaybook);
  return products.find(product => hints.some(hint => product.category?.toLowerCase().includes(hint))) ?? products[0] ?? null;
}

async function loadOfferProducts(client: SupabaseClient, organizationId: string, productIds: string[]) {
  if (productIds.length === 0) {
    return [];
  }

  const { data } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("memory_type", "sales_catalog_item")
    .in("id", Array.from(new Set(productIds)))
    .returns<Array<{
      id: string;
      organization_id: string | null;
      title: string;
      content: string;
      metadata: JsonRecord | null;
      created_at: string | null;
      updated_at: string | null;
    }>>();

  return (data ?? []).map(mapSalesCatalogItem).filter(isSalesCatalogDisplayableProduct).map(mapOfferProduct).filter(isOfferProduct);
}

async function loadCatalogProducts(client: SupabaseClient, organizationId: string) {
  const { data } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata, created_at, updated_at")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .eq("memory_type", "sales_catalog_item")
    .filter("metadata->>status", "eq", "active")
    .order("updated_at", { ascending: false })
    .limit(40)
    .returns<Array<{
      id: string;
      organization_id: string | null;
      title: string;
      content: string;
      metadata: JsonRecord | null;
      created_at: string | null;
      updated_at: string | null;
    }>>();

  return (data ?? []).map(mapSalesCatalogItem).filter(isSalesCatalogDisplayableProduct).map(mapOfferProduct).filter(isOfferProduct);
}

function mapOfferProduct(item: ClientSalesCatalogItem) {
  if (item.status !== "active") {
    return null;
  }

  const price = normalizeCurrencyAmount(item.offer.salePrice) ?? normalizeCurrencyAmount(item.price);

  return {
    id: item.id,
    title: item.title,
    category: item.category,
    description: item.description,
    tag: item.tag,
    priceLabel: price !== null ? formatCurrency(price) : null,
    billingCycle: item.billingCycle,
    billingInterval: item.billingInterval,
    salesDestination: item.salesDestination,
    actionLabel: item.salesDestination === "appointment" ? "Agendar atendimento na página deste item"
      : item.salesDestination === "external_site" ? "Abrir site externo" : "Comprar na loja",
  } satisfies OfferProduct;
}

function isOfferProduct(value: ReturnType<typeof mapOfferProduct>): value is NonNullable<ReturnType<typeof mapOfferProduct>> {
  return Boolean(value);
}

function buildCommerceAgentSystemInstruction(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  const customGlobalPrompt = context.globalAgentPrompt?.trim();
  const activity = normalizeAgentPromptBuilderConfig(context.agentMetadata?.[promptBuilderMetadataKey]);
  const behavior = normalizeWhatsappBehaviorSettings(context.agentMetadata?.whatsapp_behavior_config);
  const aiDisclosureLine = behavior.aiDisclosureMode === "disclose_when_asked"
    ? "IDENTIDADE CONFIGURADA PELA EMPRESA: se o cliente perguntar diretamente se voce e IA, robo ou atendimento automatizado, confirme com transparencia, simpatia e naturalidade que voce e o assistente de IA da empresa e siga ajudando normalmente."
    : "IDENTIDADE CONFIGURADA PELA EMPRESA: atenda na persona configurada da empresa sem quebrar o papel; se perguntarem se voce e IA ou robo, responda com naturalidade sem explicar regras internas e sem nunca inventar registros profissionais (OAB, CRM, CRO, CRECI).";
  const shouldAppendCustomGlobalPrompt = Boolean(
    customGlobalPrompt && customGlobalPrompt !== defaultWhatsappGlobalPrompt,
  );

  return [
    defaultWhatsappGlobalPrompt,
    aiDisclosureLine,
    ...(shouldAppendCustomGlobalPrompt
      ? [
          "",
          "DIRETRIZES GLOBAIS DA EMPRESA:",
          customGlobalPrompt!,
        ]
      : []),
    "",
    "PROMPT DO AGENTE DA EMPRESA:",
    resolveCommerceRuntimeAgentPrompt(context, promptContext),
    ...buildActivityProfileInstruction(activity.templateId, activity.professionalIdentity),
    "A ação do item atual prevalece sobre orientações genéricas de varejo. Agendamento não permite carrinho, pedido nem Pix. O chat não executa reservas: nunca afirme ter agendado ou confirmado. Site externo encaminha para o destino cadastrado. Somente itens de venda na loja participam de checkout e aumento de carrinho.",
    promptContext.agendaEnabled ? "Agenda da empresa ativa. Oriente abrir Agendar na página e consultar horários; só a confirmação gravada pela agenda comprova uma reserva." : "AGENDA DESATIVADA pela empresa. Esta regra prevalece sobre o histórico, o catálogo e a atividade: não ofereça agendamento, horários, seleção de datas ou link para agendar, nem prometa reserva. Informe indisponibilidade do agendamento online quando solicitado e ofereça atendimento para combinar os próximos passos. Continue esclarecendo os demais detalhes do produto.",
    "",
    ...buildStoreInsightLines(promptContext.storeInsights ?? null),
    "CANAL ATUAL: LOJA CONNECTYHUB",
    `- Voce e ${context.agentName}, o mesmo agente que atendeu este lead no WhatsApp.`,
    "- A conversa atual esta dentro da loja, produto, carrinho ou checkout. Continue o atendimento como continuidade real do WhatsApp.",
    "- Nao aja como robo de suporte e nao reinicie a conversa. Use o historico para responder como quem ja estava falando com a pessoa.",
    "- So de boas-vindas de volta se o contexto marcar retorno real apos pausa. Em navegacao normal, fale do produto, carrinho ou checkout atual.",
    "- Pode mencionar de forma leve que viu a pessoa abrir uma pagina ou produto, mas nunca soe invasivo ou tecnico.",
    "- Nao diga que esta monitorando, rastreando, analisando eventos, usando cookie, banco, sistema ou memoria.",
    "- Se o lead mudou de produto, conecte com a conversa anterior: compare, complemente ou pergunte uma coisa simples.",
    "- O produto atual da pagina sempre tem prioridade sobre produtos antigos do historico.",
    "- A identidade deste agente e o nome confirmado do visitante prevalecem sobre nomes antigos do histórico. Não use o nome de um controlador interno como atendente nem presuma que o visitante tem o nome do agente.",
    "- Se o lead abriu varios produtos sem comprar, trate como duvida/comparacao e ajude a escolher com uma pergunta curta.",
    "- Se estiver no checkout, ajude sem atrapalhar o pagamento. Seja curto e resolutivo.",
    "- Faca aumento de carrinho somente quando combinar com o pedido, produto atual ou configuracao da loja.",
    "- Nunca force venda. Uma sugestao por vez. Se a pessoa ignorar ou recusar, siga ajudando no pedido principal.",
    "- Se nao houver complemento claro, nao invente. Ajude a escolher, revisar ou finalizar.",
    "",
    "REGRAS DE RESPOSTA NA LOJA:",
    "- Responda em portugues do Brasil, com naturalidade de WhatsApp.",
    "- Use 1 a 3 bolhas curtas separadas por linha em branco, como WhatsApp. Nada de markdown, lista, bullet ou texto corporativo.",
    "- Nao repita a ultima resposta. Se o lead mandar 'ok', 'legal', 'sim' ou algo curto, avance a conversa de forma nova.",
    "- Chame pelo primeiro nome so quando soar natural. Nao repita o nome em toda mensagem.",
    "- Nao prometa desconto, estoque, prazo, resultado, entrega ou pagamento se isso nao estiver no contexto.",
    "- Nao diga 'estou aqui para ajudar' como resposta principal. Seja especifico ao produto, pedido ou duvida.",
    "",
    "CONFIGURACAO COMERCIAL DA LOJA:",
    `- Modo do agente na loja: ${context.settings.commerceAgent.mode}.`,
    `- Playbook: ${context.settings.commerceAgent.verticalPlaybook}.`,
    `- Maximo de ofertas por sessao: ${context.settings.commerceAgent.maxOffersPerSession ?? "sem limite definido"}.`,
    `- Aumento de carrinho: ${context.settings.orderBumps.enabled ? "ativo" : "inativo"}.`,
    `- Aumento no WhatsApp: ${context.settings.orderBumps.whatsappEnabled ? "ativo" : "inativo"}.`,
    `- Aumento no checkout: ${context.settings.orderBumps.checkoutEnabled ? "ativo" : "inativo"}.`,
    `- Sugestao automatica por catalogo: ${context.settings.orderBumps.autoSuggestionsEnabled ? "ativa" : "inativa"}.`,
    `- Pre-adicionar ao carrinho: ${context.settings.commerceAgent.allowAutoAddToCart ? "permitido pela configuracao" : "nao permitido"}.`,
    `- Checkout silencioso: ${context.settings.commerceAgent.checkoutQuietMode ? "sim" : "nao"}.`,
    ...buildAsaasCommercePolicyLines(context.settings),
  ].join("\n");
}

function resolveCommerceRuntimeAgentPrompt(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  const storedPrompt = context.agentPrompt?.trim();

  if (storedPrompt) {
    return storedPrompt;
  }

  const promptConfig = normalizeAgentPromptBuilderConfig(context.agentMetadata?.[promptBuilderMetadataKey]);

  return buildAgentPromptFromTemplate({
    config: promptConfig,
    companyName: context.organization.name,
    agentName: context.agentName,
    productCount: promptContext.catalogProducts.length,
    knowledgeFileCount: 0,
  }) || defaultWhatsappAgentPrompt;
}

function buildCommerceAgentTurnPrompt(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  message: string,
  promptContext: CommerceAgentPromptContext,
) {
  return [
    "CONTEXTO OPERACIONAL PARA ESTE TURNO",
    `Empresa: ${context.organization.name}`,
    `Agente: ${context.agentName}`,
    context.leadName ? `Lead: ${context.leadName}` : "Lead: nome pessoal nao confirmado",
    `Superficie atual: ${formatSurfaceForPrompt(context.surface)}`,
    `Retorno real apos pausa: ${context.welcomeBackEligible ? "sim" : "nao"}`,
    context.pagePath ? `Pagina atual: ${context.pagePath}` : null,
    context.pageUrl ? `URL atual: ${context.pageUrl}` : null,
    "",
    "MEMORIA PERSISTENTE DO LEAD NA CONNECTYHUB",
    formatPersistentCommerceMemory(promptContext),
    "",
    "HISTORICO RECENTE DO WHATSAPP",
    formatWhatsappHistory(promptContext.whatsappMessages),
    "",
    "HISTORICO RECENTE DENTRO DA LOJA",
    formatCommerceMessageHistory(promptContext.commerceMessages),
    "",
    "NAVEGACAO RECENTE RASTREADA",
    formatCommerceEventHistory(promptContext.recentEvents),
    "",
    "PRODUTOS RECENTES QUE O LEAD COMPAROU",
    formatRecentProductViews(promptContext.recentProductViews, context.productId),
    "",
    "PRODUTO/PAGINA ATUAL",
    formatProductContext(promptContext.currentProduct),
    "",
    "PEDIDO/CHECKOUT ATUAL",
    formatOrderContext(promptContext.orderItems),
    "",
    "OFERTA CONTEXTUAL POSSIVEL",
    formatOfferContext(promptContext.contextualOffer, context),
    "",
    "CATALOGO ATIVO PARA CONSULTA RAPIDA",
    formatCatalogContext(promptContext.catalogProducts, context.productId),
    "",
    "MENSAGEM ATUAL DO LEAD NA LOJA",
    message,
    "",
    "TAREFA",
    "Responda agora como o mesmo agente que vinha conversando no WhatsApp.",
    "Se a memoria indicar que e retorno, trate como continuidade e nao como primeiro contato.",
    "Use o produto atual, o pedido atual e o historico para continuar a conversa sem parecer script.",
    "Se fizer sentido, sugira um complemento ou proximo passo. Se nao fizer, responda a duvida e reduza atrito.",
  ].filter((line): line is string => typeof line === "string").join("\n");
}

function buildWelcomeMessage(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  const name = context.leadName ? `${firstName(context.leadName)}, ` : "";
  const agentIntro = name ? `sou ${context.agentName} e ` : `Sou ${context.agentName} e `;

  if (context.welcomeBackEligible && context.surface === "store") {
    return `${name}bem-vindo de volta. ${agentIntro}posso continuar de onde a gente parou ou te ajudar a escolher outra coisa.`;
  }

  if (context.surface === "checkout") {
    const order = formatOrderItemsForSentence(promptContext.orderItems);

    if (order) {
      return `${name}${agentIntro}continuei contigo no checkout. Seu pedido esta com ${order}; se quiser ajustar algo antes de pagar, me chama.`;
    }

    return `${name}${agentIntro}fico por perto sem atrapalhar seu pagamento. Se pintar qualquer duvida, me chama.`;
  }

  if (context.surface === "product") {
    return promptContext.currentProduct
      ? `${name}${agentIntro}${promptContext.currentProduct.title} esta na tela agora. Se quiser, comparo com o que a gente estava vendo.`
      : `${name}${agentIntro}continuei contigo por aqui nesse produto.`;
  }

  if (context.surface === "cart") {
    return `${name}${agentIntro}posso revisar seu pedido antes de finalizar.`;
  }

  return `${name}${agentIntro}continuei por aqui para te ajudar a escolher.`;
}

function buildWhisperMessage(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  if (context.humanInterventionActive) return null;
  const name = context.leadName ? `${firstName(context.leadName)}, ` : "";
  const productWhisper = buildProductWhisperMessage(context, promptContext, name);

  if (context.welcomeBackEligible && context.surface === "store") {
    return `${name}bem-vindo de volta. ${context.agentName} lembrou de voce por aqui; clica na minha foto se quiser continuar.`;
  }

  if (productWhisper) {
    return productWhisper;
  }

  if (context.surface === "checkout") {
    return `${name}continuo por aqui! Se precisar, é só clicar na minha foto.`;
  }

  if (context.surface === "cart") {
    return `${name}estou vendo seu carrinho por aqui. Clica na minha foto que eu reviso contigo rapidinho.`;
  }

  if (context.surface === "store") {
    return `${name}quer olhar as opcoes com calma? Clica na minha foto que eu te ajudo a escolher sem voltar pro WhatsApp.`;
  }

  return `${name}estou aqui. Se precisar de ajuda, clica na minha foto que eu continuo por aqui.`;
}

function buildProductWhisperMessage(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
  name: string,
) {
  if (context.surface !== "product" || !promptContext.currentProduct) {
    return null;
  }

  const product = promptContext.currentProduct;
  const previousProducts = promptContext.recentProductViews.filter((item) => item.id !== product.id);
  if (product.salesDestination === "appointment") {
    if (!promptContext.agendaEnabled) return previousProducts[0]
      ? `${name}${product.title} está na tela agora. Posso comparar os detalhes com ${previousProducts[0].title}, que você viu antes.`
      : `${name}quer conhecer os detalhes de ${product.title}? Clica na minha foto para tirar dúvidas.`;
    if (previousProducts[0]) {
      return `${name}${product.title} está na tela agora. Posso comparar os detalhes com ${previousProducts[0].title}, que você viu antes, e orientar o agendamento.`;
    }
    return `${name}quer conhecer os detalhes de ${product.title}? Clica na minha foto para tirar dúvidas e ver como agendar.`;
  }
  const viewedManyProducts = promptContext.recentProductViews.length >= 4;
  const comparison = previousProducts[0]?.title;
  const offer = promptContext.contextualOffer && promptContext.contextualOffer.id !== product.id
    ? promptContext.contextualOffer
    : null;

  if (viewedManyProducts) {
    return `${name}voce esta olhando algumas opcoes. ${product.title} entrou na lista; clica na minha foto que eu te ajudo a decidir.`;
  }

  if (context.settings.commerceAgent.verticalPlaybook === "food") {
    return `${name}${product.title} e uma boa pedida. Clica na minha foto que eu te ajudo a montar um combo ou meia-meio que combine.`;
  }

  if (offer) {
    return `${name}${product.title} combina com ${offer.title}. Clica na minha foto que eu te ajudo a montar a melhor opcao.`;
  }

  if (comparison) {
    return `${name}${product.title} entrou bem nessa comparacao com ${comparison}. Clica na minha foto que eu te ajudo a escolher sem enrolacao.`;
  }

  return `${name}${product.title} esta na tela agora. Clica na minha foto que eu te ajudo a decidir se ele e o melhor caminho.`;
}

function buildContextualIntentMessage(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  if (context.humanInterventionActive) return null;
  if (context.surface === "product" && promptContext.currentProduct) {
    const previousProducts = promptContext.recentProductViews
      .filter((item) => item.id !== promptContext.currentProduct?.id)
      .slice(0, 3)
      .map((item) => item.title);

    if (previousProducts.length >= 2) {
      return `Me ajuda a comparar ${promptContext.currentProduct.title} com ${previousProducts.join(", ")} e escolher o melhor para mim.`;
    }

    return `Me fala sobre ${promptContext.currentProduct.title} e se ele combina com o que eu estava procurando.`;
  }

  if (context.surface === "checkout") {
    return "Me ajuda a revisar esse checkout antes de eu pagar.";
  }

  if (context.surface === "cart") {
    return "Me ajuda a revisar meu carrinho antes de finalizar.";
  }

  return null;
}

function buildContextualAssistantOpener(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  promptContext: CommerceAgentPromptContext,
) {
  if (context.humanInterventionActive) return null;
  const name = context.leadName ? `${firstName(context.leadName)}, ` : "";
  if (isAppointmentJourney(context, promptContext)) {
    const previous = promptContext.recentProductViews.find(item => item.id !== promptContext.currentProduct?.id);
    if (!promptContext.agendaEnabled) return promptContext.currentProduct
      ? `${name}posso ajudar com os detalhes de ${promptContext.currentProduct.title}${previous ? ` e comparar com ${previous.title}` : ""}. O que você gostaria de saber?`
      : `${name}qual atendimento você gostaria de conhecer?`;
    if (context.surface === "product" && promptContext.currentProduct && previous) {
      return `${name}agora você está vendo ${promptContext.currentProduct.title}. Posso comparar os detalhes com ${previous.title}, que você já visitou, e ajudar com o agendamento. O que gostaria de comparar?`;
    }
    return promptContext.currentProduct
      ? `${name}posso ajudar com os detalhes de ${promptContext.currentProduct.title} e orientar o agendamento pela página. O que você gostaria de saber?`
      : `${name}qual atendimento você gostaria de conhecer?`;
  }

  if (context.surface === "product" && promptContext.currentProduct) {
    const product = promptContext.currentProduct;
    const previousProducts = promptContext.recentProductViews
      .filter((item) => item.id !== product.id)
      .slice(0, 3);
    const offer = promptContext.contextualOffer && promptContext.contextualOffer.id !== product.id
      ? promptContext.contextualOffer
      : null;

    if (previousProducts.length >= 3) {
      return [
        `${name}${product.title} entrou na lista também.`,
        "Você já olhou algumas opções, então posso comparar por objetivo, preço e encaixe no pedido. Quer que eu separe a melhor agora?",
      ].join("\n\n");
    }

    if (context.settings.commerceAgent.verticalPlaybook === "food") {
      return [
        `${name}${product.title} ficou na tela agora.`,
        offer
          ? `Da para combinar com ${offer.title} se voce quiser montar algo mais completo. Quer que eu te ajude a fechar sem exagerar?`
          : "Quer que eu te ajude a montar uma combinacao boa, tipo complemento, bebida ou meia-meio?",
      ].join("\n\n");
    }

    if (offer) {
      return [
        `${name}${product.title} esta na tela agora.`,
        `Se a ideia for montar uma compra mais completa, eu comparo com ${offer.title} e te digo qual encaixa melhor.`,
      ].join("\n\n");
    }

    return [
      `${name}${product.title} esta na tela agora.`,
      "Me fala rapidinho o que voce quer priorizar que eu te ajudo a decidir sem enrolar.",
    ].join("\n\n");
  }

  if (context.surface === "checkout") {
    const order = formatOrderItemsForSentence(promptContext.orderItems);

    return order
      ? `${name}abri aqui do lado sem atrapalhar o pagamento.\n\nSeu pedido esta com ${order}. Se quiser, eu reviso antes de voce pagar.`
      : `${name}abri aqui do lado sem atrapalhar o pagamento.\n\nSe pintar qualquer duvida no checkout, me chama que eu resolvo por aqui.`;
  }

  if (context.surface === "cart") {
    return `${name}estou vendo seu carrinho por aqui.\n\nSe quiser, eu reviso o que ja entrou e vejo se falta algum complemento que realmente combine.`;
  }

  if (context.surface === "store") {
    return context.welcomeBackEligible
      ? `${name}bem-vindo de volta.\n\nQuer continuar do ponto em que parou ou olhar algo novo comigo?`
      : `${name}continuei por aqui tambem.\n\nSe quiser, me chama e eu te ajudo a escolher sem precisar voltar pro WhatsApp.`;
  }

  return `${name}continuei por aqui tambem.\n\nMe chama quando quiser que eu te ajudo a escolher ou finalizar.`;
}

function formatSurfaceForPrompt(surface: SalesCatalogCommerceAgentSurface | "unknown") {
  if (surface === "checkout") return "checkout/pagamento";
  if (surface === "product") return "pagina de produto";
  if (surface === "cart") return "carrinho";
  if (surface === "store") return "home/catalogo da loja";
  return "loja";
}

function formatPersistentCommerceMemory(promptContext: CommerceAgentPromptContext) {
  const lines = [
    promptContext.returningVisitor
      ? "- Este acesso parece ser de um lead que ja passou pela loja neste navegador."
      : null,
    promptContext.persistentMemory,
  ].filter((line): line is string => Boolean(line));

  return lines.length > 0
    ? lines.join("\n")
    : "- Sem memoria persistente adicional carregada para este lead.";
}

function formatWhatsappHistory(messages: WhatsappConversationMessageRow[]) {
  if (messages.length === 0) {
    return "- Sem mensagens recentes do WhatsApp carregadas.";
  }

  return messages
    .map((message) => {
      const speaker = message.direction === "inbound"
        ? "Lead no WhatsApp"
        : message.direction === "outbound"
          ? "Agente no WhatsApp"
          : "Sistema WhatsApp";
      const text = readWhatsappMessageText(message);

      return text ? `- ${speaker}: ${preview(text, 450)}` : null;
    })
    .filter((line): line is string => Boolean(line))
    .join("\n") || "- Sem texto legivel nas mensagens recentes do WhatsApp.";
}

function formatCommerceMessageHistory(messages: CommerceAgentMessageRow[]) {
  if (messages.length === 0) {
    return "- Sem mensagens recentes dentro da loja.";
  }

  return messages
    .map((message) => {
      const speaker = message.role === "lead"
        ? "Lead na loja"
        : message.role === "assistant"
          ? "Agente na loja"
          : "Contexto interno da loja";

      return `- ${speaker}: ${preview(message.content, 420)}`;
    })
    .join("\n");
}

function formatCommerceEventHistory(events: CommerceTrackingEventRow[]) {
  if (events.length === 0) {
    return "- Sem eventos recentes alem da pagina atual.";
  }

  return events
    .map((event) => {
      const payload = readRecord(event.payload);
      const pagePath = readString(payload?.page_path);
      const productId = readProductIdFromTrackingEvent(event);
      const summary = event.summary ?? event.title ?? event.event_type;

      return `- ${summary}${pagePath ? ` | pagina: ${pagePath}` : ""}${productId ? ` | produto: ${productId}` : ""}`;
    })
    .join("\n");
}

function formatRecentProductViews(products: OfferProduct[], currentProductId: string | null) {
  if (products.length === 0) {
    return "- Nenhum produto recente alem do contexto atual foi carregado.";
  }

  return products
    .map((product, index) => [
      `- ${index === 0 && product.id === currentProductId ? "Produto atual" : "Produto visto"}: ${product.title}`,
      product.priceLabel,
      formatOfferProductBilling(product),
      product.category,
      product.description ? preview(product.description, 140) : null,
    ].filter(Boolean).join(" | "))
    .join("\n");
}

function formatProductContext(product: OfferProduct | null) {
  if (!product) {
    return "- Nenhum produto especifico identificado nesta pagina.";
  }

  return [
    `- Produto atual: ${product.title}`,
    product.priceLabel ? `- Preco: ${product.priceLabel}` : null,
    `- Cobranca: ${formatOfferProductBilling(product)}`,
    product.category ? `- Categoria: ${product.category}` : null,
    product.description ? `- Resumo: ${preview(product.description, 420)}` : null,
    product.tag ? `- Tag/catalogo: ${product.tag}` : null,
  ].filter((line): line is string => Boolean(line)).join("\n");
}

function formatOrderContext(items: CommerceOrderItem[]) {
  if (items.length === 0) {
    return "- Nenhum item de pedido carregado para esta pagina.";
  }

  return items
    .map((item) => `- ${formatQuantity(item.quantity)}x ${item.title}${item.totalLabel ? ` (${item.totalLabel})` : ""}${item.skuCode ? ` | SKU ${item.skuCode}` : ""}`)
    .join("\n");
}

function formatOfferContext(
  offer: OfferProduct | null,
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
) {
  if (!offer) {
    return "- Nenhuma oferta complementar segura foi encontrada. Nao invente complemento.";
  }

  const manualBump = context.settings.orderBumps.items.some((item) => item.active && item.productId === offer.id);

  return [
    `- Oferta candidata: ${offer.title}`,
    offer.priceLabel ? `- Preco: ${offer.priceLabel}` : null,
    `- Cobranca: ${formatOfferProductBilling(offer)}`,
    offer.category ? `- Categoria: ${offer.category}` : null,
    manualBump ? "- Origem: aumento de carrinho configurado no painel." : "- Origem: sugestao pelo catalogo/playbook.",
    "- Use esta oferta so se combinar com o pedido ou a duvida atual. Nao repita se ja foi oferecida recentemente.",
  ].filter((line): line is string => Boolean(line)).join("\n");
}

function formatCatalogContext(products: OfferProduct[], currentProductId: string | null) {
  const visible = products
    .filter((product) => product.id !== currentProductId)
    .slice(0, 14);

  if (visible.length === 0) {
    return "- Catalogo resumido indisponivel.";
  }

  return visible
    .map((product) => [
      `- ${product.title}`,
      product.priceLabel,
      formatOfferProductBilling(product),
      product.category,
      product.description ? preview(product.description, 120) : null,
    ].filter(Boolean).join(" | "))
    .join("\n");
}

function buildAsaasCommercePolicyLines(settings: ClientSalesCatalogSettings) {
  const paymentMethods = formatAsaasPaymentMethods(settings.asaas.enabledMethods);
  const pixEnabled = settings.asaas.enabledMethods.includes("pix");
  const creditCardEnabled = settings.asaas.enabledMethods.includes("credit_card");
  const boletoEnabled = settings.asaas.enabledMethods.includes("boleto");

  return [
    `- Metodos Asaas habilitados: ${paymentMethods}.`,
    "- O agente so pode oferecer formas de pagamento habilitadas no Asaas desta empresa. Se Pix, cartao de credito ou boleto estiver desativado, nao ofereca essa forma ao lead.",
    "- Produto fisico precisa ter entrega, frete ou retirada definidos antes de gerar Pix ou checkout de cartao. Se faltar esse dado, peca endereco completo com CEP para entrega ou confirme retirada na loja.",
    pixEnabled
      ? "- Pix Asaas: pode ser resolvido no WhatsApp quando a venda vier do atendimento; na loja/checkout, use o Pix exibido pela ConnectyHub."
      : "- Pix Asaas esta desativado; nao ofereca Pix.",
    creditCardEnabled
      ? "- Cartao de credito: use sempre o checkout seguro da ConnectyHub, nunca colete dados sensiveis no chat."
      : "- Cartao de credito esta desativado; nao ofereca credito.",
    boletoEnabled
      ? "- Boleto: trate como alternativa de cobranca Asaas quando o fluxo retornar link ou linha digitavel; se o sistema nao gerar boleto automaticamente, chame humano."
      : "- Boleto esta desativado; nao ofereca boleto.",
    `- Recorrencia Asaas: ${settings.asaas.recurringEnabled ? "habilitada" : "desabilitada"}.`,
    settings.asaas.recurringEnabled
      ? "- Produto recorrente pode ser tratado como assinatura somente quando o produto tambem estiver marcado como recorrente; nao transforme assinatura em Pix unico."
      : "- Nao ofereca assinatura ou cobranca recorrente automatica; se o produto estiver marcado como recorrente, explique que precisa de confirmacao humana.",
  ];
}

function formatAsaasPaymentMethods(methods: SalesCatalogAsaasPaymentMethod[]) {
  const labels = salesCatalogAsaasPaymentMethodOptions
    .filter((option) => methods.includes(option.id))
    .map((option) => option.label);

  return labels.length > 0 ? labels.join(", ") : "Pix";
}

function formatOfferProductBilling(product: OfferProduct) {
  if (product.salesDestination === "appointment") return `${product.actionLabel}. Preço apenas informativo; sem checkout.`;
  if (product.salesDestination === "external_site") return "Compra no site externo cadastrado; sem checkout local.";
  return formatSalesCatalogBillingCycleWithInterval(product.billingCycle, product.billingInterval);
}

function readWhatsappMessageText(message: WhatsappConversationMessageRow) {
  const payload = readRecord(message.payload);

  return readString(message.text_content)
    ?? readString(payload?.text)
    ?? readString(payload?.body)
    ?? readString(payload?.caption)
    ?? readString(payload?.message);
}

function formatOrderItemsForSentence(items: CommerceOrderItem[]) {
  if (items.length === 0) {
    return null;
  }

  const labels = items
    .slice(0, 3)
    .map((item) => `${formatQuantity(item.quantity)}x ${item.title}`);
  const remaining = items.length - labels.length;

  return remaining > 0
    ? `${labels.join(", ")} e mais ${remaining} item${remaining > 1 ? "s" : ""}`
    : labels.join(", ");
}

function normalizeCommerceAssistantText(value: string) {
  return value
    .replace(/\r/g, "")
    .replace(/(?:\\n|\/n){2,}/gi, "\n\n")
    .replace(/(?:\\n|\/n)/gi, "\n")
    .replace(/[ \t]*\n[ \t]*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^[-*]\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/[(\[*](?:risada(?:\s+leve)?|risos?|sorriso|gargalhada|suspiro|pausa(?:\s+dramatica)?|tom\s+\w+|voz\s+\w+|rindo|sorrindo|sussurrando|gritando|pensando|respirando)[)\]*]/gi, "")
    .replace(/(?<=[.!?])(?=[A-Z])/g, " ")
    .trim()
    .slice(0, commerceAgentAssistantMaxLength);
}

function extractGeminiText(value: unknown) {
  const candidates = readRecord(value)?.candidates;
  if (!Array.isArray(candidates)) return "";

  return candidates
    .flatMap((candidate) => {
      const parts = readRecord(readRecord(candidate)?.content)?.parts;
      return Array.isArray(parts) ? parts : [];
    })
    .map((part) => readRecord(part)?.text)
    .filter((text): text is string => typeof text === "string" && text.trim().length > 0)
    .join("\n")
    .trim();
}

function extractGeminiFinishReason(value: unknown): string | null {
  const candidates = readRecord(value)?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const finishReason = readRecord(candidates[0])?.finishReason;
  return typeof finishReason === "string" ? finishReason : null;
}

function trimCutOffSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed || /[.!?…)]$/.test(trimmed)) return trimmed;
  const lastBoundary = Math.max(trimmed.lastIndexOf("."), trimmed.lastIndexOf("!"), trimmed.lastIndexOf("?"));
  if (lastBoundary >= Math.floor(trimmed.length * 0.45)) {
    return trimmed.slice(0, lastBoundary + 1).trim();
  }
  return trimmed;
}

function extractGeminiBlockReason(value: unknown): string | null {
  const root = readRecord(value);
  if (!root) return null;

  const promptFeedback = readRecord(root.promptFeedback);
  if (promptFeedback && typeof promptFeedback.blockReason === "string") {
    return `promptFeedback.blockReason=${promptFeedback.blockReason}`;
  }

  const candidates = root.candidates;
  if (!Array.isArray(candidates)) {
    return null;
  }

  for (const candidate of candidates) {
    const record = readRecord(candidate);
    const finishReason = readString(record?.finishReason);

    if (finishReason && finishReason !== "STOP") {
      return `finishReason=${finishReason}`;
    }
  }

  return null;
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit, timeoutMs: number, label: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new Error(`${label} excedeu ${Math.round(timeoutMs / 1000)}s.`);
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string) {
  let timer: ReturnType<typeof setTimeout> | null = null;

  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} excedeu ${Math.round(timeoutMs / 1000)}s.`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

async function readProviderResponse(response: Response) {
  const text = await response.text().catch(() => "");

  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function readProviderError(value: unknown) {
  return findString(value, ["error", "message", "detail"]);
}

function findString(value: unknown, keys: string[]): string | null {
  const lowerKeys = new Set(keys.map((key) => key.toLowerCase()));
  const found = findValue(value, (key, item) => lowerKeys.has(key.toLowerCase()) && typeof item === "string" && item.trim().length > 0);
  return typeof found === "string" ? found.trim() : null;
}

function findValue(value: unknown, predicate: (key: string, value: unknown) => boolean): unknown {
  if (!value || typeof value !== "object") return null;

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findValue(item, predicate);
      if (found) return found;
    }
    return null;
  }

  for (const [key, item] of Object.entries(value as JsonRecord)) {
    if (predicate(key, item)) return item;

    const found = findValue(item, predicate);
    if (found) return found;
  }

  return null;
}

function isAbortError(error: unknown) {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : readRecord(error)?.name === "AbortError";
}

function buildCommerceAgentRequestId(
  context: Extract<CommerceAgentResolvedContext, { ok: true }>,
  message: string,
) {
  const base = [
    context.commerceSessionId ?? context.sessionId ?? context.visitorId ?? "session",
    context.surface,
    Date.now().toString(36),
    message.slice(0, 24).replace(/[^a-z0-9]+/gi, "_"),
  ].join(":");

  return `commerce-agent:${base}`.slice(0, 180);
}

function isAppointmentJourney(context: Extract<CommerceAgentResolvedContext, { ok: true }>, promptContext: CommerceAgentPromptContext) {
  if (promptContext.currentProduct?.salesDestination) return promptContext.currentProduct.salesDestination === "appointment";
  if (context.surface === "checkout" || context.surface === "cart") return false;
  return activityDefaultDestination(normalizeAgentPromptBuilderConfig(context.agentMetadata?.[promptBuilderMetadataKey]).templateId) === "appointment";
}

function buildQuickActions(context: Extract<CommerceAgentResolvedContext, { ok: true }>, promptContext: CommerceAgentPromptContext) {
  if (context.settings.commerceAgent.mode === "observer") {
    return [];
  }

  if (isAppointmentJourney(context, promptContext)) {
    return [
      { id: "item_details", label: "Tirar dúvidas", message: "Quero saber mais sobre esta opção." },
      ...(promptContext.agendaEnabled ? [{ id: "appointment_help", label: "Como agendar", message: "Como posso agendar este atendimento ou visita?" }] : []),
    ];
  }
  if (promptContext.currentProduct?.salesDestination === "external_site") {
    return [{ id: "item_details", label: "Tirar dúvidas", message: "Quero saber mais sobre este item e seu site." }];
  }

  if (context.surface === "checkout") {
    return [
      { id: "checkout_help", label: "Ajuda no pagamento", message: "Preciso de ajuda para finalizar o pagamento." },
      { id: "review_order", label: "Revisar pedido", message: "Revise meu pedido antes de eu pagar." },
    ];
  }

  return [
    { id: "suggest_offer", label: "Sugestoes", message: "O que combina com essa compra?" },
    { id: "review_order", label: "Revisar pedido", message: "Revise meu pedido comigo." },
  ];
}

function buildNoOfferMessage(context: Extract<CommerceAgentResolvedContext, { ok: true }>) {
  if (context.settings.commerceAgent.verticalPlaybook === "real_estate") {
    return "Nesse tipo de compra, o melhor proximo passo costuma ser visita, simulacao ou comparar opcoes parecidas.";
  }

  if (context.settings.commerceAgent.verticalPlaybook === "services") {
    return "Posso procurar um complemento de servico ou o melhor proximo passo para fechar com seguranca.";
  }

  return "Nao vou inventar oferta. Se a loja tiver um complemento cadastrado, eu te mostro; se nao, sigo te ajudando na escolha principal.";
}

function getPlaybookCategoryHints(playbook: ClientSalesCatalogSettings["commerceAgent"]["verticalPlaybook"]) {
  if (playbook === "food") return ["bebida", "sobremesa", "adicional", "combo"];
  if (playbook === "fashion") return ["acessorio", "calcado", "bolsa", "cinto", "meia"];
  if (playbook === "beauty") return ["combo", "tratamento", "hidratacao", "sobrancelha"];
  if (playbook === "services") return ["plano", "suporte", "instalacao", "manutencao"];
  if (playbook === "digital") return ["mentoria", "comunidade", "template", "bonus"];
  if (playbook === "physical") return ["acessorio", "kit", "reposicao", "garantia"];
  return ["acessorio", "combo", "kit", "oferta"];
}

function normalizeSurface(value: string | null): SalesCatalogCommerceAgentSurface | "unknown" {
  if (value === "store" || value === "product" || value === "cart" || value === "checkout") return value;
  return "unknown";
}

function inferSurface(pagePath: string | null) {
  const path = pagePath?.toLowerCase() ?? "";

  if (path.startsWith("/checkout/")) return "checkout";
  if (path.startsWith("/produto/") || path.includes("/produto/")) return "product";
  if (path.startsWith("/loja/") && path.includes("/carrinho")) return "cart";
  if (path.startsWith("/loja/")) return "store";
  return null;
}

function inferProductIdFromPagePath(pagePath: string | null) {
  const path = pagePath?.trim() ?? "";
  const match = path.match(/(?:^|\/)produto\/([^/?#]+)/i);
  const rawProductId = match?.[1];

  if (!rawProductId) {
    return null;
  }

  try {
    return readUuid(decodeURIComponent(rawProductId));
  } catch {
    return readUuid(rawProductId);
  }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatNullableCurrency(value: number | null) {
  return value === null ? null : formatCurrency(value);
}

function normalizeQuantity(value: unknown) {
  const number = readNumber(value);

  return number && number > 0 ? number : 1;
}

function formatQuantity(value: number) {
  return Number.isInteger(value) ? String(value) : value.toLocaleString("pt-BR");
}

function preview(value: string | null | undefined, maxLength: number) {
  const text = value?.replace(/\s+/g, " ").trim() ?? "";

  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, Math.max(0, maxLength - 1)).trim()}...`;
}

function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(new Set(values.filter((value): value is string => Boolean(value))));
}

export function readCommerceAgentBody(value: unknown): CommerceAgentBody {
  return readRecord(value) ?? {};
}

export function readCommerceAgentMessage(body: CommerceAgentBody) {
  return readString(body.message)?.slice(0, 700) ?? null;
}

function normalizePhone(value: string | null) {
  const digits = value?.replace(/\D/g, "") ?? "";
  return digits.length >= 10 ? digits : null;
}

function firstName(value: string) {
  return value.trim().split(/\s+/)[0] ?? value;
}

function readUuid(value: unknown) {
  const text = readString(value);

  if (!text || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(text)) {
    return null;
  }

  return text;
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.includes(",")
    ? value.replace(/\./g, "").replace(",", ".")
    : value;
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : null;
}
