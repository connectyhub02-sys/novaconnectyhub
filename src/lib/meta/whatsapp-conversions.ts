import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { cloudRequest, MetaCloudError, officialConnection, officialSettings, type OfficialConnection } from "./whatsapp-cloud";
import { officialPhone } from "./whatsapp-policy";
import {
  buildWhatsAppConversionEvent,
  pickAttributedClick,
  readAdReferral,
  whatsappConversionPartnerAgent,
  whatsappPhoneHash,
  type WhatsAppConversionInput,
} from "./whatsapp-conversion-policy";

/** Permission Meta requires, on the company's token, to create the dataset and send events. */
export const whatsappEventsPermission = "whatsapp_business_manage_events";

export class WhatsAppConversionError extends Error {
  constructor(public code: string, message: string, public status = 409) { super(message); }
}

/** Stores the Click-to-WhatsApp click of an inbound message. Never blocks message intake. */
export async function recordWhatsAppAdClick(client: SupabaseClient, input: { organizationId: string; phoneNumberId: string; phone: string; message: unknown; receivedAt: string }) {
  const referral = readAdReferral(input.message);
  if (!referral) return;
  const saved = await client.from("meta_whatsapp_ad_clicks").upsert({
    organization_id: input.organizationId,
    phone_number_id: input.phoneNumberId,
    phone: input.phone,
    ...referral,
    clicked_at: input.receivedAt,
  }, { onConflict: "phone_number_id,ctwa_clid", ignoreDuplicates: true });
  if (saved.error) console.error("whatsapp_ad_click_not_saved", { phoneNumberId: input.phoneNumberId, message: saved.error.message });
}

function requireEventsPermission(connection: OfficialConnection) {
  if (!(connection.permissions ?? []).includes(whatsappEventsPermission)) {
    throw new WhatsAppConversionError("authorization_missing", "A conexão do WhatsApp não inclui a permissão de eventos de conversão. Reconecte o número em Chat Meta e autorize a medição.");
  }
}

/** Turns measurement on (creating or reusing the WABA dataset at Meta) or off for a company number. */
export async function setWhatsAppConversions(client: SupabaseClient, input: { organizationId: string; phoneNumberId: string; enabled: boolean; actorId: string | null }) {
  const connection = await officialConnection(client, input.organizationId, input.phoneNumberId);
  if (!connection) throw new WhatsAppConversionError("connection_not_found", "Número oficial não conectado a esta empresa.", 404);
  let datasetId: string | null = null;
  if (input.enabled) {
    requireEventsPermission(connection);
    // POST returns the existing dataset when the WABA already has one.
    const created = await cloudRequest<{ id?: string }>(await officialSettings(client), decryptCredentialValue(connection.encrypted_token), `${connection.waba_id}/dataset`, {});
    if (typeof created.id !== "string" || !/^\d{5,30}$/.test(created.id)) throw new WhatsAppConversionError("dataset_unavailable", "A Meta não devolveu o conjunto de dados de medição.", 502);
    datasetId = created.id;
  }
  const saved = await client.from("meta_whatsapp_datasets").upsert({
    organization_id: input.organizationId,
    waba_id: connection.waba_id,
    ...(datasetId ? { dataset_id: datasetId } : {}),
    enabled: input.enabled,
    updated_by: input.actorId,
    updated_at: new Date().toISOString(),
  });
  if (saved.error) throw new Error("Não foi possível salvar a medição do WhatsApp.");
  if (!input.enabled) {
    await client.from("meta_whatsapp_conversion_events").update({ status: "cancelled", error_message: "Medição desligada pela empresa." })
      .eq("organization_id", input.organizationId).eq("waba_id", connection.waba_id).in("status", ["pending", "failed"]);
  }
  return { waba_id: connection.waba_id, dataset_id: datasetId, enabled: input.enabled };
}

/**
 * Queues one conversion for a WhatsApp contact. Replaying the same event_id returns the stored event
 * instead of creating another: Meta does not deduplicate business messaging events.
 */
