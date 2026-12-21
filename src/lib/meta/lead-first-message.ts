import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fillLeadText, leadPhone, readLeadMessage } from "./lead-message-model";
import { officialConnection, sendOfficialMessage } from "./whatsapp-cloud";
import { queueWhatsappSimpleCampaign, resolveClientWhatsappOperationalContext } from "@/lib/whatsapp/channel-operations";

const uuidFrom = (value: string) => { const h = createHash("sha256").update(value).digest("hex"); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`; };

/**
 * First WhatsApp message to a lead just imported from an instant form, when the owner turned it on. One row per
 * delivery in meta_lead_messages makes it happen at most once; any problem is recorded and never undoes the import.
 */
export async function sendLeadFirstMessage(client: SupabaseClient, input: { organizationId: string; deliveryId: string; leadId: string | null; formId: string; name: string; phone: string | null }) {
  const row = await client.from("meta_ad_settings").select("lead_message").eq("organization_id", input.organizationId).maybeSingle();
  const settings = readLeadMessage(row.data?.lead_message);
  if (!settings.enabled || settings.consentNote.length < 10 || (settings.forms.length && !settings.forms.includes(input.formId))) return { status: "off" as const };
  const claim = await client.from("meta_lead_messages").insert({ organization_id: input.organizationId, delivery_id: input.deliveryId, lead_id: input.leadId, channel: settings.channel, status: "queued" }).select("id").maybeSingle();
  if (claim.error || !claim.data) return { status: "already" as const };
  const finish = (status: "sent" | "skipped" | "failed", detail: string | null) =>
    client.from("meta_lead_messages").update({ status, detail: detail?.slice(0, 400) ?? null }).eq("id", claim.data!.id);
  const phone = leadPhone(input.phone);
  if (!phone) { await finish("skipped", "O lead não informou um celular válido."); return { status: "skipped" as const }; }
  try {
    const org = await client.from("organizations").select("name").eq("id", input.organizationId).maybeSingle();
    const values = { name: input.name, company: String(org.data?.name ?? "") };
    if (settings.channel === "official") {
      const connection = await officialConnection(client, input.organizationId);
      if (!connection) throw Error("Nenhum número oficial conectado.");
      await sendOfficialMessage(client, connection, null, { phone, requestKey: uuidFrom(`lead-first:${input.deliveryId}`), type: "template", templateName: settings.templateName, language: settings.language,
        parameters: settings.parameters.map(p => fillLeadText(p, values)), consent: true, consentNote: `Formulário de cadastro da Meta: ${settings.consentNote}` });
    } else {
      const context = await resolveClientWhatsappOperationalContext(client, input.organizationId);
      await queueWhatsappSimpleCampaign(client, context, { title: `Primeira mensagem · ${values.name.slice(0, 60) || "lead"}`, text: fillLeadText(settings.text, values), numbers: [phone] });
    }
    await finish("sent", null);
    return { status: "sent" as const };
  } catch (e) {
    await finish("failed", e instanceof Error ? e.message : "Falha no envio.");
    return { status: "failed" as const };
  }
}

export async function listLeadMessages(client: SupabaseClient, organizationId: string) {
  const rows = await client.from("meta_lead_messages").select("id,lead_id,channel,status,detail,created_at").eq("organization_id", organizationId).order("created_at", { ascending: false }).limit(30);
  if (rows.error) throw Error("Não foi possível carregar os envios.");
  return rows.data ?? [];
}
