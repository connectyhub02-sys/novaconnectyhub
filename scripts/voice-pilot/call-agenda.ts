import type { SupabaseClient } from "@supabase/supabase-js";
import { prepareAgendaTools } from "@/lib/automations/agenda-agent";
import { appointmentTools } from "@/lib/voice-pilot/appointments";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import { resolveLeadPersonalName } from "@/lib/whatsapp/lead-names";

/** A agenda da empresa dentro de uma ligação, presa a um contato e a uma conversa. null: a empresa não marca por este agente. */
export async function callAgenda(db: SupabaseClient, input: { org: string; agent: string; lead: string; chat: string; run: string; live: () => boolean }) {
  const { data: lead } = await db.from("leads").select("display_name,metadata").match({ organization_id: input.org, id: input.lead }).maybeSingle();
  if (!lead) return null;
  const session = await prepareAgendaTools({
    client: db, organizationId: input.org, agentId: input.agent, conversationId: input.chat, leadId: input.lead, runId: input.run, voice: true,
    leadName: resolveLeadPersonalName({ displayName: lead.display_name, metadata: lead.metadata }),
    assertCurrent: async () => {
      if (!input.live() || (await isConversationPausedForHuman(db, input.chat))) throw Error("Atendimento encerrado");
    },
  });
  if (!session.enabled) return null;
  // O convite com data, link e botões sai pelo sistema, na conversa do WhatsApp, em até alguns minutos.
  return { ...appointmentTools(session, true, input.live, async () => ({ envio: "Os detalhes chegam pelo WhatsApp em alguns minutos." })), context: session.context };
}
