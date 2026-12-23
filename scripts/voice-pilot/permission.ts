import type { SupabaseClient } from "@supabase/supabase-js";
import { dispatchAgendaNotifications } from "@/lib/automations/agenda-notifications";
import { isConversationPausedForHuman } from "@/lib/whatsapp/human-intervention";
import {
  readinessQuestion,
  readinessWindow,
  explicitVoiceReply,
} from "@/lib/voice-pilot/readiness";
import {readVoiceControl,allowOutbound} from "@/lib/voice-pilot/line-control";
import { isVoiceService, callBrief } from "@/lib/voice-pilot/brief";
import type { Speaker } from "@/lib/voice-pilot/spoken-agent";
import { applyActivityQualification } from "@/lib/whatsapp/activity-setup";
import {
  normalizeAgentPromptBuilderConfig,
  promptBuilderMetadataKey,
} from "@/lib/whatsapp/agent-prompt-templates";
import {
  leadQualificationConfigKey,
  normalizeLeadQualificationConfig,
} from "@/lib/leads/qualification";
import { prepareLeadContact } from "@/lib/automations/lead-contact-preferences";
import { getContractAccess } from "@/lib/billing/contract-access";
// The WhatsApp playbook may contain shorthand that a voice engine would spell out.
export function spokenQuestion(question: string) {
  return question
    .replace(/\bvcs\b/gi, "vocês")
    .replace(/\bvc\b/gi, "você")
    .replace(/\bja\b/gi, "já")
    .replace(/\bservico\b/gi, "serviço")
    .replace(/\bproprio\b/gi, "próprio")
    .replace(/\bcomecar\b/gi, "começar")
    .replace(/\bcomissao\b/gi, "comissão")
    .replace(/\bnumero\b/gi, "número")
    .replace(/\bduvida\b/gi, "dúvida")
    .replace(/\bdemonstracao\b/gi, "demonstração")
    .replace(/produto\/serviço/gi, "produto ou serviço");
}
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Only the already authorized internal executor can arm one scheduled call.
 * No array of numbers, simulated consent, CRM flag or campaign click is accepted here. */
