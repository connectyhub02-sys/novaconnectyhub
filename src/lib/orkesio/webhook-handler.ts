import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { inngest } from "@/lib/inngest/client";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { whatsappReconnectCatchupEventName } from "@/lib/whatsapp/reconnect-catchup-event";
import {
  needsDeliveryCheck,
  readOrkesioEnvelope,
  readOrkesioFailures,
  readOrkesioInboxStatus,
  readOrkesioMessage,
  readOrkesioReferral,
  type OrkesioAdReferral,
  type OrkesioInboxStatus,
} from "./webhook-events";
import { verifyStandardWebhook } from "./webhook-signature";

export const orkesioMessageCheckEventName = "connectyhub/orkesio.message.check";

export type OrkesioMessageCheckData = {
  whatsappInstanceId: string;
  organizationId: string;
  providerInstanceId: string | null;
  messageId: string;
  phone: string | null;
  sentAt: string | null;
  referral: OrkesioAdReferral | null;
};

type WebhookRow = {
  whatsapp_instance_id: string;
  organization_id: string;
  secret_encrypted: string;
  signature_failures: number;
};

type InstanceRow = { id: string; organization_id: string; provider_instance_id: string | null; metadata: Record<string, unknown> | null };

export type OrkesioWebhookResult =
  | { status: 200; body: { ok: true; duplicate?: boolean; event?: string } }
  | { status: 400 | 401 | 404; body: { ok: false; error: string } };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleOrkesioWebhook(client: SupabaseClient, input: {
  instanceId: string;
  rawBody: string;
  headers: Headers;
}): Promise<OrkesioWebhookResult> {
  if (!uuid.test(input.instanceId)) return { status: 404, body: { ok: false, error: "Webhook desconhecido." } };
  const { data: hook } = await client
    .from("orkesio_webhooks")
    .select("whatsapp_instance_id, organization_id, secret_encrypted, signature_failures")
    .eq("whatsapp_instance_id", input.instanceId)
    .maybeSingle<WebhookRow>();
  if (!hook) return { status: 404, body: { ok: false, error: "Webhook desconhecido." } };

  let secret: string;
  try {
    secret = decryptCredentialValue(hook.secret_encrypted);
  } catch {
    return { status: 401, body: { ok: false, error: "Assinatura indisponível." } };
  }
  const check = verifyStandardWebhook({
    secret,
    id: input.headers.get("webhook-id"),
    timestamp: input.headers.get("webhook-timestamp"),
    signature: input.headers.get("webhook-signature"),
    body: input.rawBody,
  });
  if (!check.ok) {
    await client.from("orkesio_webhooks")
      .update({ signature_failures: hook.signature_failures + 1, last_signature_failure_at: new Date().toISOString() })
      .eq("whatsapp_instance_id", hook.whatsapp_instance_id);
    return { status: 401, body: { ok: false, error: "Assinatura inválida." } };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.rawBody);
  } catch {
    return { status: 400, body: { ok: false, error: "JSON inválido." } };
  }
  const envelope = readOrkesioEnvelope(parsed);
  if (!envelope) return { status: 400, body: { ok: false, error: "Evento sem id ou tipo." } };

  const { data: instance } = await client
    .from("whatsapp_instances")
    .select("id, organization_id, provider_instance_id, metadata")
    .eq("id", hook.whatsapp_instance_id)
    .maybeSingle<InstanceRow>();
  if (!instance) return { status: 404, body: { ok: false, error: "Número não encontrado." } };
  if (envelope.inboxId && instance.provider_instance_id && envelope.inboxId !== instance.provider_instance_id) {
    return { status: 401, body: { ok: false, error: "Evento de outro número." } };
  }

  const { data: isNew } = await client.rpc("record_orkesio_webhook_event", {
    p_event_id: envelope.id,
    p_instance: instance.id,
    p_type: envelope.type,
  });
  if (isNew === false) return { status: 200, body: { ok: true, duplicate: true, event: envelope.type } };

  if (envelope.type === "message.received" || envelope.type === "message.sent") {
    const message = readOrkesioMessage(envelope.data);
    const referral = envelope.type === "message.received" ? readOrkesioReferral(envelope.data) : null;
    if (message && !message.isGroup && (needsDeliveryCheck(message, envelope.type) || referral)) {
      const data: OrkesioMessageCheckData = {
        whatsappInstanceId: instance.id,
        organizationId: instance.organization_id,
        providerInstanceId: instance.provider_instance_id,
        messageId: message.messageId,
        phone: message.phone,
        sentAt: message.sentAt ?? envelope.createdAt,
        referral,
      };
      await inngest.send({ id: `orkesio-check-${envelope.id}`, name: orkesioMessageCheckEventName, data });
    }
  }

  const failures = readOrkesioFailures(envelope.type, envelope.data);
  if (failures.length) await markFailedMessages(client, instance.id, failures, envelope.createdAt);

  if (envelope.type === "inbox.status") {
    const status = readOrkesioInboxStatus(envelope.data, envelope.createdAt);
    if (status) await saveInboxStatus(client, instance, status);
  }

  return { status: 200, body: { ok: true, event: envelope.type } };
}

