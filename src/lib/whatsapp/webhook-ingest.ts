import { readStoreHandoffCode, stripStoreHandoffCode } from "@/lib/push/store-handoff-code";
import { claimStoreWhatsappHandoff } from "@/lib/push/store-visitor";
import "server-only";
import { historicalWhatsappPayload, whatsappInboundBlockReason } from "./inbound-freshness";
import { readHumanMessageText, readProviderMessageText, readSerializedMediaRecord } from './message-text';
import { optOutLeadContact } from "@/lib/automations/lead-contact-preferences";
import { isExplicitLeadOptOut, leadOptOutButtonReply, templateButtonReplyText } from "@/lib/automations/lead-contact-message";
import { sanitizePaymentAuditPayload } from "@/lib/security/payment-audit";

import { createHash } from "node:crypto";
import { whatsappTrackingOrigin } from "./tracking-origin";
import type { SupabaseClient } from "@supabase/supabase-js";
import { inngest } from "@/lib/inngest/client";
import { sendLeadReplyPushNotifications } from "@/lib/push/web-push";
import { createServiceClient } from "@/lib/supabase/service";
import { resolveUazapiWhatsappStatus } from "@/lib/uazapi/status";
import { whatsappReconnectCatchupEventName } from "./reconnect-catchup-event";
import {
  mergeLeadProfileImageMetadata,
  readLeadProfileImageUrl,
  syncLeadAvatarFromUazapi,
  shouldAttemptLeadAvatarSync,
} from "./lead-avatar-sync";
import { normalizeWhatsappBehaviorConfig } from "./agent-behavior";
import {explicitVoiceReply,readinessWindow} from "@/lib/voice-pilot/readiness";
import { voiceDecision } from "@/lib/voice-pilot/line-control";
import { acceptsReturn, asksForCallNow, holdBusyCaller, startCallNow } from "@/lib/voice-pilot/call-request";
import { incomingCallLeadText, missedVoiceLeadText, isInsideAiWindow, readIncomingCallOffer, rejectIncomingCall, type IncomingCallOffer } from "./incoming-call";
import { matchesAgentResponsible } from "./responsible-attendance";
import { isWhatsappHandoffNotificationRecipient } from "./handoff-notifications";
import {
  cancelQueuedWhatsappRunsForConversation,
  isConversationPausedForHuman,
  resolveHumanInterventionMinutesForInstance,
  scheduleHumanInterventionAutoResumeForLead,
} from "./human-intervention";
import {
  classifyWhatsappLeadDisplayName,
  isLikelyPersonalLeadName,
  normalizeLeadNameCandidate,
  resolveLeadPersonalName,
} from "./lead-names";

type JsonRecord = Record<string, unknown>;

type WhatsappGroupTargetPolicy = {
  groupTargetId: string;
  groupTargetName: string | null;
  groupReplyMode: "all" | "mentions" | "admins" | "observer";
  groupMentionMode: "none" | "author" | "all";
  groupRequireApproval: boolean;
  groupMaxRepliesPerHour: number;
  groupMuteUntil: string | null;
};

type WhatsappInstanceRow = {
  id: string;
  organization_id: string;
  connectyhub_api_client_id?: string | null;
  provider_instance_id: string | null;
  phone_number: string | null;
  instance_token_encrypted: string | null;
  status: string | null;
  created_at: string | null;
  disconnected_at: string | null;
  last_message_at: string | null;
  metadata: JsonRecord | null;
};

type LeadRow = {
  id: string;
  phone_number: string | null;
  display_name: string | null;
  status: string | null;
  metadata: JsonRecord | null;
};

type ConversationRow = {
  id: string;
  provider_chat_id: string | null;
  status: string | null;
  metadata: JsonRecord | null;
};

type AgentRow = {
  id: string;
  metadata: JsonRecord | null;
};

type WebhookEventRow = {
  id: string;
};

export type UazapiWebhookIngestResult = {
  eventId: string | null;
  eventType: string;
  duplicate: boolean;
  organizationId: string | null;
  whatsappInstanceId: string | null;
  leadId: string | null;
  conversationId: string | null;
  messageId: string | null;
  agentRunId: string | null;
  status: "received" | "processed" | "unmapped" | "duplicate" | "error";
  error?: string;
  transportOnly?: boolean;
};

