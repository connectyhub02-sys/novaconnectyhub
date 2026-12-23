import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareAgendaTools } from "@/lib/automations/agenda-agent";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import { appointmentTools } from "@/lib/voice-pilot/appointments";

export async function sessionFor(
  db: SupabaseClient,
  org: string,
  instanceId: string,
  number: string,
  live: () => boolean,
  write: boolean,
) {
  const { data: lead } = await db
    .from("leads")
    .select("id,display_name")
    .eq("organization_id", org)
    .eq("phone_number", number)
    .eq("channel", "whatsapp")
    .single();
  if (!lead) throw Error("Lead da chamada indisponível");
  const { data: chat } = await db
    .from("conversations")
    .select("id")
    .eq("organization_id", org)
    .eq("whatsapp_instance_id", instanceId)
    .eq("lead_id", lead.id)
    .eq("channel", "whatsapp")
    .order("last_message_at", { ascending: false })
    .limit(1)
    .single();
  const { data: line } = await db
    .from("whatsapp_instances")
    .select("metadata")
    .eq("id", instanceId)
    .eq("organization_id", org)
    .single();
  if (!chat || !line?.metadata?.agent_id)
    throw Error("Atendimento da chamada indisponível");
  const assertCurrent = async () => {
    if (!live() || (await isConversationPausedForHuman(db, chat.id)) || !live())
      throw Error("Atendimento encerrado");
  };
  const session = await prepareAgendaTools({
    client: db,
    organizationId: org,
    agentId: line.metadata.agent_id,
    leadName: lead.display_name,
    conversationId: chat.id,
    leadId: lead.id,
    runId: crypto.randomUUID(),
    assertCurrent,
  });
  if (!session.enabled) throw Error("Agenda não habilitada para este agente");
  const ctx = appointmentTools(session, write, live, async () => {
    const booking = session.outcome.bookingId;
    if (!booking) return { envio: "Não confirmado" };
    const { data } = await db
      .from("customer_agenda_notices")
      .select("kind")
      .eq("organization_id", org)
      .eq("booking_id", booking)
      .eq("audience", "lead")
      .in("kind", ["invite", "meet"])
      .eq("status", "sent")
      .limit(10);
    return {
      envio: data?.some((row) => row.kind === "meet")
        ? "Envio do link do Meet registrado. Não confirme leitura."
        : data?.some((row) => row.kind === "invite")
          ? "Convite enviado. Não confirme o envio do link ou a leitura."
          : "O sistema ainda não confirmou o envio do convite ou do link.",
    };
  });
  return { ...ctx, context: session.context };
}