export async function queueWhatsAppConversion(client: SupabaseClient, input: WhatsAppConversionInput & {
  organizationId: string; phoneNumberId: string; phone: string; source: "api" | "panel" | "order"; apiClientId?: string | null;
}) {
  const connection = await officialConnection(client, input.organizationId, input.phoneNumberId);
  if (!connection) throw new WhatsAppConversionError("connection_not_found", "Número oficial não conectado a esta empresa.", 404);
  const dataset = await client.from("meta_whatsapp_datasets").select("enabled,dataset_id").eq("waba_id", connection.waba_id).eq("organization_id", input.organizationId).maybeSingle();
  if (dataset.error) throw new Error("Não foi possível consultar a medição.");
  if (!dataset.data?.enabled || !dataset.data.dataset_id) {
    throw new WhatsAppConversionError("measurement_disabled", "A medição de conversões do WhatsApp está desligada para este número. Ative em Chat Meta › Medição.");
  }
  let phone: string;
  try { phone = officialPhone(input.phone); } catch { throw new WhatsAppConversionError("invalid_phone", "Telefone inválido. Use o formato internacional, por exemplo +5511999990000.", 400); }

  const clicks = await client.from("meta_whatsapp_ad_clicks").select("ctwa_clid,clicked_at")
    .eq("organization_id", input.organizationId).eq("phone_number_id", connection.phone_number_id).eq("phone", phone)
    .order("clicked_at", { ascending: false }).limit(20);
  if (clicks.error) throw new Error("Não foi possível consultar os cliques de anúncio.");
  const click = pickAttributedClick(clicks.data ?? [], input.eventTime);

  const row = {
    organization_id: input.organizationId,
    waba_id: connection.waba_id,
    phone_number_id: connection.phone_number_id,
    event_name: input.eventName,
    event_id: input.eventId,
    event_time: input.eventTime,
    ctwa_clid: click?.ctwa_clid ?? null,
    phone_hash: click ? null : whatsappPhoneHash(phone),
    custom_data: input.customData,
    source: input.source,
    api_client_id: input.apiClientId ?? null,
  };
  const inserted = await client.from("meta_whatsapp_conversion_events")
    .upsert(row, { onConflict: "organization_id,waba_id,event_name,event_id", ignoreDuplicates: true })
    .select("id,status,created_at");
  if (inserted.error) throw new Error("Não foi possível registrar o evento.");
  const created = inserted.data?.[0];
  if (created) return { id: created.id, status: created.status, attribution: click ? "ad_click" : "phone", replay: false };
  const existing = await client.from("meta_whatsapp_conversion_events").select("id,status,ctwa_clid,event_time,custom_data")
    .eq("organization_id", input.organizationId).eq("waba_id", connection.waba_id).eq("event_name", input.eventName).eq("event_id", input.eventId).single();
  if (existing.error) throw new Error("Não foi possível consultar o evento existente.");
  return { id: existing.data.id, status: existing.data.status, attribution: existing.data.ctwa_clid ? "ad_click" : "phone", replay: true };
}

/** Sends due conversions. Runs from the scheduler; each event is claimed before sending. */
export async function processWhatsAppConversions(client: SupabaseClient) {
  const jobs = await client.from("meta_whatsapp_conversion_events").select("*").in("status", ["pending", "failed", "sending"])
    .lt("attempts", 5).lte("next_attempt_at", new Date().toISOString()).order("created_at").limit(40);
  if (jobs.error) throw new Error("Falha ao consultar a fila de conversões do WhatsApp.");
  let sent = 0, failed = 0, cancelled = 0;
  const settings = jobs.data?.length ? await officialSettings(client) : null;
  for (const job of jobs.data ?? []) {
    const claimed = await client.from("meta_whatsapp_conversion_events")
      .update({ status: "sending", attempts: job.attempts + 1, next_attempt_at: new Date(Date.now() + 120_000).toISOString() })
      .eq("id", job.id).eq("attempts", job.attempts).eq("status", job.status).select("id").maybeSingle();
    if (claimed.error || !claimed.data) continue;
    try {
      const [dataset, connection] = await Promise.all([
        client.from("meta_whatsapp_datasets").select("enabled,dataset_id").eq("waba_id", job.waba_id).eq("organization_id", job.organization_id).maybeSingle(),
        officialConnection(client, job.organization_id, job.phone_number_id),
      ]);
      if (dataset.error) throw new Error("Falha ao consultar a medição.");
      if (!dataset.data?.enabled || !dataset.data.dataset_id || !connection || connection.waba_id !== job.waba_id
        || !(connection.permissions ?? []).includes(whatsappEventsPermission)) {
        await client.from("meta_whatsapp_conversion_events").update({ status: "cancelled", error_message: "Medição, conexão ou permissão não vigente." }).eq("id", job.id);
        cancelled++;
        continue;
      }
      const result = await cloudRequest<{ events_received?: number; fbtrace_id?: string }>(settings!, decryptCredentialValue(connection.encrypted_token),
        `${dataset.data.dataset_id}/events`, { data: [buildWhatsAppConversionEvent(job)], partner_agent: whatsappConversionPartnerAgent });
      if (result.events_received !== 1) throw new Error("A Meta não confirmou o recebimento do evento.");
      // The identifiers served their purpose: keep only the receipt.
      const saved = await client.from("meta_whatsapp_conversion_events").update({
        status: "sent", sent_at: new Date().toISOString(), error_message: null, ctwa_clid: null, phone_hash: null,
        receipt: { events_received: result.events_received, fbtrace_id: result.fbtrace_id ?? null, attribution: job.ctwa_clid ? "ad_click" : "phone" },
      }).eq("id", job.id);
      if (saved.error) {
        // Meta already counted it: never put it back in the queue, or the conversion doubles.
        console.error("whatsapp_conversion_receipt_not_saved", { id: job.id, message: saved.error.message });
        await client.from("meta_whatsapp_conversion_events").update({ status: "sent", attempts: 5 }).eq("id", job.id);
      }
      sent++;
    } catch (error) {
      failed++;
      if (error instanceof MetaCloudError && error.uncertain) {
        await client.from("meta_whatsapp_conversion_events").update({
          status: "failed", attempts: 5,
          error_message: "Resultado incerto na Meta; não reenviado automaticamente para não duplicar a conversão.",
        }).eq("id", job.id);
        continue;
      }
      await client.from("meta_whatsapp_conversion_events").update({
        status: "failed",
        error_message: error instanceof Error ? error.message.slice(0, 300) : "Falha de entrega.",
        next_attempt_at: new Date(Date.now() + Math.pow(2, job.attempts) * 60_000).toISOString(),
      }).eq("id", job.id);
    }
  }
  const purged = await client.rpc("purge_meta_whatsapp_ad_clicks");
  return { sent, failed, cancelled, purgedClicks: purged.data ?? 0 };
}