export async function ingestUazapiWebhook(input: {
  payload: unknown;
  eventType: string;
  requestUrl: string;
  headers: Headers;
  client?: SupabaseClient;
  suppressAgentRun?: boolean;
  suppressNotifications?: boolean;
  source?: string;
}): Promise<UazapiWebhookIngestResult> {
  const client = input.client ?? createServiceClient();
  const payload = redactProviderSecrets(normalizePayload(input.payload));
  const eventType = input.eventType || extractEventType(payload) || "unknown";
  const providerInstanceId = extractProviderInstanceId(payload, input.requestUrl);
  let message = extractMessageSnapshot(payload);
  const instance = providerInstanceId ? await findWhatsappInstance(client, providerInstanceId) : null;
  const archiveOnlyReason = whatsappInboundBlockReason({ payload, eventType,
    occurredAt: message.providerOccurredAt, instanceCreatedAt: instance?.created_at });
  // A read receipt carries no message time, so its absence says nothing about age. Repeats count once.
  const receiptAllowed = !archiveOnlyReason || archiveOnlyReason === "invalid_message_time";
  // Who saw a Status of this number: it only feeds the numbers of the Status.
  if (receiptAllowed && instance && isRecord(payload) && isRecord(payload.event)) {
    const { readStatusReceipt, recordStatusReceipt } = await import("@/lib/social/stories");
    const receipt = readStatusReceipt(payload);
    if (receipt) {
      await recordStatusReceipt(client, instance, receipt).catch(() => undefined);
      return { eventId: null, eventType, duplicate: false, organizationId: instance.organization_id, whatsappInstanceId: instance.id,
        leadId: null, conversationId: null, messageId: null, agentRunId: null, status: "processed" };
    }
  }
  // Who read, reacted, tapped, chose or voted in a post of a group. It only feeds the numbers of the posts; the message goes on.
  const groupChat = !isRecord(payload) ? null : isRecord(payload.event) ? payload.event.Chat ?? payload.event.chatid : isRecord(payload.message) ? payload.message.chatid : null;
  if (receiptAllowed && instance && isRecord(payload) && typeof groupChat === "string" && groupChat.endsWith("@g.us")) {
    const { readGroupAnswer, readGroupReceipt, recordGroupAnswer, recordGroupReceipt } = await import("@/lib/social/whatsapp-posts");
    const receipt = readGroupReceipt(payload), answer = !archiveOnlyReason && isRecord(payload.message) ? readGroupAnswer(payload.message) : null;
    if (receipt) await recordGroupReceipt(client, instance, receipt).catch(() => undefined);
    if (answer) await recordGroupAnswer(client, instance, answer).catch(() => undefined);
  }
  // A contact's status post is not a conversation: it only feeds the status interaction.
  if (!archiveOnlyReason && instance && isStatusBroadcastChat(message.providerChatId ?? extractStatusChatId(payload))) {
    const { captureStatusFromWebhook } = await import("./lead-status-watch");
    await captureStatusFromWebhook(client, instance, payload as JsonRecord).catch(() => 0);
    if (isRecord(payload) && isRecord(payload.message) && payload.message.fromMe === true) {
      const { recordOwnStatus } = await import("@/lib/social/stories");
      await recordOwnStatus(client, instance, payload.message).catch(() => undefined);
    }
    return { eventId: null, eventType, duplicate: false, organizationId: instance.organization_id, whatsappInstanceId: instance.id,
      leadId: null, conversationId: null, messageId: null, agentRunId: null, status: "processed" };
  }
  // Only server-mapped API instances may delegate their CRM to the customer.
  // The original payload is still forwarded by the authenticated webhook route;
  // this receipt retains deduplication metadata, not a second message archive.
  if (instance?.connectyhub_api_client_id && whatsappTrackingOrigin(instance.organization_id, "", process.env.WHATSAPP_NATIVE_LINK_ORIGINS_JSON ?? "")) {
    const event = await insertWebhookEvent(client, {
      eventType, payload: { transport_only: true }, payloadHash: hashPayload(payload),
      headers: {}, providerInstanceId, whatsappInstanceId: instance.id,
      organizationId: instance.organization_id, providerMessageId: message.providerMessageId,
      providerChatId: null, source: "api-native-transport",
    });
    if (!event.duplicate) {
      await syncInstanceConnectionFromWebhook(client, { eventType, instance, payload, suppressCatchup: true });
      await markWebhookEvent(client, event.eventId, "processed");
    }
    return { eventId: event.eventId, eventType, duplicate: event.duplicate,
      organizationId: instance.organization_id, whatsappInstanceId: instance.id,
      leadId: null, conversationId: null, messageId: null, agentRunId: null,
      status: event.duplicate ? "duplicate" : "processed", transportOnly: true };
  }
  if (instance && message.phoneNumber && !message.isGroupChat) {
    const resetStatus = await client.rpc("lead_reset_message_status", {
      p_organization_id: instance.organization_id,
      p_phone: message.phoneNumber,
      p_occurred_at: message.providerOccurredAt,
      p_inbound: message.direction === "inbound",
    });
    if (resetStatus.error) throw new Error("Não foi possível conferir o reset deste contato.");
    if (resetStatus.data === "pending") throw new Error("Reset do contato aguardando remoção dos arquivos.");
    if (resetStatus.data === "old") return {
      eventId: null, eventType, duplicate: true, organizationId: instance.organization_id,
      whatsappInstanceId: instance.id, leadId: null, conversationId: null,
      messageId: null, agentRunId: null, status: "duplicate",
    };
  }
  if (instance && message.direction === "outbound" && isConversationMessageWebhookEvent(eventType)) {
    const current = findMessageRecord(payload) ?? payload;
    const track = findString(current, ["track_id", "trackId"]) ?? findString(readRecord(current.content) ?? {}, ["track_id", "trackId"]);
    const deliveryId = track?.match(/:delivery:([a-f0-9-]{36})$/i)?.[1];
    if (deliveryId) {
      const recorded = await client.from("whatsapp_outbound_deliveries").update({ status:"sent",provider_message_id:message.providerMessageId,updated_at:new Date().toISOString() })
        .eq("id",deliveryId).eq("organization_id",instance.organization_id).eq("whatsapp_instance_id",instance.id).in("status",["sending","queued","uncertain"]);
      if (recorded.error) throw new Error("Não foi possível registrar a confirmação de envio.");
    }
  }
  // Apply explicit consent even on a provider retry; duplicate event handling must not swallow it.
  if (instance && isConversationMessageWebhookEvent(eventType) && message.direction === "inbound" && !message.isGroupChat && message.phoneNumber && isExplicitLeadOptOut(message.textContent)) {
    const recipient = await client.from("leads").select("id").eq("organization_id", instance.organization_id).eq("phone_number", message.phoneNumber).limit(1).maybeSingle();
    if (recipient.error) throw new Error("Não foi possível conferir a preferência do lead.");
    if (recipient.data) await optOutLeadContact(client, instance.organization_id, recipient.data.id, "whatsapp_agent");
  }
  const payloadHash = hashPayload(payload);
  const eventResult = await insertWebhookEvent(client, {
    eventType,
    payload,
    payloadHash,
    headers: sanitizeHeaders(input.headers),
    providerInstanceId,
    whatsappInstanceId: instance?.id ?? null,
    organizationId: instance?.organization_id ?? null,
    providerMessageId: message.providerMessageId,
    providerChatId: message.providerChatId,
    source: input.source ?? "connectyhub-webhook",
  });

  if (eventResult.duplicate) {
    return {
      eventId: eventResult.eventId,
      eventType,
      duplicate: true,
      organizationId: instance?.organization_id ?? null,
      whatsappInstanceId: instance?.id ?? null,
      leadId: null,
      conversationId: null,
      messageId: null,
      agentRunId: null,
      status: "duplicate",
    };
  }

  const baseResult: UazapiWebhookIngestResult = {
    eventId: eventResult.eventId,
    eventType,
    duplicate: false,
    organizationId: instance?.organization_id ?? null,
    whatsappInstanceId: instance?.id ?? null,
    leadId: null,
    conversationId: null,
    messageId: null,
    agentRunId: null,
    status: "received",
  };

  if (!instance?.organization_id) {
    await markWebhookEvent(client, eventResult.eventId, "unmapped", "Instancia nao mapeada para organizacao.");
    return {
      ...baseResult,
      status: "unmapped",
      error: "Instancia nao mapeada para organizacao.",
    };
  }

  const connectionSync = await syncInstanceConnectionFromWebhook(client, {
    eventType,
    instance,
    payload,
  });

  if (connectionSync?.shouldScheduleCatchup) {
    await dispatchWhatsappReconnectCatchup(client, {
      eventId: eventResult.eventId,
      instance,
      connectionSync,
    });
  }

  // A ringing call becomes an inbound event of the conversation, answered by message like a person would.
  const incomingCall = isCallWebhookEvent(eventType) && !historicalWhatsappPayload(payload, eventType)
    && !["old_message", "before_instance_created"].includes(archiveOnlyReason ?? "") ? readIncomingCallOffer(payload) : null;
  // Routing is reserved before the browser answers. Never race a voice call with a rejection or a sales reply.
  const voice = incomingCall ? await voiceDecision(client,instance.organization_id,instance.id,incomingCall.phoneNumber) : null;
  const voiceOffer = !!voice?.route && !incomingCall?.video;
  if (incomingCall) {
    message = {
      providerMessageId: `call:${incomingCall.callId}`, providerChatId: incomingCall.providerChatId, phoneNumber: incomingCall.phoneNumber,
      displayName: null, profileImageUrl: null, isGroupChat: false, fromMe: false, sentByApi: false, direction: "inbound",
      messageType: "call", textContent: voiceOffer ? "[Ligação recebida pelo WhatsApp]"
        : voice?.managed ? missedVoiceLeadText(incomingCall.video ? "video" : voice.busy ? "busy" : "unavailable") : incomingCallLeadText, occurredAt: incomingCall.occurredAt, providerOccurredAt: null,
    };
    const known = await client.from("conversation_messages").select("id").eq("organization_id", instance.organization_id)
      .eq("whatsapp_instance_id", instance.id).eq("provider_message_id", message.providerMessageId).limit(1);
    if ((known.data ?? []).length > 0) {
      await markWebhookEvent(client, eventResult.eventId, "processed", "Chamada ja registrada.");
      return { ...baseResult, status: "processed" };
    }
  }

  if (!isConversationMessageWebhookEvent(eventType) && !incomingCall) {
    await preserveProviderMessageChange(client, instance, message, eventType, payload);
    await markWebhookEvent(client, eventResult.eventId, "processed");
    return {
      ...baseResult,
      status: "processed",
    };
  }

  if (!message.providerChatId && !message.phoneNumber && !message.providerMessageId) {
    await markWebhookEvent(client, eventResult.eventId, "processed");
    return {
      ...baseResult,
      status: "processed",
    };
  }

  try {
    const selfEcho = isOutboundSelfEcho(message, instance);

    if (selfEcho) {
      await markWebhookEvent(client, eventResult.eventId, "processed", "Ignorado eco externo sem contato remoto.");
      return {
        ...baseResult,
        status: "processed",
      };
    }

    // A store visitor who tapped the WhatsApp button carries "(atendimento CODE)": the code links the
    // browsing to this lead and never reaches the agent or the conversation history.
    const storeHandoffText = message.direction === "inbound" && !message.isGroupChat ? message.textContent : null;
    const storeHandoffCode = readStoreHandoffCode(storeHandoffText);
    if (storeHandoffCode && storeHandoffText) message = { ...message, textContent: stripStoreHandoffCode(storeHandoffText) };
    // A signup code sent to our own number releases the account of whoever wrote it, before any model reads the message.
    const release = !archiveOnlyReason && !input.suppressAgentRun && message.direction === "inbound" && !message.isGroupChat
      && readRecord(instance.metadata)?.platform_whatsapp === true
      ? await import("@/lib/account/whatsapp-release").then(module => module.claimWhatsappRelease(client, { text: message.textContent, phone: message.phoneNumber }))
        .catch((error: unknown) => {
          console.error("signup_release_failed", { message: error instanceof Error ? error.message : "unknown" });
          return { note: "Nota interna: a liberação da conta falhou por um problema nosso. Peça desculpas e oriente a enviar a mesma mensagem de novo em um minuto. Não diga que a conta foi liberada.", released: undefined };
        })
      : null;
    if (release?.note) message = { ...message, textContent: `${message.textContent}\n${release.note}` };
    const behavior = normalizeWhatsappBehaviorConfig(readRecord(instance.metadata)?.behavior_config);
    const isHandoffNotificationReply = message.direction === "inbound"
      && !message.isGroupChat
      && isWhatsappHandoffNotificationRecipient(behavior, message.phoneNumber);
    const lead = !isHandoffNotificationReply && !message.isGroupChat && message.phoneNumber
      ? await ensureLead(client, {
          organizationId: instance.organization_id,
          phoneNumber: message.phoneNumber,
          displayName: message.displayName,
          messageDirection: message.direction,
          lastEventSummary: message.textContent,
          lastMessageAt: message.occurredAt,
          profileImageUrl: message.profileImageUrl,
          providerChatId: message.providerChatId,
          providerMessageId: message.providerMessageId,
        })
      : null;
    if (
      !archiveOnlyReason && lead &&
      message.direction === "inbound" &&
      shouldAttemptLeadAvatarSync(lead.metadata)
    ) {
      runWebhookSideEffect("lead-avatar-sync", () =>
        syncLeadAvatarFromUazapi({
          client,
          leadId: lead.id,
          phoneNumber: message.phoneNumber,
          providerChatId: message.providerChatId,
          instance,
          existingMetadata: lead.metadata,
        }),
      );
    }
    const conversation = await ensureConversation(client, {
      organizationId: instance.organization_id,
      leadId: lead?.id ?? null,
      whatsappInstanceId: instance.id,
      providerChatId: message.providerChatId ?? message.phoneNumber ?? message.providerMessageId,
      isGroupChat: message.isGroupChat,
      lastMessagePreview: message.textContent,
      lastMessageAt: message.occurredAt,
    });
    if (storeHandoffCode && lead && !archiveOnlyReason) {
      await claimStoreWhatsappHandoff(client, { organizationId: instance.organization_id, leadId: lead.id, conversationId: conversation?.id ?? null, text: storeHandoffText })
        .catch((error: unknown) => console.error("store_handoff_claim_failed", { message: error instanceof Error ? error.message : "unknown" }));
    }
    // Quem encontrou a linha ocupada entra na fila de retorno antes de o agente responder, para ele só prometer o que vai acontecer.
    if (incomingCall && voice?.managed && voice.busy && !incomingCall.video && lead && conversation?.id && behavior.agentEnabled
      && await holdBusyCaller(client, { organizationId: instance.organization_id, lineId: instance.id, leadId: lead.id, conversationId: conversation.id, phone: incomingCall.phoneNumber }).catch(() => false))
      message = { ...message, textContent: missedVoiceLeadText("return") };
    const savedMessage = await insertConversationMessage(client, {
      organizationId: instance.organization_id,
      conversationId: conversation.id,
      leadId: lead?.id ?? null,
      whatsappInstanceId: instance.id,
      message,
      payload,
    });
    // Preserve imported history for the inbox, but do not trigger AI, consent
    // reinstatement, handoff/resume, polls, notifications or other live side effects.
    if (archiveOnlyReason && !incomingCall) {
      await markWebhookEvent(client, eventResult.eventId, "processed", `Somente histórico: ${archiveOnlyReason}`);
      return { ...baseResult, status: "processed", leadId: lead?.id ?? null,
        conversationId: conversation.id, messageId: savedMessage.id };
    }
    if (release?.released && instance.instance_token_encrypted) {
      const account = release.released, tokenEncrypted = instance.instance_token_encrypted;
      runWebhookSideEffect("signup-release", async () => (await import("@/lib/account/whatsapp-release")).sendReleaseMessages(client, {
        account, tokenEncrypted, instanceId: instance.id, organizationId: instance.organization_id, conversationId: conversation.id, leadId: lead?.id ?? null,
      }));
      await markWebhookEvent(client, eventResult.eventId, "processed", "Conta liberada pelo WhatsApp do cadastro");
      return { ...baseResult, status: "processed", leadId: lead?.id ?? null, conversationId: conversation.id, messageId: savedMessage.id };
    }
    // A responsible person reporting an order stage (button, 1/2/3 or tracking code) is not a lead message:
    // the system records the stage and the agent tells the customer.
    if (message.direction === "inbound" && !message.isGroupChat && !input.suppressAgentRun) {
      // A live, time-bound call reply belongs to the waiting executor, not the sales bot.
      if (lead && message.providerOccurredAt && message.providerMessageId && explicitVoiceReply(message.textContent??"") &&
          !/"(?:quotedMessage|quotedMsg|quotedMsgId|quoted_message|quoted_message_id|stanzaId|quoted)"\s*:\s*(?!"",|null|false)/i.test(JSON.stringify(payload)) &&
          /^(conversation|extendedtextmessage|text)$/i.test(message.messageType??"")) {
        const {data:previous}=await client.from("conversation_messages").select("payload,occurred_at,direction")
          .eq("organization_id",instance.organization_id).eq("conversation_id",conversation.id).eq("whatsapp_instance_id",instance.id)
          .eq("lead_id",lead.id).neq("id",savedMessage.id).order("created_at",{ascending:false}).limit(1).maybeSingle();
        if(previous?.direction==="outbound" && previous.payload?.voice_ready===true && previous.payload?.notice_id &&
           Date.parse(previous.occurred_at)<Date.parse(message.providerOccurredAt) &&
           Date.now()<Date.parse(previous.occurred_at)+readinessWindow) {
          const receipt=await client.from("customer_agenda_notices").update({reason:"voice_reply:"+savedMessage.id})
            .eq("organization_id",instance.organization_id).eq("id",previous.payload.notice_id)
            .eq("kind","voice_ready").eq("status","sent").is("reason",null).select("id").maybeSingle();
          if(receipt.data){
            await markWebhookEvent(client,eventResult.eventId,"processed","Confirmação da ligação registrada");
            return {...baseResult,status:"processed",leadId:lead.id,conversationId:conversation.id,messageId:savedMessage.id};
          }
        }
      }
      // The commonest "me liga" skips the model. Other wordings and voice notes reach the agent's ligar_agora tool.
      // So does a plain "pode" right after the agent asked whether it may return the call.
      if (lead && !isHandoffNotificationReply && behavior.agentEnabled && /^(conversation|extendedtextmessage|text)$/i.test(message.messageType ?? "")
        && (asksForCallNow(message.textContent ?? "") || await acceptsReturn(client, { organizationId: instance.organization_id, conversationId: conversation.id, messageId: savedMessage.id, text: message.textContent ?? "" }).catch(() => false))) {
        const call = await startCallNow(client, {
          organizationId: instance.organization_id, instance, lead, conversationId: conversation.id,
          phone: message.phoneNumber, requestedAt: message.occurredAt,
        }).catch((error: unknown) => {
          console.error("voice_call_request_failed", { message: error instanceof Error ? error.message : "unknown" });
          return "unavailable" as const;
        });
        if (call !== "unavailable") {
          await markWebhookEvent(client, eventResult.eventId, "processed", call === "calling" ? "Ligação pedida pelo contato" : "Linha ocupada, retorno guardado");
          return { ...baseResult, status: "processed", leadId: lead.id, conversationId: conversation.id, messageId: savedMessage.id };
        }
      }
      // Agenda buttons (responsible or customer): the system applies them and the agent tells the customer.
      const { handleAgendaActionReply } = await import("@/lib/automations/agenda-action-replies");
      const agendaReply = await handleAgendaActionReply(client, {
        organizationId: instance.organization_id, instanceId: instance.id, phone: message.phoneNumber, text: message.textContent, payload,
      }).catch((error: unknown) => {
        console.error("agenda_action_reply_failed", { message: error instanceof Error ? error.message : "unknown" });
        return false;
      });
      if (agendaReply) {
        await markWebhookEvent(client, eventResult.eventId, "processed", "Botão da agenda processado");
        return { ...baseResult, status: "processed", leadId: lead?.id ?? null, conversationId: conversation.id, messageId: savedMessage.id };
      }
      // Post-sale buttons (Aprovar / Recusar / Vou falar com o cliente) on a paid order's request.
      const { handleResponsiblePostSaleReply } = await import("@/lib/sales-catalog/post-sale-requests");
      const postSaleReply = await handleResponsiblePostSaleReply(client, {
        organizationId: instance.organization_id, instanceId: instance.id, phone: message.phoneNumber, payload,
      }).catch((error: unknown) => {
        console.error("post_sale_reply_failed", { message: error instanceof Error ? error.message : "unknown" });
        return false;
      });
      if (postSaleReply) {
        await markWebhookEvent(client, eventResult.eventId, "processed", "Decisão de pós-venda do responsável");
        return { ...baseResult, status: "processed", leadId: lead?.id ?? null, conversationId: conversation.id, messageId: savedMessage.id };
      }
      const { handleResponsibleOrderStatusReply } = await import("@/lib/sales-catalog/responsible-order-status");
      const statusReply = await handleResponsibleOrderStatusReply(client, {
        organizationId: instance.organization_id, instanceId: instance.id, conversationId: conversation.id,
        phone: message.phoneNumber, text: message.textContent, payload,
      }).catch((error: unknown) => {
        console.error("responsible_order_status_failed", { message: error instanceof Error ? error.message : "unknown" });
        return false;
      });
      if (statusReply) {
        await markWebhookEvent(client, eventResult.eventId, "processed", "Etapa do pedido informada pelo responsável");
        return { ...baseResult, status: "processed", leadId: lead?.id ?? null, conversationId: conversation.id, messageId: savedMessage.id };
      }
    }
    // A vote in a poll posted by one of our agents goes into the voter's lead file and queues a private call.
    const providerMessage = readRecord(payload.message);
    if (message.isGroupChat && message.direction === "inbound" && providerMessage?.messageType === "PollUpdateMessage") {
      const { capturePollVote } = await import("./poll-votes");
      await capturePollVote(client, { organizationId: instance.organization_id, message: providerMessage })
        .catch((error: unknown) => console.error("poll_vote_capture_failed", { message: error instanceof Error ? error.message : "unknown" }));
    }
    // Consent does not depend on an enabled agent, a wallet balance or a human pause.
    const leadOptOut = message.direction === "inbound" && !message.isGroupChat && lead && isExplicitLeadOptOut(message.textContent);
    if (leadOptOut) await optOutLeadContact(client, instance.organization_id, lead.id, "whatsapp_agent");
    // The lead talking to the company again, some minutes after leaving the list, puts the lead back on it.
    else if (message.direction === "inbound" && !message.isGroupChat && lead && shouldReinstateLeadContact(lead.metadata, message.occurredAt)) {
      await client.rpc("reinstate_lead_contact", { p_org: instance.organization_id, p_lead: lead.id }).then(() => undefined, () => undefined);
    }
    if (isHumanAuthoredWhatsappMessage(message, payload)) {
      const humanInterventionMinutes = await resolveHumanInterventionMinutesForInstance({
        client,
        organizationId: instance.organization_id,
        instanceMetadata: readRecord(instance.metadata),
      });
      await markConversationHandledByHuman(client, conversation.id, message, humanInterventionMinutes);
    }
    const autoResume = !leadOptOut && message.direction === "inbound" && lead && !message.isGroupChat && !isHandoffNotificationReply
      ? await scheduleHumanInterventionAutoResumeForLead({
          client,
          conversationId: conversation.id,
          messageOccurredAt: message.occurredAt,
          providerMessageId: message.providerMessageId,
        })
      : null;
    const callHandling = voiceOffer ? {answer:false} : incomingCall
      ? await handleIncomingCall(client, { instance, conversationId: conversation.id, call: incomingCall, savedMessageId: savedMessage.id,
          replyWindowMs: voice?.managed ? voiceLineReplyWindowMs : incomingCallReplyWindowMs })
      : null;
    const agentRun = !leadOptOut && !input.suppressAgentRun && message.direction === "inbound" && callHandling?.answer !== false
      ? await enqueueWhatsappAgentRun(client, {
          organizationId: instance.organization_id,
          leadId: lead?.id ?? null,
          conversationId: conversation.id,
          whatsappInstanceId: instance.id,
          webhookEventId: eventResult.eventId,
          providerMessageId: message.providerMessageId,
          providerChatId: message.providerChatId,
          isGroupChat: message.isGroupChat,
          phoneNumber: message.phoneNumber,
          messageType: message.messageType,
          textContent: message.textContent,
          eventType,
          senderPayload: payload,
          allowPausedConversation: Boolean(autoResume),
          humanFallbackResumeAt: autoResume?.resumeAt ?? null,
        })
      : null;

    if (agentRun?.id) {
      await dispatchWhatsappAgentRun(client, agentRun, {
        organizationId: instance.organization_id,
        conversationId: conversation.id,
        whatsappInstanceId: instance.id,
      });
    }

    if (
      !input.suppressNotifications &&
      message.direction === "inbound" &&
      lead &&
      !message.isGroupChat &&
      !isHandoffNotificationReply
    ) {
      runWebhookSideEffect("lead-reply-push", () =>
        sendLeadReplyPushNotifications({
          client,
          organizationId: instance.organization_id,
        }),
      );
    }

    await client
      .from("whatsapp_instances")
      .update({
        status: "connected",
        last_message_at: message.occurredAt,
        last_heartbeat_at: new Date().toISOString(),
        connected_at: new Date().toISOString(),
      })
      .eq("id", instance.id)
      .in("status", ["draft", "qr_pending", "disconnected", "connected"]);

    await createIntelligenceEvent(client, {
      organizationId: instance.organization_id,
      leadId: lead?.id ?? null,
      conversationId: conversation.id,
      webhookEventId: eventResult.eventId,
      agentRunId: agentRun?.id ?? null,
      title: message.direction === "inbound"
        ? "Mensagem recebida no WhatsApp"
        : isHumanAuthoredWhatsappMessage(message, payload)
          ? "Humano respondeu pelo WhatsApp conectado"
          : "Mensagem registrada no WhatsApp",
      summary: message.textContent,
      eventType,
    });

    await markWebhookEvent(client, eventResult.eventId, "processed");

    return {
      ...baseResult,
      leadId: lead?.id ?? null,
      conversationId: conversation.id,
      messageId: savedMessage.id,
      agentRunId: agentRun?.id ?? null,
      status: "processed",
    };
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Erro desconhecido ao processar webhook.";
    await markWebhookEvent(client, eventResult.eventId, "error", messageText);

    return {
      ...baseResult,
      status: "error",
      error: messageText,
    };
  }
}