export async function requestPermission(
  db: SupabaseClient,
  org: string,
  line: string,
  number: string,
  id: string | undefined,
  guard: ((version:number,service:string)=>boolean) | undefined,
  who: Speaker,
): Promise<{
  brief: ReturnType<typeof callBrief>;
  claim: () => Promise<void>;
  stillConfirmed:(session?:string)=>Promise<boolean>;
}> {
  if (!id || !/^[a-f0-9-]{36}$/i.test(id))
    throw Error("Informe a reserva de ligação da Agenda.");
  const owner = { organization_id: org };
  async function verify(session?:string) {
    const { data: b } = await db
      .from("customer_agenda_bookings")
      .select("*")
      .match({ ...owner, id, status: "booked" })
      .single();
    if (
      !b?.conversation_id ||
      !b.agent_id ||
      b.google_meet ||
      b.google_meet_url ||
      Date.parse(b.ends_at) <= Date.now()
    )
      throw Error("Reserva de ligação indisponível");
    const [lead, chat, instance, service, settings] = await Promise.all([
      db
        .from("leads")
        .select("display_name,metadata,status")
        .match({
          ...owner,
          id: b.lead_id,
          phone_number: number,
          channel: "whatsapp",
        })
        .single(),
      db
        .from("conversations")
        .select("id")
        .match({
          ...owner,
          id: b.conversation_id,
          whatsapp_instance_id: line,
          lead_id: b.lead_id,
          channel: "whatsapp",
          provider_chat_id: number + "@s.whatsapp.net",
        })
        .single(),
      db
        .from("whatsapp_instances")
        .select("metadata")
        .match({ ...owner, id: line, status: "connected" })
        .single(),
      db
        .from("customer_agenda_resources")
        .select("service_name")
        .match({ ...owner, id: b.resource_id, enabled: true, kind: "service" })
        .single(),
      db
        .from("customer_agenda_settings")
        .select("enabled")
        .match({ ...owner, enabled: true, whatsapp_enabled: true })
        .single(),
    ]);
    if (
      (guard && (!guard(b.version,service.data?.service_name??"")||instance.data?.metadata?.behavior_config?.agentEnabled!==true)) ||
      !chat.data ||
      instance.data?.metadata?.agent_id !== b.agent_id ||
      !service.data ||
      !isVoiceService(service.data.service_name) ||
      !settings.data ||
      !lead.data ||
      lead.data.status === "archived" ||
      lead.data.metadata?.whatsapp_opt_out ||
      lead.data.metadata?.opt_out?.requested_at ||
      (await isConversationPausedForHuman(db, b.conversation_id))
    )
      throw Error("Linha, serviço ou autorização incompatível");
    const config = await readVoiceControl(db, org, line);
    if(session&&(!config||config.session_id!==session||config.stop_session))throw Error("Sessão indisponível");
    if(!allowOutbound(session&&config?{...config,session_id:null}:config,number,/^retorno/i.test(service.data.service_name.trim())))
      throw Error("Saída ou retorno não habilitado para esta linha e contato.");
    return { b, lead: lead.data, service: service.data.service_name };
  }
  const { b, lead, service } = await verify();
  const start = Date.parse(b.starts_at);
  if (Date.now() < start) {
    while (Date.now() < start) await wait(Math.min(60_000, start - Date.now()));
    const latest = await verify();
    if (
      latest.b.version !== b.version ||
      latest.b.lead_id !== b.lead_id ||
      latest.b.conversation_id !== b.conversation_id ||
      latest.service !== service
    )
      throw Error("Reserva alterada. Reavalie o novo horário.");
    return requestPermission(db, org, line, number, id, guard, who);
  }
  if (Date.now() >= start + 120000)
    throw Error("Horário vencido. Combine outro horário.");
  const agent = await db
    .from("agent_registry")
    .select("metadata")
    .match({ ...owner, id: b.agent_id })
    .maybeSingle();
  if (agent.error) throw Error("Agente indisponível");
  const meta =
    agent.data?.metadata ??
    (
      await db
        .rpc("agenda_internal_channel_agents", { p_org: org })
        .select("metadata")
        .eq("id", b.agent_id)
        .single()
    ).data?.metadata;
  if (!meta) throw Error("Agente indisponível");
  const config = applyActivityQualification(
    normalizeAgentPromptBuilderConfig(meta[promptBuilderMetadataKey])
      .templateId,
    normalizeLeadQualificationConfig(meta[leadQualificationConfigKey], {
      persisted: true,
    }),
  );
  const brief = callBrief(
    service,
    {
      ...config,
      questions: config.questions.map((q) => ({
        ...q,
        question: spokenQuestion(q.question),
      })),
    },
    lead.metadata ?? {},
    who,
    lead.display_name,
    (await readVoiceControl(db, org, line))?.record,
  );
  const { data: notice } = await db
    .from("customer_agenda_notices")
    .insert({
      ...owner,
      booking_id: id,
      booking_version: b.version,
      kind: "voice_ready",
      audience: "lead",
      recipient_phone: number,
      due_at: new Date().toISOString(),
      message_text: readinessQuestion,
    })
    .select("id")
    .single();
  if (!notice) throw Error("Pedido já realizado ou indisponível");
  await dispatchAgendaNotifications(db, notice.id);
  const scope = {
    ...owner,
    conversation_id: b.conversation_id,
    whatsapp_instance_id: line,
    lead_id: b.lead_id,
  };
  const { data: ask } = await db
    .from("conversation_messages")
    .select("id,occurred_at")
    .match({
      ...scope,
      direction: "outbound",
      "payload->>notice_id": notice.id,
    })
    .single();
  if (!ask) throw Error("Sem recibo da pergunta. Ligação bloqueada.");
  const until = Math.min(
    Date.parse(ask.occurred_at) + readinessWindow,
    Date.parse(b.ends_at),
  );
  const reply = async () => {
    const { data, error } = await db
      .from("conversation_messages")
      .select(
        "id,text_content,message_type,direction,occurred_at,payload,provider_message_id,whatsapp_instance_id,lead_id,provider_chat_id,created_at",
      )
      .match({ ...owner, conversation_id: b.conversation_id })
      .gte("created_at", ask.occurred_at)
      .neq("id", ask.id)
      .limit(2);
    if (error || !data || data.length > 1 || Date.now() >= until)
      throw Error("Confirmação ausente, expirada ou ambígua");
    const r = data[0];
    if (!r) return;
    if (
      r.direction !== "inbound" ||
      r.whatsapp_instance_id !== line ||
      r.lead_id !== b.lead_id ||
      r.provider_chat_id !== number + "@s.whatsapp.net" ||
      !r.provider_message_id ||
      !/^(conversation|extendedtextmessage|text)$/i.test(r.message_type) ||
      r.payload?.provider_change ||
      Date.parse(r.occurred_at) <= Date.parse(ask.occurred_at) ||
      Date.parse(r.occurred_at) > Date.now() + 1000 ||
      !explicitVoiceReply(r.text_content ?? "")
    )
      throw Error("Contato não confirmou a ligação agora.");
    return r.id as string;
  };
  let yes: string | undefined;
  while (!yes) {
    await wait(2000);
    yes = await reply();
  }
  return {
    brief,
    stillConfirmed:async(session)=>{
      const check=await verify(session);
      return check.b.version===b.version&&check.b.conversation_id===b.conversation_id&&check.b.lead_id===b.lead_id&&check.service===service&&
         !!(await prepareLeadContact(db,org,b.lead_id))&&(await reply())===yes;
    },
    claim: async () => {
      const check = await verify();
      if (
        check.b.version !== b.version ||
        check.b.conversation_id !== b.conversation_id ||
        check.b.lead_id !== b.lead_id ||
        check.service !== service ||
        !(await getContractAccess(org, db)).allowed ||
        !(await prepareLeadContact(db, org, b.lead_id)) ||
        (await reply()) !== yes
      )
        throw Error("Reserva ou permissão mudou");
      const claimed = await db
        .from("customer_agenda_notices")
        .update({ reason: "voice_claimed:" + yes })
        .match({
          ...owner,
          id: notice.id,
          booking_version: b.version,
          status: "sent",
          kind: "voice_ready",
        })
        .eq("reason", "voice_reply:" + yes)
        .select("id")
        .single();
      if (!claimed.data || (await reply()) !== yes)
        throw Error("Confirmação inválida ou já utilizada.");
    },
  };
}