async function markFailedMessages(client: SupabaseClient, instanceId: string, failures: ReturnType<typeof readOrkesioFailures>, at: string | null) {
  for (const failure of failures.slice(0, 50)) {
    const { data } = await client
      .from("conversation_messages")
      .select("id, payload")
      .eq("whatsapp_instance_id", instanceId)
      .eq("provider_message_id", failure.messageId)
      .maybeSingle<{ id: string; payload: Record<string, unknown> | null }>();
    if (!data) continue;
    await client.from("conversation_messages").update({
      payload: {
        ...(data.payload ?? {}),
        delivery_failed: { error: failure.error, message: failure.message, at: at ?? new Date().toISOString(), source: "orkesio" },
      },
    }).eq("id", data.id);
  }
}

/** Keeps the provider's own view of the number (including ban reason and deadline) on the instance. */
export async function saveInboxStatus(client: SupabaseClient, instance: InstanceRow, status: OrkesioInboxStatus) {
  const metadata = instance.metadata ?? {};
  const previous = metadata.orkesio_inbox_status as OrkesioInboxStatus | undefined;
  await client.from("whatsapp_instances").update({
    metadata: { ...metadata, orkesio_inbox_status: status },
  }).eq("id", instance.id);
  return { previous: previous ?? null, current: status };
}

/** After the legacy webhook had time to deliver: recover the conversation if the message never arrived. */
export async function runOrkesioMessageCheck(client: SupabaseClient, data: OrkesioMessageCheckData) {
  if (data.referral && data.phone) await saveLeadAdReferral(client, data.organizationId, data.phone, data.referral, data.sentAt);
  const { data: found } = await client
    .from("conversation_messages")
    .select("id")
    .eq("whatsapp_instance_id", data.whatsappInstanceId)
    .eq("provider_message_id", data.messageId)
    .limit(1)
    .maybeSingle<{ id: string }>();
  if (found) return { status: "delivered" as const };
  const sentMs = data.sentAt ? Date.parse(data.sentAt) : Date.now();
  const windowStart = new Date((Number.isFinite(sentMs) ? sentMs : Date.now()) - 3 * 60 * 1000).toISOString();
  const bucket = Math.floor(Date.now() / (2 * 60 * 1000));
  await inngest.send({
    id: `orkesio-catchup-${data.whatsappInstanceId}-${bucket}`,
    name: whatsappReconnectCatchupEventName,
    data: {
      whatsappInstanceId: data.whatsappInstanceId,
      organizationId: data.organizationId,
      providerInstanceId: data.providerInstanceId,
      previousStatus: "connected",
      disconnectedAt: windowStart,
      connectedAt: new Date().toISOString(),
    },
  });
  return { status: "recovering" as const };
}

/** First ad keeps the credit (first touch); the latest ad is kept beside it. */
export async function saveLeadAdReferral(client: SupabaseClient, organizationId: string, phone: string, referral: OrkesioAdReferral, at: string | null) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return;
  const { data: lead } = await client
    .from("leads")
    .select("id, metadata")
    .eq("organization_id", organizationId)
    .eq("channel", "whatsapp")
    .eq("phone_number", digits)
    .maybeSingle<{ id: string; metadata: Record<string, unknown> | null }>();
  if (!lead) return;
  const entry = { ...referral, at: at ?? new Date().toISOString() };
  const metadata = lead.metadata ?? {};
  await client.from("leads").update({
    metadata: { ...metadata, ad_referral: metadata.ad_referral ?? entry, last_ad_referral: entry },
  }).eq("id", lead.id);
}