async function findWhatsappInstance(client: SupabaseClient, providerInstanceId: string) {
  const { data } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, connectyhub_api_client_id, provider_instance_id, phone_number, instance_token_encrypted, status, created_at, disconnected_at, last_message_at, metadata")
    .eq("provider", "uazapi")
    .eq("provider_instance_id", providerInstanceId)
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<WhatsappInstanceRow>();

  if (data) {
    return data;
  }

  const { data: byProviderName } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, connectyhub_api_client_id, provider_instance_id, phone_number, instance_token_encrypted, status, created_at, disconnected_at, last_message_at, metadata")
    .eq("provider", "uazapi")
    .contains("metadata", { provider_name: providerInstanceId })
    .neq("status", "archived")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<WhatsappInstanceRow>();

  return byProviderName ?? null;
}

async function syncInstanceConnectionFromWebhook(
  client: SupabaseClient,
  input: {
    eventType: string;
    instance: WhatsappInstanceRow;
    payload: JsonRecord;
    suppressCatchup?: boolean;
  },
) {
  if (!isConnectionWebhookEvent(input.eventType)) {
    return null;
  }

  const status = resolveUazapiWhatsappStatus(input.payload, "draft");

  if (status === "draft") {
    return null;
  }

  const now = new Date().toISOString();
  const previousStatus = asString(input.instance.status);
  const shouldScheduleCatchup = !input.suppressCatchup && shouldScheduleReconnectCatchup(input.instance, status, now);
  const update: JsonRecord = {
    status,
    last_heartbeat_at: now,
    last_synced_at: now,
    metadata: {
      ...(input.instance.metadata ?? {}),
      last_connection_event: input.eventType,
      last_connection_event_status: status,
      last_connection_event_synced_at: now,
      ...(shouldScheduleCatchup ? {
        last_reconnect_catchup_enqueued_at: now,
        last_reconnect_catchup_status: "queued",
        last_reconnect_catchup_previous_status: previousStatus,
      } : {}),
    },
  };

  if (status === "connected") {
    update.connected_at = now;
    update.disconnected_at = null;
  }

  if (status === "disconnected") {
    update.disconnected_at = now;
  }

  await client
    .from("whatsapp_instances")
    .update(update)
    .eq("id", input.instance.id)
    .neq("status", "archived");

  return {
    status,
    previousStatus,
    connectedAt: status === "connected" ? now : null,
    disconnectedAt: input.instance.disconnected_at,
    shouldScheduleCatchup,
  };
}

function shouldScheduleReconnectCatchup(instance: WhatsappInstanceRow, nextStatus: string, nowIso: string) {
  if (nextStatus !== "connected") {
    return false;
  }

  if (instance.status === "connected" && !instance.disconnected_at) {
    return false;
  }

  const metadata = readRecord(instance.metadata);
  const lastEnqueuedAt = asString(metadata?.last_reconnect_catchup_enqueued_at);
  const lastEnqueuedMs = lastEnqueuedAt ? Date.parse(lastEnqueuedAt) : Number.NaN;
  const nowMs = Date.parse(nowIso);

  if (Number.isFinite(lastEnqueuedMs) && Number.isFinite(nowMs) && nowMs - lastEnqueuedMs < 5 * 60 * 1000) {
    return false;
  }

  return true;
}

async function dispatchWhatsappReconnectCatchup(
  client: SupabaseClient,
  input: {
    eventId: string | null;
    instance: WhatsappInstanceRow;
    connectionSync: {
      previousStatus: string | null;
      connectedAt: string | null;
      disconnectedAt: string | null;
    };
  },
) {
  await inngest.send({
    name: whatsappReconnectCatchupEventName,
    data: {
      whatsappInstanceId: input.instance.id,
      organizationId: input.instance.organization_id,
      providerInstanceId: input.instance.provider_instance_id,
      webhookEventId: input.eventId,
      previousStatus: input.connectionSync.previousStatus,
      disconnectedAt: input.connectionSync.disconnectedAt,
      connectedAt: input.connectionSync.connectedAt,
    },
  }).catch(async (error: unknown) => {
    const { data } = await client
      .from("whatsapp_instances")
      .select("metadata")
      .eq("id", input.instance.id)
      .maybeSingle<{ metadata: JsonRecord | null }>();
    const metadata = readRecord(data?.metadata);

    await client
      .from("whatsapp_instances")
      .update({
        metadata: {
          ...(metadata ?? {}),
          last_reconnect_catchup_status: "dispatch_failed",
          last_reconnect_catchup_error: error instanceof Error ? error.message : "Falha ao disparar catch-up pos-reconexao.",
          last_reconnect_catchup_dispatch_failed_at: new Date().toISOString(),
        },
      })
      .eq("id", input.instance.id);
  });
}

function isConnectionWebhookEvent(eventType: string) {
  const normalized = eventType.toLowerCase().replace(/[_-]+/g, " ");

  return normalized.includes("connection") || normalized.includes("connect") || normalized.includes("status");
}

function isCallWebhookEvent(eventType: string) {
  return /^call/i.test(eventType.trim());
}

const incomingCallReplyWindowMs = 6 * 60 * 60 * 1000;
// Em linha com voz, quem liga de novo espera retorno. Só insistências seguidas ficam sem nova mensagem.
const voiceLineReplyWindowMs = 10 * 60 * 1000;

/**
 * Rejects the ringing call when the agent is the one attending (active, inside the AI window and
 * no human handling the conversation) and answers by message at most once per window.
 */
async function handleIncomingCall(client: SupabaseClient, input: {
  instance: { id: string; organization_id: string; instance_token_encrypted?: string | null; metadata?: JsonRecord | null };
  conversationId: string; call: IncomingCallOffer; savedMessageId: string; replyWindowMs: number;
}) {
  const behavior = normalizeWhatsappBehaviorConfig(readRecord(input.instance.metadata)?.behavior_config);
  const humanHandling = await isConversationPausedForHuman(client, input.conversationId);
  if (behavior.agentEnabled && !humanHandling && isInsideAiWindow(behavior)) {
    await rejectIncomingCall(client, input.instance, input.call);
  }
  const since = new Date(Date.now() - input.replyWindowMs).toISOString();
  const earlier = await client.from("conversation_messages").select("id").eq("conversation_id", input.conversationId)
    .eq("message_type", "call").gte("occurred_at", since).neq("id", input.savedMessageId).limit(1);
  return { answer: !humanHandling && (earlier.data ?? []).length === 0 };
}

function isConversationMessageWebhookEvent(eventType: string) {
  const normalized = eventType.toLowerCase().replace(/[_-]+/g, " ").trim();

  return normalized === "message"
    || normalized === "messages"
    || normalized === "message received"
    || normalized === "messages received";
}

async function preserveProviderMessageChange(client: SupabaseClient, instance: WhatsappInstanceRow, message: MessageSnapshot, eventType: string, payload: JsonRecord) {
  const normalized = eventType.toLowerCase().replace(/[._-]+/g, " ").trim();
  if (!/^messages? (update|updated|edit|edited|delete|deleted|revoke|revoked)$/.test(normalized) || !message.providerMessageId) return;
  const existing = await client.from("conversation_messages").select("id, payload, text_content").eq("organization_id", instance.organization_id).eq("whatsapp_instance_id", instance.id).eq("provider_message_id", message.providerMessageId).maybeSingle();
  if (existing.error) throw new Error("Não foi possível consultar a mensagem alterada.");
  if (!existing.data) return; // The immutable webhook remains available for later provider reconciliation.
  const deleted = /delete|revoke/.test(normalized);
  const updated = await client.from("conversation_messages").update({
    ...(!deleted && message.textContent ? { text_content: message.textContent } : {}),
    payload: { ...readRecord(existing.data.payload), provider_change: { event: normalized, deleted, occurred_at: message.occurredAt, payload } },
  }).eq("id", existing.data.id).eq("organization_id", instance.organization_id);
  if (updated.error) throw new Error("Não foi possível preservar a alteração da mensagem.");
}

async function insertWebhookEvent(
  client: SupabaseClient,
  input: {
    eventType: string;
    payload: JsonRecord;
    payloadHash: string;
    headers: JsonRecord;
    providerInstanceId: string | null;
    whatsappInstanceId: string | null;
    organizationId: string | null;
    providerMessageId: string | null;
    providerChatId: string | null;
    source: string;
  },
) {
  const { data, error } = await client
    .from("whatsapp_webhook_events")
    .insert({
      provider: "uazapi",
      event_type: input.eventType,
      provider_instance_id: input.providerInstanceId,
      whatsapp_instance_id: input.whatsappInstanceId,
      organization_id: input.organizationId,
      provider_message_id: input.providerMessageId,
      provider_chat_id: input.providerChatId,
      payload_hash: input.payloadHash,
      payload: input.payload,
      headers: input.headers,
      metadata: {
        ingested_by: input.source,
      },
    })
    .select("id")
    .single<WebhookEventRow>();

  if (!error) {
    return { eventId: data.id, duplicate: false };
  }

  if (error.code === "23505") {
    const existing = input.providerMessageId
      ? await client
          .from("whatsapp_webhook_events")
          .select("id")
          .eq("provider", "uazapi")
          .eq("provider_message_id", input.providerMessageId)
          .maybeSingle<WebhookEventRow>()
          .then((result) => result.data)
      : null;

    if (existing) {
      return { eventId: existing.id, duplicate: true };
    }

    const { data: byHash } = await client
      .from("whatsapp_webhook_events")
      .select("id")
      .eq("provider", "uazapi")
      .eq("payload_hash", input.payloadHash)
      .maybeSingle<WebhookEventRow>();

    return { eventId: byHash?.id ?? null, duplicate: true };
  }

  throw new Error(`Nao foi possivel registrar webhook Uazapi: ${error.message}`);
}

async function markWebhookEvent(client: SupabaseClient, eventId: string | null, status: string, errorMessage?: string) {
  if (!eventId) {
    return;
  }

  await client
    .from("whatsapp_webhook_events")
    .update({
      processing_status: status,
      processed_at: new Date().toISOString(),
      error_message: errorMessage ?? null,
    })
    .eq("id", eventId);
}

function runWebhookSideEffect(label: string, task: () => Promise<unknown>) {
  void task().catch((error: unknown) => {
    console.warn(
      "[uazapi:webhook:side-effect]",
      JSON.stringify({
        label,
        error: error instanceof Error ? error.message : "Falha em efeito auxiliar do webhook.",
      }),
    );
  });
}

async function ensureLead(
  client: SupabaseClient,
  input: {
    organizationId: string;
    phoneNumber: string;
    displayName: string | null;
    messageDirection: MessageSnapshot["direction"];
    lastEventSummary: string | null;
    lastMessageAt: string;
    profileImageUrl: string | null;
    providerChatId: string | null;
    providerMessageId: string | null;
  },
) {
  let { data: existing } = await client
    .from("leads")
    .select("id, phone_number, display_name, status, metadata")
    .eq("organization_id", input.organizationId)
    .eq("channel", "whatsapp")
    .eq("phone_number", input.phoneNumber)
    .maybeSingle<LeadRow>();
  const incomingDisplayName = normalizeLeadNameCandidate(input.displayName);
  const incomingDisplayNameIsPersonal = isLikelyPersonalLeadName(incomingDisplayName);

  if (existing?.status === "archived") {
    await releaseArchivedLeadPhone(client, {
      organizationId: input.organizationId,
      lead: existing,
      phoneNumber: input.phoneNumber,
    });
    existing = null;
  }

  if (existing) {
    const baseMetadata = readRecord(existing.metadata);
    const existingPersonalName = resolveLeadPersonalName({
      displayName: existing.display_name,
      metadata: baseMetadata,
    });
    const shouldAcceptIncomingDisplayName = Boolean(
      incomingDisplayName &&
      incomingDisplayNameIsPersonal &&
      !existingPersonalName &&
      input.messageDirection === "inbound",
    );
    const metadata = buildLeadMetadata(readRecord(existing.metadata), {
      createdFrom: null,
      displayName: shouldAcceptIncomingDisplayName ? incomingDisplayName : null,
      lastSource: "uazapi_webhook",
      profileImageUrl: input.profileImageUrl,
      providerChatId: input.providerChatId,
      providerMessageId: input.providerMessageId,
    });
    const providerDisplayNameMetadata = !shouldAcceptIncomingDisplayName && incomingDisplayName
      ? {
          last_provider_display_name: incomingDisplayName,
          last_provider_display_name_kind: classifyWhatsappLeadDisplayName(incomingDisplayName),
          last_provider_display_name_direction: input.messageDirection,
        }
      : {};
    const safeExistingName = resolveLeadPersonalName({
      displayName: existing.display_name,
      metadata,
    });
    const updatePayload: JsonRecord = {
      status: "active",
      last_event_summary: input.lastEventSummary,
      last_message_at: input.lastMessageAt,
      metadata: {
        ...metadata,
        ...providerDisplayNameMetadata,
      },
    };

    if (shouldAcceptIncomingDisplayName && incomingDisplayName) {
      updatePayload.display_name = incomingDisplayName;
    } else if (safeExistingName) {
      updatePayload.display_name = safeExistingName;
    } else if (existing.display_name && !isLikelyPersonalLeadName(existing.display_name)) {
      updatePayload.display_name = null;
    }

    const { data, error } = await client
      .from("leads")
      .update(updatePayload)
      .eq("id", existing.id)
      .select("id, phone_number, display_name, status, metadata")
      .single<LeadRow>();

    if (error) {
      throw new Error(`Nao foi possivel atualizar lead: ${error.message}`);
    }

    return data;
  }

  const { data, error } = await client
    .from("leads")
    .insert({
      organization_id: input.organizationId,
      channel: "whatsapp",
      phone_number: input.phoneNumber,
      display_name: incomingDisplayNameIsPersonal ? incomingDisplayName : null,
      status: "active",
      source: "uazapi_webhook",
      last_event_summary: input.lastEventSummary,
      last_message_at: input.lastMessageAt,
      metadata: buildLeadMetadata(null, {
        createdFrom: "uazapi_webhook",
        displayName: incomingDisplayName,
        lastSource: "uazapi_webhook",
        profileImageUrl: input.profileImageUrl,
        providerChatId: input.providerChatId,
        providerMessageId: input.providerMessageId,
      }),
    })
    .select("id, phone_number, display_name, status, metadata")
    .single<LeadRow>();

  if (error) {
    throw new Error(`Nao foi possivel criar lead: ${error.message}`);
  }

  return data;
}

async function releaseArchivedLeadPhone(
  client: SupabaseClient,
  input: {
    organizationId: string;
    lead: LeadRow;
    phoneNumber: string;
  },
) {
  const now = new Date().toISOString();
  const metadata = {
    ...(input.lead.metadata ?? {}),
    archived_reopened_at: now,
    archived_reopened_original_phone: input.lead.phone_number ?? input.phoneNumber,
  };
  const { error } = await client
    .from("leads")
    .update({
      phone_number: null,
      metadata,
      updated_at: now,
    })
    .eq("id", input.lead.id)
    .eq("organization_id", input.organizationId);

  if (error) {
    throw new Error(`Nao foi possivel liberar lead arquivado para novo atendimento: ${error.message}`);
  }
}

async function ensureConversation(
  client: SupabaseClient,
  input: {
    organizationId: string;
    leadId: string | null;
    whatsappInstanceId: string;
    providerChatId: string | null;
    isGroupChat: boolean;
    lastMessagePreview: string | null;
    lastMessageAt: string;
  },
) {
  let { data: existing } = input.providerChatId
    ? await client
        .from("conversations")
        .select("id, provider_chat_id, status, metadata")
        .eq("organization_id", input.organizationId)
        .eq("provider", "uazapi")
        .eq("provider_chat_id", input.providerChatId)
        .eq("whatsapp_instance_id", input.whatsappInstanceId)
        .maybeSingle<ConversationRow>()
    : { data: null };

  if (existing?.status === "archived") {
    await releaseArchivedConversationChatId(client, {
      organizationId: input.organizationId,
      conversation: existing,
      providerChatId: input.providerChatId,
    });
    existing = null;
  }

  if (existing) {
    const { data, error } = await client
      .from("conversations")
      .update({
        lead_id: input.leadId,
        whatsapp_instance_id: input.whatsappInstanceId,
        status: "open",
        last_message_preview: input.lastMessagePreview,
        last_message_at: input.lastMessageAt,
        metadata: {
          ...(existing.metadata ?? {}),
          is_group_chat: input.isGroupChat,
          chat_kind: input.isGroupChat ? "group" : "direct",
        },
      })
      .eq("id", existing.id)
      .select("id, provider_chat_id, status, metadata")
      .single<ConversationRow>();

    if (error) {
      throw new Error(`Nao foi possivel atualizar conversa: ${error.message}`);
    }

    return data;
  }

  const { data, error } = await client
    .from("conversations")
    .insert({
      organization_id: input.organizationId,
      lead_id: input.leadId,
      whatsapp_instance_id: input.whatsappInstanceId,
      channel: "whatsapp",
      provider: "uazapi",
      provider_chat_id: input.providerChatId,
      status: "open",
      last_message_preview: input.lastMessagePreview,
      last_message_at: input.lastMessageAt,
      metadata: {
        created_from: "uazapi_webhook",
        is_group_chat: input.isGroupChat,
        chat_kind: input.isGroupChat ? "group" : "direct",
      },
    })
    .select("id, provider_chat_id, status, metadata")
    .single<ConversationRow>();

  if (error) {
    throw new Error(`Nao foi possivel criar conversa: ${error.message}`);
  }

  return data;
}

async function releaseArchivedConversationChatId(
  client: SupabaseClient,
  input: {
    organizationId: string;
    conversation: ConversationRow;
    providerChatId: string | null;
  },
) {
  const now = new Date().toISOString();
  const metadata = {
    ...(input.conversation.metadata ?? {}),
    archived_reopened_at: now,
    archived_reopened_original_provider_chat_id: input.conversation.provider_chat_id ?? input.providerChatId,
  };
  const { error } = await client
    .from("conversations")
    .update({
      lead_id: null,
      provider_chat_id: null,
      metadata,
      updated_at: now,
    })
    .eq("id", input.conversation.id)
    .eq("organization_id", input.organizationId);

  if (error) {
    throw new Error(`Nao foi possivel liberar conversa arquivada para novo atendimento: ${error.message}`);
  }
}

async function insertConversationMessage(
  client: SupabaseClient,
  input: {
    organizationId: string;
    conversationId: string;
    leadId: string | null;
    whatsappInstanceId: string;
    message: MessageSnapshot;
    payload: JsonRecord;
  },
) {
  const messagePayload = sanitizePaymentAuditPayload(buildConversationMessagePayload(input.payload, input.message));
  const insertPayload = {
    organization_id: input.organizationId,
    conversation_id: input.conversationId,
    lead_id: input.leadId,
    whatsapp_instance_id: input.whatsappInstanceId,
    provider: "uazapi",
    provider_message_id: input.message.providerMessageId,
    provider_chat_id: input.message.providerChatId,
    direction: input.message.direction,
    message_type: input.message.messageType,
    text_content: sanitizePaymentAuditPayload(input.message.textContent),
    payload: messagePayload,
    occurred_at: input.message.occurredAt,
  };
  // History replayed after a reconnect brings back messages we already saved when sending them, with
  // the provider's full "<number>:<id>" instead of the bare id: the unique index cannot match the two.
  const fullProviderMessageId = input.message.direction === "outbound"
    ? readFullProviderMessageId(input.payload, input.message.providerMessageId)
    : null;
  if (fullProviderMessageId) {
    const { data: sent, error: sentError } = await client
      .from("conversation_messages")
      .select("id")
      .eq("provider", "uazapi")
      .eq("organization_id", input.organizationId)
      .eq("whatsapp_instance_id", input.whatsappInstanceId)
      .eq("provider_message_id", fullProviderMessageId)
      .maybeSingle<{ id: string }>();

    if (sentError) throw new Error(`Nao foi possivel conferir mensagem enviada: ${sentError.message}`);
    if (sent) return sent;
  }

  const { data, error } = await client
    .from("conversation_messages")
    .insert(insertPayload)
    .select("id")
    .single<{ id: string }>();

  if (!error) {
    return data;
  }

  if (error.code === "23505" && input.message.providerMessageId) {
    const { data: existing } = await client
      .from("conversation_messages")
      .select("id")
      .eq("provider", "uazapi")
      .eq("organization_id", input.organizationId)
      .eq("whatsapp_instance_id", input.whatsappInstanceId)
      .eq("provider_message_id", input.message.providerMessageId)
      .maybeSingle<{ id: string }>();

    if (existing) {
      return existing;
    }
  }

  throw new Error(`Nao foi possivel registrar mensagem: ${error.message}`);
}

function readFullProviderMessageId(payload: JsonRecord, providerMessageId: string | null) {
  const record = findMessageRecord(payload) ?? payload;
  const owner = (typeof record.owner === "string" ? record.owner.replace(/\D/g, "") : "");
  if (!providerMessageId || providerMessageId.includes(":")) return null;
  const id = typeof record.id === "string" ? record.id : null;
  return id?.endsWith(`:${providerMessageId}`) ? id : owner ? `${owner}:${providerMessageId}` : null;
}

async function markConversationHandledByHuman(
  client: SupabaseClient,
  conversationId: string,
  message: MessageSnapshot,
  humanInterventionMinutes: number,
) {
  const occurredAtMs = new Date(message.occurredAt).getTime();
  const nowMs = Date.now();
  const humanInterventionMs = humanInterventionMinutes * 60 * 1000;

  if (Number.isFinite(occurredAtMs) && nowMs - occurredAtMs > humanInterventionMs) {
    return;
  }

  const pauseBaseMs = Number.isFinite(occurredAtMs) && occurredAtMs <= nowMs ? occurredAtMs : nowMs;
  const pausedUntil = new Date(pauseBaseMs + humanInterventionMs).toISOString();
  const { data } = await client
    .from("conversations")
    .select("metadata")
    .eq("id", conversationId)
    .maybeSingle<{ metadata: JsonRecord | null }>();
  const metadata = readRecord(data?.metadata);
  const currentHuman = readRecord(metadata?.human_intervention);

  await client
    .from("conversations")
    .update({
      metadata: {
        ...(metadata ?? {}),
        human_intervention: {
          ...(currentHuman ?? {}),
          active: true,
          reason: "human_outbound_from_connected_whatsapp",
          source: "connected_whatsapp",
          configured_minutes: humanInterventionMinutes,
          last_human_message_at: message.occurredAt,
          lead_waiting_since: null,
          last_unanswered_lead_message_at: null,
          last_unanswered_lead_provider_message_id: null,
          auto_resume_reason: null,
          auto_resume_after: null,
          paused_until: pausedUntil,
          updated_at: new Date().toISOString(),
        },
      },
    })
    .eq("id", conversationId);

  await cancelQueuedWhatsappRunsForConversation(
    client,
    conversationId,
    "Cancelado: humano respondeu pelo WhatsApp conectado.",
  );
}

export async function enqueueWhatsappAgentRun(
  client: SupabaseClient,
  input: {
    organizationId: string;
    leadId: string | null;
    conversationId: string;
    whatsappInstanceId: string;
    webhookEventId: string | null;
    providerMessageId: string | null;
    providerChatId: string | null;
    isGroupChat: boolean;
    phoneNumber: string | null;
    messageType: string | null;
    textContent: string | null;
    eventType: string;
    senderPayload?: unknown;
    allowPausedConversation?: boolean;
    humanFallbackResumeAt?: string | null;
    metadata?: JsonRecord | null;
  },
) {
  if (historicalWhatsappPayload(input.senderPayload, input.eventType)) return null;
  const triggerPayload = normalizePayload(input.senderPayload);
  const trigger = findMessageRecord(triggerPayload) ?? triggerPayload;
  if (whatsappInboundBlockReason({ payload: input.senderPayload, eventType: input.eventType,
    occurredAt: parseOccurredAt(findUnknown(trigger, ["timestamp", "messageTimestamp", "date", "created", "createdAt"]), "") }) && !isCallWebhookEvent(input.eventType)) return null;
  const instanceMetadata = await loadWhatsappInstanceMetadata(client, input.whatsappInstanceId);
  const sectorId = asString(instanceMetadata?.sector_id);
  const clientAgentId = asString(instanceMetadata?.agent_id);
  const isPlatformWhatsapp = instanceMetadata?.admin_whatsapp === true && Boolean(sectorId);
  const agent = isPlatformWhatsapp && sectorId
    ? await findPlatformSectorWhatsappAgent(client, sectorId)
    : await findOrganizationWhatsappAgent(client, input.organizationId, clientAgentId);

  if (!agent?.id) {
    return null;
  }

  const behavior = await resolveWebhookBehaviorConfig(client, {
    organizationId: input.organizationId,
    instanceMetadata,
    agent,
    isPlatformWhatsapp,
  });
  if (!behavior.agentEnabled) return null;
  const isGroupChat = input.isGroupChat || isWhatsappGroupChatId(input.providerChatId);

  if (isGroupChat && !behavior.allowGroupChats) {
    return null;
  }

  const groupTargetDecision = isGroupChat
    ? await loadWhatsappGroupTargetDecision(client, {
        whatsappInstanceId: input.whatsappInstanceId,
        providerChatId: input.providerChatId,
      })
    : null;

  if (groupTargetDecision && !groupTargetDecision.allowed) {
    return null;
  }

  const groupTargetMetadata = groupTargetDecision?.policy
    ? {
        groupTargetId: groupTargetDecision.policy.groupTargetId,
        groupTargetName: groupTargetDecision.policy.groupTargetName,
        groupReplyMode: groupTargetDecision.policy.groupReplyMode,
        groupMentionMode: groupTargetDecision.policy.groupMentionMode,
        groupRequireApproval: groupTargetDecision.policy.groupRequireApproval,
        groupMaxRepliesPerHour: groupTargetDecision.policy.groupMaxRepliesPerHour,
        groupMuteUntil: groupTargetDecision.policy.groupMuteUntil,
      }
    : {};

  if (matchesAgentResponsible(agent.metadata, { phone: input.phoneNumber, providerChatId: input.providerChatId, isGroupChat, payload: input.senderPayload })) {
    return null;
  }

  if (!isGroupChat && !input.allowPausedConversation && await isConversationPausedForHuman(client, input.conversationId)) {
    return null;
  }

  const messageGroupingSeconds = Math.max(behavior.timingTextBurstSeconds, 5);
  const burstCutoffMs = Date.now() - messageGroupingSeconds * 1000;
  const maxBurstLookupCutoff = new Date(Date.now() - Math.max(messageGroupingSeconds * 3, 25) * 1000).toISOString();
  // In a group each participant gets their own reply: messages are only grouped with the same person's.
  const groupSender = isGroupChat ? readGroupMessageSender(input.senderPayload) : null;
  const { data: recentRunCandidate } = await client
    .from("agent_runs")
    .select("id, created_at, metadata")
    .eq("agent_id", agent.id)
    .eq("trigger_source", "connectyhub/whatsapp.message.received")
    .eq("run_status", "queued")
    .contains("metadata", groupSender ? { conversationId: input.conversationId, groupSender } : { conversationId: input.conversationId })
    .gte("created_at", maxBurstLookupCutoff)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string; created_at?: string | null; metadata?: JsonRecord | null }>();

  const recentRunAnchorMs = recentRunCandidate
    ? Math.max(
        Date.parse(recentRunCandidate.created_at ?? "") || 0,
        Date.parse(asString(recentRunCandidate.metadata?.debounced_at) ?? "") || 0,
      )
    : 0;
  const recentRun = recentRunCandidate && recentRunAnchorMs >= burstCutoffMs ? { id: recentRunCandidate.id } : null;

  if (recentRun) {
    const { data: updatedRun, error: updateError } = await client
      .from("agent_runs")
      .update({
        input_summary: preview(input.textContent, 240) ?? "Mensagem WhatsApp recebida.",
        metadata: {
          leadId: input.leadId,
          conversationId: input.conversationId,
          whatsappInstanceId: input.whatsappInstanceId,
          webhookEventId: input.webhookEventId,
          providerMessageId: input.providerMessageId,
          providerChatId: input.providerChatId,
          isGroupChat,
          groupSender,
          chatKind: isGroupChat ? "group" : "direct",
          ...groupTargetMetadata,
          phoneNumber: input.phoneNumber,
          messageType: input.messageType,
          providerEventType: input.eventType,
          ...(input.metadata ?? {}),
          debounced: true,
          debounced_at: new Date().toISOString(),
          messageGroupingSeconds,
          ...(input.humanFallbackResumeAt
            ? {
                humanFallback: true,
                humanFallbackReason: "lead_unanswered_after_handoff",
                humanFallbackResumeAt: input.humanFallbackResumeAt,
              }
            : {}),
          ...(isPlatformWhatsapp
            ? {
                platformWhatsapp: true,
                sectorId,
                sectorCode: asString(instanceMetadata?.sector_code),
                sectorName: asString(instanceMetadata?.sector_name),
              }
            : {
                clientAgentId: agent.id,
                sectorCode: asString(instanceMetadata?.sector_code),
                sectorName: asString(instanceMetadata?.sector_name),
              }),
        },
      })
      .eq("id", recentRun.id)
      .eq("run_status", "queued")
      .select("id")
      .maybeSingle<{ id: string }>();

    if (updateError) {
      throw new Error(`Nao foi possivel atualizar execucao WhatsApp agrupada: ${updateError.message}`);
    }

    if (updatedRun?.id) {
      return { id: updatedRun.id, metadata: null };
    }
  }

  const { data, error } = await client
    .from("agent_runs")
    .insert({
      agent_id: agent.id,
      organization_id: input.organizationId,
      run_status: "queued",
      trigger_source: "connectyhub/whatsapp.message.received",
      input_summary: preview(input.textContent, 240) ?? "Mensagem WhatsApp recebida.",
      metadata: {
        leadId: input.leadId,
        conversationId: input.conversationId,
        whatsappInstanceId: input.whatsappInstanceId,
        webhookEventId: input.webhookEventId,
        providerMessageId: input.providerMessageId,
        providerChatId: input.providerChatId,
        isGroupChat,
        groupSender,
        chatKind: isGroupChat ? "group" : "direct",
        ...groupTargetMetadata,
        phoneNumber: input.phoneNumber,
        messageType: input.messageType,
        providerEventType: input.eventType,
        messageGroupingSeconds,
        ...(input.metadata ?? {}),
        ...(input.humanFallbackResumeAt
          ? {
              humanFallback: true,
              humanFallbackReason: "lead_unanswered_after_handoff",
              humanFallbackResumeAt: input.humanFallbackResumeAt,
            }
          : {}),
        ...(isPlatformWhatsapp
          ? {
              platformWhatsapp: true,
              sectorId,
              sectorCode: asString(instanceMetadata?.sector_code),
              sectorName: asString(instanceMetadata?.sector_name),
            }
          : {
              clientAgentId: agent.id,
              sectorCode: asString(instanceMetadata?.sector_code),
              sectorName: asString(instanceMetadata?.sector_name),
            }),
      },
    })
    .select("id, metadata")
    .single<{ id: string; metadata: JsonRecord | null }>();

  if (error) {
    throw new Error(`Nao foi possivel enfileirar agente WhatsApp: ${error.message}`);
  }

  return data;
}

export async function dispatchWhatsappAgentRun(
  client: SupabaseClient,
  agentRun: { id: string; metadata: JsonRecord | null },
  input: {
    organizationId: string;
    conversationId: string;
    whatsappInstanceId: string;
  },
) {
  await inngest.send({
    name: "connectyhub/whatsapp.message.received",
    data: {
      runId: agentRun.id,
      organizationId: input.organizationId,
      conversationId: input.conversationId,
      whatsappInstanceId: input.whatsappInstanceId,
    },
  }).catch(async (error: unknown) => {
    await client
      .from("agent_runs")
      .update({
        metadata: {
          ...(agentRun.metadata ?? {}),
          inngest_dispatch_error: error instanceof Error ? error.message : "Falha ao disparar Inngest.",
          inngest_dispatch_failed_at: new Date().toISOString(),
        },
      })
      .eq("id", agentRun.id);
  });
}

async function loadWhatsappInstanceMetadata(client: SupabaseClient, whatsappInstanceId: string) {
  const { data } = await client
    .from("whatsapp_instances")
    .select("metadata")
    .eq("id", whatsappInstanceId)
    .maybeSingle<{ metadata: JsonRecord | null }>();

  return isRecord(data?.metadata) ? data.metadata : null;
}

async function loadWhatsappGroupTargetDecision(
  client: SupabaseClient,
  input: {
    whatsappInstanceId: string;
    providerChatId: string | null;
  },
): Promise<{ allowed: boolean; reason: string | null; policy: WhatsappGroupTargetPolicy | null }> {
  const providerJid = normalizeGroupJid(input.providerChatId);
  if (!providerJid) {
    return { allowed: false, reason: "group_missing_chat_id", policy: null };
  }

  const { data, error } = await client
    .from("whatsapp_channel_targets")
    .select("id, provider_jid, display_name, enabled, reply_mode, mention_mode, require_approval, max_replies_per_hour, mute_until")
    .eq("whatsapp_instance_id", input.whatsappInstanceId)
    .eq("target_type", "group")
    .eq("provider_jid", providerJid)
    .maybeSingle<{
      id: string;
      provider_jid: string;
      display_name: string | null;
      enabled: boolean | null;
      reply_mode: string | null;
      mention_mode: string | null;
      require_approval: boolean | null;
      max_replies_per_hour: number | null;
      mute_until: string | null;
    }>();

  if (error) {
    if (isMissingWhatsappChannelTargetsTable(error)) {
      return { allowed: true, reason: "group_target_table_missing", policy: null };
    }
    return { allowed: false, reason: "group_target_lookup_failed", policy: null };
  }

  if (!data) {
    return { allowed: false, reason: "group_target_not_configured", policy: null };
  }

  if (data.enabled !== true) {
    return { allowed: false, reason: "group_target_disabled", policy: null };
  }

  const muteUntil = parseFutureIsoDate(data.mute_until);
  if (muteUntil) {
    return { allowed: false, reason: "group_target_muted", policy: null };
  }

  const replyMode = normalizeGroupTargetReplyMode(data.reply_mode);
  if (replyMode === "off") {
    return { allowed: false, reason: "group_target_off", policy: null };
  }

  return {
    allowed: true,
    reason: null,
    policy: {
      groupTargetId: data.id,
      groupTargetName: data.display_name,
      groupReplyMode: replyMode,
      groupMentionMode: normalizeGroupTargetMentionMode(data.mention_mode),
      groupRequireApproval: data.require_approval === true,
      groupMaxRepliesPerHour: clampInteger(data.max_replies_per_hour, 0, 120, 6),
      groupMuteUntil: data.mute_until,
    },
  };
}

async function findPlatformSectorWhatsappAgent(client: SupabaseClient, sectorId: string) {
  const { data } = await client
    .from("agent_registry")
    .select("id, metadata")
    .eq("scope", "platform")
    .is("organization_id", null)
    .contains("metadata", { admin_whatsapp: true, agent_kind: "whatsapp", sector_id: sectorId })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<AgentRow>();

  return data ?? null;
}

async function findOrganizationWhatsappAgent(client: SupabaseClient, organizationId: string, agentId?: string | null) {
  if (agentId) {
    const { data } = await client
      .from("agent_registry")
      .select("id, metadata")
      .eq("id", agentId)
      .eq("scope", "organization")
      .eq("organization_id", organizationId)
      .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
      .maybeSingle<AgentRow>();

    if (data) {
      return data;
    }
  }

  const { data: clientAgent } = await client
    .from("agent_registry")
    .select("id, metadata")
    .eq("scope", "organization")
    .eq("organization_id", organizationId)
    .contains("metadata", { client_created: true, agent_kind: "whatsapp" })
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle<AgentRow>();

  if (clientAgent) {
    return clientAgent;
  }

  return null;
}

async function resolveWebhookBehaviorConfig(
  client: SupabaseClient,
  input: {
    organizationId: string;
    instanceMetadata: JsonRecord | null;
    agent: AgentRow;
    isPlatformWhatsapp: boolean;
  },
) {
  const instanceConfig = readRecord(input.instanceMetadata?.behavior_config);
  const agentConfig = readRecord(input.agent.metadata)?.whatsapp_behavior_config;

  if (instanceConfig) {
    return normalizeWhatsappBehaviorConfig(instanceConfig);
  }

  if (!input.isPlatformWhatsapp) {
    const globalConfig = await loadOrganizationGlobalBehaviorConfig(client, input.organizationId);
    return normalizeWhatsappBehaviorConfig(agentConfig ?? globalConfig);
  }

  return normalizeWhatsappBehaviorConfig(agentConfig);
}

async function loadOrganizationGlobalBehaviorConfig(client: SupabaseClient, organizationId: string) {
  const { data } = await client
    .from("whatsapp_behavior_settings")
    .select("metadata")
    .eq("organization_id", organizationId)
    .maybeSingle<{ metadata: JsonRecord | null }>();

  return readRecord(data?.metadata)?.whatsapp_behavior_config ?? null;
}

async function createIntelligenceEvent(
  client: SupabaseClient,
  input: {
    organizationId: string;
    leadId: string | null;
    conversationId: string;
    webhookEventId: string | null;
    agentRunId: string | null;
    title: string;
    summary: string | null;
    eventType: string;
  },
) {
  await client.from("intelligence_events").insert({
    scope: "organization",
    organization_id: input.organizationId,
    source_type: "whatsapp",
    source_id: input.conversationId,
    event_type: input.eventType,
    title: input.title,
    summary: preview(input.summary, 500),
    confidence: 0.75,
    tags: ["whatsapp", "uazapi", "lead"],
    payload: {
      leadId: input.leadId,
      conversationId: input.conversationId,
      webhookEventId: input.webhookEventId,
      agentRunId: input.agentRunId,
    },
  });
}

type MessageSnapshot = {
  providerMessageId: string | null;
  providerChatId: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  profileImageUrl: string | null;
  isGroupChat: boolean;
  fromMe: boolean | null;
  sentByApi: boolean | null;
  direction: "inbound" | "outbound" | "system" | "unknown";
  messageType: string | null;
  textContent: string | null;
  occurredAt: string;
  providerOccurredAt: string | null;
};

function extractMessageSnapshot(payload: JsonRecord): MessageSnapshot {
  const messageRecord = findMessageRecord(payload) ?? payload;
  const providerMessageId =
    findString(messageRecord, ["messageId", "message_id", "messageid", "id"])
    ?? findNestedString(messageRecord, ["id", "messageId"]);
  const fromMe = findBoolean(messageRecord, ["fromMe", "from_me"])
    ?? findNestedBoolean(messageRecord, ["fromMe", "from_me"]);
  const sentByApi = findBoolean(messageRecord, ["wasSentByApi", "sentByApi", "sent_by_api", "fromApi"])
    ?? findNestedBoolean(messageRecord, ["wasSentByApi", "sentByApi", "sent_by_api", "fromApi"]);
  const rawProviderChatId = resolveRawProviderChatId(messageRecord, fromMe, sentByApi)
    ?? findNestedString(messageRecord, ["remoteJid", "participant"]);
  // In a group (or channel, or status) the chat is the group itself: the sender's own number must never
  // replace it, or the message lands in the person's private conversation and the group rules never match.
  const sharedChatId = findSharedChatId(payload, messageRecord);
  const providerChatId = sharedChatId ?? resolveCanonicalProviderChatId(payload, messageRecord, rawProviderChatId, fromMe === true || sentByApi === true);
  const isGroupChat = isWhatsappGroupChatId(providerChatId)
    || findBoolean(messageRecord, ["isGroup", "is_group", "fromGroup", "from_group"])
    || findNestedBoolean(messageRecord, ["isGroup", "is_group", "fromGroup", "from_group"])
    || false;
  const textContent =
    leadOptOutButtonReply(messageRecord)
    ?? templateButtonReplyText(messageRecord)
    ?? readProviderMessageText(messageRecord)
    ?? readHumanMessageText(findNestedString(messageRecord, ["conversation", "text", "caption"]));
  const outbound = typeof fromMe === "boolean" ? fromMe : sentByApi === true ? true : null;
  const messageType = resolveMessageType(messageRecord);
  const occurredAt = parseOccurredAt(findUnknown(messageRecord, ["timestamp", "messageTimestamp", "date", "created", "createdAt"]));

  return {
    providerMessageId,
    providerChatId,
    phoneNumber: isGroupChat ? null : normalizePhone(providerChatId),
    // On outbound messages the sender is our own account: its profile name must never identify the contact.
    displayName: outbound === true ? null : findString(messageRecord, ["pushName", "senderName", "name", "notifyName", "profileName"]),
    profileImageUrl: readLeadProfileImageUrl(messageRecord) ?? readLeadProfileImageUrl(payload),
    isGroupChat,
    fromMe,
    sentByApi,
    direction: typeof outbound === "boolean" ? (outbound ? "outbound" : "inbound") : "unknown",
    messageType,
    textContent,
    occurredAt,
    providerOccurredAt: parseOccurredAt(findUnknown(messageRecord, ["timestamp", "messageTimestamp", "date", "created", "createdAt"]), "") || null,
  };
}

type MessageAuthorType = "lead" | "ai" | "human" | "system" | "unknown";

function buildConversationMessagePayload(payload: JsonRecord, message: MessageSnapshot) {
  const author = resolveWebhookMessageAuthor(message, payload);
  const origin = resolveWebhookMessageOrigin(message, payload, author);

  return {
    ...payload,
    author_type: author.type,
    author_label: author.label,
    author_source: author.source,
    origin_channel: "whatsapp",
    origin_confidence: origin.confidence,
    origin_device: origin.device,
    origin_source: origin.source,
    message_origin: origin,
    message_author: {
      ...author,
      from_me: message.fromMe,
      origin_source: origin.source,
      sent_by_api: message.sentByApi,
    },
    is_group_chat: message.isGroupChat,
    chat_kind: message.isGroupChat ? "group" : "direct",
  };
}

function resolveRawProviderChatId(messageRecord: JsonRecord, fromMe: boolean | null, sentByApi: boolean | null) {
  const directChatId = findString(messageRecord, ["chatid", "chatId", "chat_id", "remoteJid", "jid"]);
  const from = findString(messageRecord, ["from"]);
  const to = findString(messageRecord, ["to"]);
  const outbound = fromMe === true || sentByApi === true;

  if (outbound) {
    return to ?? directChatId ?? from;
  }

  if (fromMe === false || sentByApi === false) {
    return from ?? directChatId ?? to;
  }

  return directChatId ?? from ?? to;
}

function isOutboundSelfEcho(message: MessageSnapshot, instance: WhatsappInstanceRow) {
  if (message.direction !== "outbound" || message.isGroupChat) {
    return false;
  }

  const messagePhone = normalizePhone(message.phoneNumber ?? message.providerChatId);
  const instancePhone = normalizePhone(instance.phone_number);

  return Boolean(messagePhone && instancePhone && messagePhone === instancePhone);
}

function resolveCanonicalProviderChatId(
  payload: JsonRecord,
  messageRecord: JsonRecord,
  rawProviderChatId: string | null,
  isOutbound: boolean,
) {
  if (isCanonicalWhatsappChatId(rawProviderChatId)) {
    return rawProviderChatId;
  }

  const directCanonical = [
    findString(messageRecord, ["wa_chatid", "waChatId"]),
    findString(messageRecord, ["chat_pn", "chatPn"]),
    !isOutbound ? findString(messageRecord, ["sender_pn", "senderPn", "participant_pn", "participantPn"]) : null,
  ].find((candidate) => isCanonicalWhatsappChatId(candidate));

  if (directCanonical) {
    return directCanonical;
  }

  const matchingChat = findMatchingChatRecord(payload, rawProviderChatId);
  const chatCanonical = matchingChat
    ? [
        findString(matchingChat, ["wa_chatid", "waChatId", "chatid", "chatId"]),
        normalizePhoneToWhatsappChatId(findString(matchingChat, ["phone"])),
      ].find((candidate) => isCanonicalWhatsappChatId(candidate))
    : null;

  if (chatCanonical) {
    return chatCanonical;
  }

  return rawProviderChatId;
}

function findMatchingChatRecord(payload: JsonRecord, rawProviderChatId: string | null) {
  const candidates = [
    payload.chat,
    payload.Chat,
    ...(Array.isArray(payload.chats) ? payload.chats : []),
  ].filter(isRecord);

  if (!candidates.length) {
    return null;
  }

  if (!rawProviderChatId) {
    return candidates.length === 1 ? candidates[0] : null;
  }

  return candidates.find((chat) => {
    const ids = [
      findString(chat, ["wa_chatlid", "waChatLid", "chatlid", "chatLid"]),
      findString(chat, ["wa_chatid", "waChatId", "chatid", "chatId"]),
      normalizePhoneToWhatsappChatId(findString(chat, ["phone"])),
    ].filter(Boolean);

    return ids.includes(rawProviderChatId);
  }) ?? null;
}

function isCanonicalWhatsappChatId(value: string | null | undefined) {
  return typeof value === "string" && /@s\.whatsapp\.net$/i.test(value.trim());
}

function normalizePhoneToWhatsappChatId(value: string | null) {
  const phone = normalizePhone(value);

  return phone ? `${phone}@s.whatsapp.net` : null;
}

function resolveWebhookMessageAuthor(message: MessageSnapshot, payload: JsonRecord): {
  type: MessageAuthorType;
  label: string;
  source: string;
} {
  if (message.direction === "inbound") {
    return { type: "lead", label: "Lead", source: "whatsapp_lead" };
  }

  if (message.direction === "outbound") {
    if (isDashboardHumanReply(payload)) {
      const trackSource = findNestedString(payload, ["track_source", "trackSource"]);

      return {
        type: "human",
        label: "Humano",
        source: trackSource === "connectyhub_admin_human" ? "connectyhub_admin" : "connectyhub_dashboard",
      };
    }

    if (isApiAuthoredWhatsappMessage(message, payload)) {
      return { type: "ai", label: "Agente IA", source: "uazapi_api_echo" };
    }

    return { type: "human", label: "Humano", source: "connected_whatsapp" };
  }

  if (message.direction === "system") {
    return { type: "system", label: "Sistema", source: "webhook_system" };
  }

  return { type: "unknown", label: "Desconhecido", source: "webhook_unknown" };
}

function resolveWebhookMessageOrigin(
  message: MessageSnapshot,
  payload: JsonRecord,
  author: { type: MessageAuthorType; source: string },
): {
  channel: "whatsapp";
  confidence: "high" | "medium" | "low";
  device: string | null;
  source: string;
} {
  const explicitSource = findNestedString(payload, ["origin_source", "originSource"]);
  const explicitDevice = normalizeWhatsappOriginDevice(findNestedString(payload, [
    "origin_device",
    "originDevice",
    "device",
    "deviceType",
    "device_type",
    "platform",
    "client",
    "sourceDevice",
    "source_device",
  ]));

  if (explicitSource) {
    return {
      channel: "whatsapp",
      confidence: explicitSource.startsWith("connectyhub_") ? "high" : explicitDevice ? "medium" : "low",
      device: explicitDevice,
      source: explicitSource,
    };
  }

  if (message.direction === "inbound") {
    return {
      channel: "whatsapp",
      confidence: explicitDevice ? "medium" : "low",
      device: explicitDevice,
      source: "lead_whatsapp",
    };
  }

  if (message.direction === "outbound") {
    if (author.source === "connectyhub_dashboard" || author.source === "connectyhub_admin") {
      const source = author.source === "connectyhub_admin"
        ? "connectyhub_admin_human"
        : "connectyhub_dashboard_human";

      return {
        channel: "whatsapp",
        confidence: "high",
        device: null,
        source,
      };
    }

    if (author.type === "ai" || author.source === "uazapi_api_echo") {
      return {
        channel: "whatsapp",
        confidence: "high",
        device: null,
        source: "connectyhub_ai_whatsapp",
      };
    }

    const source = explicitDevice === "mobile"
      ? "connected_whatsapp_mobile"
      : explicitDevice === "web"
        ? "connected_whatsapp_web"
        : explicitDevice === "desktop"
          ? "connected_whatsapp_desktop"
          : "connected_whatsapp_external";

    return {
      channel: "whatsapp",
      confidence: explicitDevice ? "medium" : "low",
      device: explicitDevice,
      source,
    };
  }

  return {
    channel: "whatsapp",
    confidence: "low",
    device: explicitDevice,
    source: message.direction === "system" ? "whatsapp_system" : "whatsapp_unknown",
  };
}

function normalizeWhatsappOriginDevice(value: string | null) {
  const normalized = value?.trim().toLowerCase();

  if (!normalized) return null;
  if (["android", "ios", "iphone", "mobile", "phone", "celular"].some((item) => normalized.includes(item))) return "mobile";
  if (["web", "browser", "chrome", "firefox", "edge", "safari", "navegador"].some((item) => normalized.includes(item))) return "web";
  if (["desktop", "windows", "mac", "linux", "computer", "computador"].some((item) => normalized.includes(item))) return "desktop";

  return normalized.slice(0, 40);
}

function isHumanAuthoredWhatsappMessage(message: MessageSnapshot, payload: JsonRecord) {
  return message.direction === "outbound" && !isApiAuthoredWhatsappMessage(message, payload);
}

function isApiAuthoredWhatsappMessage(message: MessageSnapshot, payload: JsonRecord) {
  if (isDashboardHumanReply(payload)) {
    return false;
  }

  if (message.sentByApi === true) {
    return true;
  }

  const trackSource = findNestedString(payload, ["track_source", "trackSource"]);

  if (trackSource?.toLowerCase().includes("connectyhub")) {
    return true;
  }

  const trackId = findNestedString(payload, ["track_id", "trackId"]);

  if (trackId && /^(agent_text_|agent_audio_|lead_opt_out_|human_handoff_)/.test(trackId)) {
    return true;
  }

  const agentRunId = findNestedString(payload, ["agent_run_id", "agentRunId"]);

  if (agentRunId) {
    return true;
  }

  return false;
}

function isDashboardHumanReply(payload: JsonRecord) {
  const trackSource = findNestedString(payload, ["track_source", "trackSource"]);

  if (trackSource === "connectyhub_dashboard_human" || trackSource === "connectyhub_admin_human") {
    return true;
  }

  const trackId = findNestedString(payload, ["track_id", "trackId"]);

  if (trackId?.startsWith("dashboard_human_reply_") || trackId?.startsWith("admin_human_reply_")) {
    return true;
  }

  const authorSource = findNestedString(payload, ["author_source", "authorSource", "source"]);
  const authorType = findNestedString(payload, ["author_type", "authorType", "type"]);

  return (authorSource === "connectyhub_dashboard" || authorSource === "connectyhub_admin") && authorType === "human";
}

function buildLeadMetadata(
  baseMetadata: JsonRecord | null,
  input: {
    createdFrom: string | null;
    displayName: string | null;
    lastSource: string;
    profileImageUrl: string | null;
    providerChatId: string | null;
    providerMessageId: string | null;
  },
) {
  const displayName = normalizeLeadNameCandidate(input.displayName);
  const displayNameKind = classifyWhatsappLeadDisplayName(displayName);
  const metadata: JsonRecord = {
    ...(baseMetadata ?? {}),
    last_source: input.lastSource,
    ...(input.createdFrom ? { created_from: input.createdFrom } : {}),
    ...(displayName ? {
      last_display_name: displayName,
      whatsapp_display_name: displayName,
      whatsapp_display_name_kind: displayNameKind,
    } : {}),
    ...(displayName && isLikelyPersonalLeadName(displayName) ? {
      person_name: displayName,
      personal_name: displayName,
      name: displayName,
      lead_name: displayName,
    } : {}),
    ...(input.providerChatId ? { last_provider_chat_id: input.providerChatId } : {}),
    ...(input.providerMessageId ? { last_provider_message_id: input.providerMessageId } : {}),
  };

  return input.profileImageUrl
    ? mergeLeadProfileImageMetadata(metadata, {
        profileImageUrl: input.profileImageUrl,
        source: "webhook_payload",
        providerChatId: input.providerChatId,
      })
    : metadata;
}

function resolveMessageType(messageRecord: JsonRecord) {
  return findString(messageRecord, ["messageType", "mediaType", "kind"])
    ?? inferMessageTypeFromContent(messageRecord)
    ?? findString(messageRecord, ["type"])
    ?? "text";
}

function inferMessageTypeFromContent(messageRecord: JsonRecord) {
  const content = isRecord(messageRecord.content) ? messageRecord.content : readSerializedMediaRecord(messageRecord.content);
  const signature = normalizeMessageSignature(messageRecord);
  const mimeType = [
    findString(messageRecord, ["mimetype", "mimeType"]),
    content ? findString(content, ["mimetype", "mimeType"]) : null,
  ].filter(Boolean).join(" ").toLowerCase();

  if (
    findBoolean(content ?? {}, ["PTT", "ptt"])
    || mimeType.includes("audio")
    || isAudioSignature(signature)
  ) {
    return "AudioMessage";
  }

  if (mimeType.includes("image") || signature.includes("imagemessage") || signature.includes("image message")) {
    return "ImageMessage";
  }

  if (mimeType.includes("video") || signature.includes("videomessage") || signature.includes("video message")) {
    return "VideoMessage";
  }

  if (
    mimeType.includes("pdf")
    || mimeType.includes("document")
    || mimeType.includes("application/")
    || signature.includes("documentmessage")
    || signature.includes("document message")
  ) {
    return "DocumentMessage";
  }

  return null;
}

function isAudioSignature(signature: string) {
  return signature.includes("audio")
    || signature.includes("voice")
    || signature.includes("ptt")
    || signature.includes("opus")
    || signature.includes("ogg")
    || signature.includes("audiomessage")
    || signature.includes("audio message")
    || signature.includes("pttmessage")
    || signature.includes("ptt message");
}

function normalizeMessageSignature(value: unknown, depth = 0): string {
  if (depth > 3 || !value) {
    return "";
  }

  if (Array.isArray(value)) {
    return value.map((item) => normalizeMessageSignature(item, depth + 1)).join(" ");
  }

  if (!isRecord(value)) {
    return typeof value === "string" ? value.toLowerCase() : "";
  }

  const parts: string[] = [];

  for (const [key, item] of Object.entries(value)) {
    parts.push(key);

    if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      parts.push(String(item));
    } else if (depth < 2) {
      parts.push(normalizeMessageSignature(item, depth + 1));
    }
  }

  return parts.join(" ").toLowerCase();
}

function findMessageRecord(payload: JsonRecord) {
  const directCandidates = [
    payload.message,
    payload.msg,
    payload.data,
    payload.result,
    Array.isArray(payload.messages) ? payload.messages[0] : null,
  ];

  for (const candidate of directCandidates) {
    if (isRecord(candidate)) {
      return candidate;
    }
  }

  return null;
}

function extractProviderInstanceId(payload: JsonRecord, requestUrl: string) {
  try {
    const url = new URL(requestUrl);
    const fromUrl = url.searchParams.get("instanceId") ?? url.searchParams.get("instance_id") ?? url.searchParams.get("instance");

    if (fromUrl) {
      return fromUrl;
    }
  } catch {}

  const fromPayload = findString(payload, ["instanceId", "instance_id", "instanceid"]);

  if (fromPayload) {
    return fromPayload;
  }

  return findNestedString(payload, ["instanceId", "instance_id"]);
}

function extractEventType(payload: JsonRecord) {
  return findString(payload, ["event", "type", "eventType", "EventType"]) ?? "unknown";
}

/** Opted out at least 10 minutes before this message: a later message is a new conversation, not the same click. */
export function shouldReinstateLeadContact(metadata: unknown, occurredAt: string, graceMs = 10 * 60 * 1000) {
  const record = isRecord(metadata) ? metadata : {};
  const optOut = isRecord(record.opt_out) ? record.opt_out : {};
  if (record.whatsapp_opt_out !== true && typeof optOut.requested_at !== "string") return false;
  const requestedAt = typeof optOut.requested_at === "string" ? Date.parse(optOut.requested_at) : NaN;
  return Number.isFinite(requestedAt) && Date.parse(occurredAt) - requestedAt >= graceMs;
}

const providerSecretKeys = new Set(["token", "Token", "instanceToken", "instance_token", "admintoken", "adminToken"]);

/**
 * The provider sends the instance token inside every webhook. It authenticates the request and must never
 * be stored in the event log nor forwarded to customer webhooks.
 */
export function redactProviderSecrets<T>(payload: T): T {
  if (Array.isArray(payload)) return payload.map(redactProviderSecrets) as T;
  // The echo of a new password link: the message stays in the history, the one-time code does not.
  if (typeof payload === "string") return payload.replace(/(\/nova-senha\?c=)[A-Za-z0-9_%-]+/g, "$1[protegido]") as T;
  if (!isRecord(payload)) return payload;
  return Object.fromEntries(Object.entries(payload).filter(([key]) => !providerSecretKeys.has(key))
    .map(([key, value]) => [key, redactProviderSecrets(value)])) as T;
}

function normalizePayload(payload: unknown): JsonRecord {
  return isRecord(payload) ? payload : { value: payload };
}

function hashPayload(payload: JsonRecord) {
  return createHash("sha256").update(stableJson(payload)).digest("hex");
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableJson).join(",")}]`;
  }

  if (isRecord(value)) {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value);
}

function sanitizeHeaders(headers: Headers): JsonRecord {
  const safe: JsonRecord = {};

  headers.forEach((value, key) => {
    const normalized = key.toLowerCase();

    if (
      normalized.includes("secret") ||
      normalized.includes("token") ||
      normalized.includes("authorization") ||
      normalized.includes("cookie")
    ) {
      safe[key] = "__redacted__";
      return;
    }

    if (["user-agent", "x-forwarded-for", "x-vercel-ip-country", "x-uazapi-event"].includes(normalized)) {
      safe[key] = value.slice(0, 240);
    }
  });

  return safe;
}

function findString(record: JsonRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }

  return null;
}

function findNestedString(value: unknown, keys: string[], depth = 0): string | null {
  if (depth > 4) {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNestedString(item, keys, depth + 1);

      if (found) {
        return found;
      }
    }

    return null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const direct = findString(value, keys);

  if (direct) {
    return direct;
  }

  for (const nested of Object.values(value)) {
    const found = findNestedString(nested, keys, depth + 1);

    if (found) {
      return found;
    }
  }

  return null;
}

function findBoolean(record: JsonRecord, keys: string[]) {
  for (const key of keys) {
    const value = record[key];

    if (typeof value === "boolean") {
      return value;
    }

    if (typeof value === "string") {
      if (value.toLowerCase() === "true") return true;
      if (value.toLowerCase() === "false") return false;
    }
  }

  return null;
}

function findNestedBoolean(value: unknown, keys: string[], depth = 0): boolean | null {
  if (depth > 4) {
    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findNestedBoolean(item, keys, depth + 1);

      if (typeof found === "boolean") {
        return found;
      }
    }

    return null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const direct = findBoolean(value, keys);

  if (typeof direct === "boolean") {
    return direct;
  }

  for (const nested of Object.values(value)) {
    const found = findNestedBoolean(nested, keys, depth + 1);

    if (typeof found === "boolean") {
      return found;
    }
  }

  return null;
}

function findUnknown(record: JsonRecord, keys: string[]) {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }

  return null;
}

function parseOccurredAt(value: unknown, fallback = new Date().toISOString()) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value < 10_000_000_000 ? value * 1000 : value).toISOString();
  }

  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);

    if (Number.isFinite(numeric)) {
      return new Date(numeric < 10_000_000_000 ? numeric * 1000 : numeric).toISOString();
    }

    const parsed = new Date(value);

    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  return fallback;
}

function normalizePhone(value: string | null) {
  if (!value) {
    return null;
  }

  const digits = value.replace(/\D/g, "");

  return digits.length >= 8 ? digits : null;
}

function normalizeGroupJid(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (isWhatsappGroupChatId(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^\d-]/g, "");
  return digits ? `${digits}@g.us` : null;
}

function isWhatsappGroupChatId(value: string | null | undefined) {
  return typeof value === "string" && /@g\.us(?:$|[^\w.-])/i.test(value.trim());
}

function normalizeGroupTargetReplyMode(value: unknown): WhatsappGroupTargetPolicy["groupReplyMode"] | "off" {
  if (value === "off" || value === "all" || value === "mentions" || value === "admins" || value === "observer") {
    return value;
  }
  return "mentions";
}

function normalizeGroupTargetMentionMode(value: unknown): WhatsappGroupTargetPolicy["groupMentionMode"] {
  if (value === "none" || value === "author" || value === "all") return value;
  return "none";
}

function parseFutureIsoDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.getTime() > Date.now() ? date : null;
}

function clampInteger(value: number | null | undefined, min: number, max: number, fallback: number) {
  const number = Number.isFinite(value) ? Math.round(value as number) : fallback;
  return Math.min(max, Math.max(min, number));
}

function isMissingWhatsappChannelTargetsTable(error: unknown) {
  const record = readRecord(error);
  const code = asString(record?.code);
  const message = asString(record?.message)?.toLowerCase() ?? "";
  return code === "42P01" || message.includes("whatsapp_channel_targets");
}

function preview(value: string | null | undefined, maxLength: number) {
  const cleaned = value?.replace(/\s+/g, " ").trim() ?? "";

  if (!cleaned) {
    return null;
  }

  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 3)}...` : cleaned;
}

function asString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readRecord(value: unknown): JsonRecord | null {
  return isRecord(value) ? value : null;
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isStatusBroadcastChat(chatId: string | null | undefined) {
  return typeof chatId === "string" && chatId.startsWith("status@broadcast");
}

function extractStatusChatId(payload: unknown) {
  const message = isRecord(payload) && isRecord(payload.message) ? payload.message : null;
  return message && typeof message.chatid === "string" ? message.chatid : null;
}

function isSharedChatId(value: string | null | undefined): value is string {
  return typeof value === "string" && (value.endsWith("@g.us") || value.endsWith("@newsletter") || value.startsWith("status@broadcast"));
}

function findSharedChatId(payload: JsonRecord, messageRecord: JsonRecord) {
  const chat = isRecord(payload.chat) ? payload.chat : null;
  return [
    findString(messageRecord, ["chatid", "chatId", "chat_id", "remoteJid"]),
    chat ? findString(chat, ["wa_chatid", "waChatId"]) : null,
  ].find(isSharedChatId) ?? null;
}

function readGroupMessageSender(payload: unknown) {
  const message = isRecord(payload) && isRecord(payload.message) ? payload.message : null;
  const value = message && typeof message.sender_pn === "string" ? message.sender_pn : null;
  return value && value.endsWith("@s.whatsapp.net") ? value : null;
}

/** The private lead and conversation of a person (e.g. a group participant the agent calls in private). */
export async function ensureDirectLeadConversation(client: SupabaseClient, input: {
  organizationId: string; whatsappInstanceId: string; phone: string; displayName: string | null; summary: string;
}) {
  const now = new Date().toISOString();
  const providerChatId = `${input.phone}@s.whatsapp.net`;
  const lead = await ensureLead(client, {
    organizationId: input.organizationId, phoneNumber: input.phone, displayName: input.displayName, messageDirection: "outbound",
    lastEventSummary: input.summary, lastMessageAt: now, profileImageUrl: null, providerChatId, providerMessageId: null,
  });
  const conversation = await ensureConversation(client, {
    organizationId: input.organizationId, leadId: lead.id, whatsappInstanceId: input.whatsappInstanceId, providerChatId,
    isGroupChat: false, lastMessagePreview: input.summary, lastMessageAt: now,
  });
  return { lead, conversation };
}
