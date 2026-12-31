import {isVoiceService} from "@/lib/voice-pilot/brief";
import {readinessQuestion} from "@/lib/voice-pilot/readiness";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { prepareLeadContact } from "./lead-contact-preferences";
import { leadContactMessage, sendLeadContactMessage } from "./lead-contact-message";
import "server-only";
import { seriesRhythm, shortDay, skipReasons, type AgendaSeries } from "./agenda-series-view";
import { isMeetingLink } from "./meeting-link";
import { bookingCharge } from "./agenda-charges";
import { chargeNames, moneyAfterCancel, reais, refundDeadline } from "./agenda-charge-view";
import { localContactTime } from "./contact-window";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  readAgentResponsibleHumans,
  normalizeBrazilianWhatsappPhone,
} from "@/lib/agents/responsible-human";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { getContractAccess } from "@/lib/billing/contract-access";
import { inngest } from "@/lib/inngest/client";
import { resolveConversationSender } from "@/lib/whatsapp/conversation-sender";

/** A conversation belongs to the line that serves it. Without a line, nobody owns it yet. */
async function conversationOwned(client: SupabaseClient, org: string, id: string | null) {
  if (!id) return false;
  const found = await client.from("conversations").select("whatsapp_instance_id").eq("organization_id", org).eq("id", id).maybeSingle();
  if (found.error) throw new Error("context_missing");
  return !found.data || Boolean(found.data.whatsapp_instance_id);
}

async function bookingContext(client: SupabaseClient, org: string, id: string) {
  const booking = await client
    .from("customer_agenda_bookings")
    .select("*")
    .eq("organization_id", org)
    .eq("id", id)
    .single();
  if (booking.error) throw new Error("booking_missing");
  const b = { ...booking.data };
  // Panel and store bookings can use automatic routing. Never choose between different channels.
  if (!b.agent_id) {
    const routing=await client.from("customer_agenda_settings").select("whatsapp_enabled,booking_agent_id")
      .eq("organization_id",org).single();
    if (routing.error) throw new Error("context_missing");
    if (routing.data.whatsapp_enabled !== false) {
      const original=await resolveConversationSender(client,{organizationId:org,leadId:b.lead_id,conversationId:b.conversation_id,
        agentId:routing.data.booking_agent_id ?? undefined,startWhenUnowned:true});
      if (original) b.agent_id=original.agentId;
      else if (!routing.data.booking_agent_id && !(await conversationOwned(client,org,b.conversation_id))) {
        const candidates=await client.from("whatsapp_instances").select("metadata").eq("organization_id",org).eq("status","connected").limit(2);
        if(candidates.data?.length===1) b.agent_id=candidates.data[0].metadata?.agent_id;
      }
    }
  }
  let series: AgendaSeries | null = null;
  if (b.series_id) {
    const row = await client.from("customer_agenda_series").select("*").eq("organization_id", org).eq("id", b.series_id).maybeSingle();
    if (row.error) throw new Error("context_missing");
    series = row.data as AgendaSeries | null;
  }
  const joined = b.joined_resources?.length
    ? await client.from("customer_agenda_resources").select("name").eq("organization_id", org).in("id", b.joined_resources) : null;
  // Only informs the texts: a failure here never holds back a notice of the booking.
  const charge = await bookingCharge(client, org, id).catch(() => null);
  const [lead, resource, settings, agent] = await Promise.all([
    client
      .from("leads")
      .select("id,display_name,phone_number,status,metadata")
      .eq("organization_id", org)
      .eq("id", b.lead_id)
      .single(),
    client
      .from("customer_agenda_resources")
      .select("name,service_name,location_url")
      .eq("organization_id", org)
      .eq("id", b.resource_id)
      .single(),
    client
      .from("customer_agenda_settings")
      .select("enabled,timezone,whatsapp_enabled,presence_hours")
      .eq("organization_id", org)
      .single(),
    b.agent_id
      ? client
          .from("agent_registry")
          .select("metadata,persona_name,name")
          .eq("organization_id", org)
          .eq("id", b.agent_id)
          .single()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (lead.error || resource.error || settings.error) throw new Error("context_missing");
  if (joined?.error) throw new Error("context_missing");
  if (joined?.data?.length) resource.data.name = [resource.data.name, ...joined.data.map(r => r.name)].sort((x, y) => x.localeCompare(y, "pt-BR", { numeric: true })).join(" + ");
  if (b.agent_id && !agent.data && client.rpc) {
    const internal=await client.rpc("agenda_internal_channel_agents",{p_org:org}).select("metadata,persona_name,name").eq("id",b.agent_id).maybeSingle();
    if(internal.data) return { b,series,charge,lead:lead.data,resource:resource.data,settings:settings.data,agent:internal.data,
      responsibles:readAgentResponsibleHumans(internal.data.metadata).filter(p=>p.notifyOperational) };
  }
  if (agent.error)
    throw new Error("context_missing");
  return {
    b,
    series,
    charge,
    lead: lead.data,
    resource: resource.data,
    settings: settings.data,
    agent: agent.data,
    responsibles: readAgentResponsibleHumans(agent.data?.metadata).filter(
      (person) => person.notifyOperational,
    ),
  };
}

/** When to ask whether the customer is coming: the chosen hours before, never at night. Null when it is too late to be useful. */
export function presenceAskAt(startsAt: string, scheduledAt: string, hours: number, timezone: string, now = Date.now()): Date | null {
  if (!hours) return null;
  const start = Date.parse(startsAt);
  let ask = start - hours * 3600000;
  const { minute } = localContactTime(new Date(ask), timezone);
  if (minute < 8 * 60) ask += (8 * 60 - minute) * 60000;
  else if (minute > 20 * 60) ask -= (minute - 20 * 60) * 60000;
  // A booking made shortly before needs no question, and it must arrive with time to give the slot to someone else.
  return ask > now && start - ask >= 2 * 3600000 && ask - Date.parse(scheduledAt) >= 2 * 3600000 ? new Date(ask) : null;
}

const changePrompt = "Precisa mudar o horário?";

export async function prepareAgendaNotifications(client: SupabaseClient) {
  const events = await client
    .from("customer_agenda_events")
    .select("id,organization_id,booking_id,version,event_type,actor")
    .is("notices_prepared_at", null)
    .order("created_at")
    .limit(100);
  if (events.error) throw new Error(events.error.message);
  const ids = new Map<string, string>();
  for (const e of events.data ?? []) ids.set(e.booking_id, e.organization_id);
  // Each persisted booking event schedules its notices immediately, even weeks in advance.
  let queued = 0;
  for (const [id, org] of ids) {
    const c = await bookingContext(client, org, id).catch(() => null);
    if (!c) continue; // Keep this event pending without blocking unrelated companies.
    const eventIds = (events.data ?? [])
      .filter((e) => e.booking_id === id)
      .map((e) => e.id);
    if (c.settings.whatsapp_enabled === false || (!c.settings.enabled && !(events.data ?? []).some(e => e.booking_id === id && e.version === c.b.version && e.event_type === "cancel"))) {
      if (eventIds.length)
        await client
          .from("customer_agenda_events")
          .update({ notices_prepared_at: new Date().toISOString() })
          .in("id", eventIds);
      continue;
    }
    const when = new Date(c.b.starts_at).toLocaleString("pt-BR", {
      timeZone: c.settings.timezone,
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    const summary = `${c.lead.display_name ?? "Cliente"} · ${c.b.appointment_context?.item_title || c.resource.service_name} · ${c.resource.name}${c.b.party_size > 1 ? ` · ${c.b.party_size} pessoas` : ""} · ${when}`;
    const service = c.b.appointment_context?.item_title || c.resource.service_name;
    const paid = c.charge?.money === "held" ? `${chargeNames[c.charge.mode]} de ${reais(c.charge.amount)}` : null;
    const refund = moneyAfterCancel(c.charge);
    const party = c.b.party_size > 1 ? ` · ${c.b.party_size} pessoas` : "";
    const rows: Array<Record<string, unknown>> = [];
    const push = (
      audience: string,
      phone: string,
      kind: string,
      due: Date,
      text: string,
    ) => {
      const recipient=normalizeBrazilianWhatsappPhone(phone);
      if (recipient && !rows.some(row=>row.kind===kind && row.recipient_phone===recipient && row.audience===audience))
        rows.push({
          organization_id: org,
          booking_id: id,
          booking_version: c.b.version,
          audience,
          recipient_phone: recipient,
          kind,
          due_at: due.toISOString(),
          message_text: text,
        });
    };
    // The booking message carries the room button, so it waits a moment for the Meet link.
    const awaitingRoom = c.b.google_meet && !c.b.google_meet_url && c.b.google_sync_status === "pending";
    const tellLead = (eventType: string) => {
      const day = new Date(c.b.starts_at).toLocaleDateString("pt-BR", { timeZone: c.settings.timezone, weekday: "long", day: "2-digit", month: "2-digit" });
      const [from, to] = [c.b.starts_at, c.b.ends_at].map(at => new Date(at).toLocaleTimeString("pt-BR", { timeZone: c.settings.timezone, hour: "2-digit", minute: "2-digit" }));
      push("lead", c.lead.phone_number ?? "", "invite", new Date(Date.now() + (awaitingRoom ? 180000 : 0)),
        `${service}${c.resource.name && c.resource.name !== service ? ` · ${c.resource.name}` : ""}${party}\n${eventType === "rescheduled"
          ? `📅 Remarcado para ${day}, das ${from} às ${to}. Desconsidere o horário anterior.`
          : `📅 ${day}, das ${from} às ${to}.${c.series ? `\n🔁 Horário fixo: ${seriesRhythm(c.series)}.` : ""}`}${paid ? `\n✅ ${paid}: pago.` : ""}`);
    };
    // A quick confirmation can arrive before the first sweep. Preserve the lead's
    // original invitation and let the current confirmation notify the responsible.
    const missed = events.data?.find(e=>e.booking_id===id && e.version===c.b.version-1 && ["booked","rescheduled"].includes(e.event_type));
    if (missed && c.b.status==="booked" && c.b.confirmed_at && Date.parse(c.b.starts_at)>Date.now()) tellLead(missed.event_type);
    for (const e of (events.data ?? []).filter(
      (e) => e.booking_id === id && e.version === c.b.version,
    )) {
      if(e.event_type==="meet_ready") continue;
      // The other days of a fixed time: one message was enough.
      if (e.actor === "series") continue;
      if ((e.event_type === "booked" || e.event_type === "rescheduled") && Date.parse(c.b.starts_at) > Date.now()) {
        // The scheduled reminder replaces the separate native one-hour alert.
        tellLead(e.event_type);
      }
      if (e.event_type === "cancel") {
        push("lead", c.lead.phone_number ?? "", "event:cancel", new Date(), e.actor === "series_end" && c.series
          ? `Seu horário fixo de ${service}, ${seriesRhythm(c.series)}, foi encerrado. Os próximos dias não estão mais reservados.`
          : `Seu agendamento de ${c.b.appointment_context?.item_title || c.resource.service_name}, em ${when}, foi cancelado. Esse horário não está mais reservado.${refund ? ` ${refund}` : ""}`);
      }
      const ended = e.actor === "series_end" && c.series;
      const fixed = c.series && e.event_type === "booked" ? ` Horário fixo: ${seriesRhythm(c.series)}.` : "";
      for (const person of c.responsibles) {
        const title = ended ? `Horário fixo encerrado (${seriesRhythm(c.series!)})` :
          (
            {
              booked: "Novo agendamento",
              rescheduled: "Agendamento remarcado",
              confirm: "Presença confirmada",
              cancel: "Agendamento cancelado",
              complete: "Atendimento realizado",
              no_show: "Ausência registrada",
            } as Record<string, string>
          )[e.event_type] ?? "Agenda atualizada";
        push(
          "responsible",
          person.phone,
          `event:${e.event_type}`,
          new Date(),
          e.event_type === "booked" || e.event_type === "rescheduled"
            ? `${title}: ${summary}. O horário já está reservado.${fixed}${paid ? ` ${paid}: pago.` : ""} Toque em Confirmar e eu aviso o cliente; Remarcar ou Cancelar se precisar mudar.`
            : `${title}: ${summary}.${e.event_type === "cancel" && c.charge?.money === "refund_due" ? ` Falta devolver ${reais(c.charge.amount)} ao cliente: painel, Agenda, aba Pagamentos.` : e.event_type === "cancel" && refund ? ` ${refund}` : ""} Se precisar mudar, combine diretamente com o contato${c.lead.phone_number ? `: https://wa.me/${normalizeBrazilianWhatsappPhone(c.lead.phone_number)}` : "."}`,
        );
      }
    }
    if (c.b.status === "booked") {
      const start=Date.parse(c.b.starts_at);
      const reminderAt=new Date(start - 30 * 60000);
      const scheduled=Date.parse(c.b.scheduled_at ?? c.b.created_at ?? c.b.updated_at);
      const ask = c.b.confirmed_at ? null : presenceAskAt(c.b.starts_at, new Date(scheduled).toISOString(), c.settings.presence_hours ?? 0, c.settings.timezone);
      if (ask) {
        const long = new Date(c.b.starts_at).toLocaleDateString("pt-BR", { timeZone: c.settings.timezone, weekday: "long", day: "2-digit", month: "2-digit" });
        const hour = new Date(c.b.starts_at).toLocaleTimeString("pt-BR", { timeZone: c.settings.timezone, hour: "2-digit", minute: "2-digit" });
        // The day the customer would come by habit and find nobody.
        const today = new Date(c.b.starts_at).toLocaleDateString("en-CA", { timeZone: c.settings.timezone });
        const off = c.series?.skipped?.find(item => { const days = (Date.parse(item.day) - Date.parse(today)) / 86400000; return days > 0 && days <= 7 * c.series!.every_weeks; });
        const dayOff = off ? `\nAtenção: em ${shortDay(off.day)} não teremos o seu horário (${skipReasons[off.reason]}).` : "";
        push("lead", c.lead.phone_number ?? "", "presence", ask, `${service}${party}\n📅 ${long}, às ${hour}.${dayOff}\nPosso confirmar sua presença?`);
      }
      if (start > Date.now() && scheduled <= reminderAt.getTime()) {
        push("lead", c.lead.phone_number ?? "", "reminder", reminderAt,
          `Seu agendamento de ${service} está marcado para ${when}.`);
        for(const person of c.responsibles) {
          if(person.phone === normalizeBrazilianWhatsappPhone(c.lead.phone_number ?? "")) continue;
          push("responsible",person.phone,"reminder",reminderAt,`Atendimento com ${summary}.`);
        }
      }
      if(c.b.google_meet_url && start>Date.now()){
        // The lead gets the room inside the booking message; a separate one only if that already left without it.
        const invite = await client.from("customer_agenda_notices").select("id,status,message_text")
          .eq("booking_id", id).eq("booking_version", c.b.version).eq("kind", "invite").eq("audience", "lead").maybeSingle();
        if (invite.error) throw new Error(invite.error.message);
        if (invite.data?.status === "pending") {
          const ready = await client.from("customer_agenda_notices").update({ due_at: new Date().toISOString() }).eq("id", invite.data.id).eq("status", "pending");
          if (ready.error) throw new Error(ready.error.message);
        } else if (!rows.some(row => row.kind === "invite") && !String(invite.data?.message_text ?? "").includes(c.b.google_meet_url)) {
          push("lead",c.lead.phone_number ?? "","meet",new Date(),`Google Meet · ${service} · ${when}`);
        }
        for (const person of c.responsibles) if(person.phone!==normalizeBrazilianWhatsappPhone(c.lead.phone_number ?? ""))
          push("responsible",person.phone,"meet",new Date(),`Google Meet · ${summary}`);
      }
      for (const person of c.responsibles)
        push(
          "responsible",
          person.phone,
          "outcome",
          new Date(Date.parse(c.b.ends_at) + 15 * 60000),
          `O atendimento foi realizado? ${summary}.`,
        );
    }
    if (rows.length) {
      const inserted = await client
        .from("customer_agenda_notices")
        .upsert(rows, {
          onConflict: "booking_id,booking_version,kind,audience,recipient_phone",
          ignoreDuplicates: true,
        });
      if (inserted.error) throw new Error(inserted.error.message);
      queued += rows.length;
    }
    if (eventIds.length) {
      const marked = await client
        .from("customer_agenda_events")
        .update({ notices_prepared_at: new Date().toISOString() })
        .in("id", eventIds);
      if (marked.error) throw new Error(marked.error.message);
    }
  }
  return { considered: queued };
}

export async function dispatchAgendaNotifications(
  client: SupabaseClient,
  noticeId?: string,
) {
  const now = new Date().toISOString();
  await client
    .from("customer_agenda_notices")
    .update({
      status: "uncertain",
      reason: "delivery_confirmation_missing",
      updated_at: now,
    })
    .eq("status", "sending")
    .lt("lease_until", now);
  await client
    .from("customer_agenda_notices")
    .update({ status: "pending", updated_at: now })
    .eq("status", "processing")
    .lt("lease_until", now);
  let dueQuery = client
    .from("customer_agenda_notices")
    .select("*")
    .eq("status", "pending")
    .lte("due_at", now)
    .order("due_at")
    .limit(5);
  if (noticeId) dueQuery = dueQuery.eq("id", noticeId);
  const due = await dueQuery;
  if (due.error) throw new Error(due.error.message);
  let sent = 0;
  for (const n of due.data ?? []) {
    const claimToken = randomUUID();
    const claim = await client
      .from("customer_agenda_notices")
      .update({
        status: "processing",
        claim_token: claimToken,
        lease_until: new Date(Date.now() + 120000).toISOString(),
        attempts: n.attempts + 1,
      })
      .eq("id", n.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (claim.error) throw new Error(claim.error.message);
    if (!claim.data) continue;
    let sending = false;
    try {
      const c = await bookingContext(client, n.organization_id, n.booking_id);
      const optedOut =
        c.lead.status === "archived" ||
        c.lead.metadata?.whatsapp_opt_out === true ||
        Boolean(c.lead.metadata?.opt_out?.requested_at);
      const allowedRecipient =
        n.audience === "lead"
          ? normalizeBrazilianWhatsappPhone(c.lead.phone_number) ===
              n.recipient_phone && !optedOut
          : c.responsibles.some((person) => person.phone === n.recipient_phone);
      if (
        c.settings.whatsapp_enabled === false || (!c.settings.enabled && n.kind !== "event:cancel") ||
        (n.kind === "voice_ready" && (n.audience!=="lead" || !c.b.conversation_id || c.b.status!=="booked" ||
          c.b.google_meet || !isVoiceService(c.resource.service_name) || n.message_text!==readinessQuestion ||
          Date.parse(c.b.starts_at)>Date.now() || Date.now()>=Math.min(Date.parse(c.b.ends_at),Date.parse(c.b.starts_at)+120000))) ||
        (n.kind === "meet" && (!c.b.google_meet_url || c.b.status !== "booked" || Date.parse(c.b.starts_at)<=Date.now())) ||
        c.b.version !== n.booking_version ||
        !allowedRecipient ||
        (n.kind === "reminder" &&
          (c.b.status !== "booked" ||
            Date.parse(c.b.starts_at) <= Date.now())) ||
        (n.kind === "presence" && (c.b.status !== "booked" || c.b.confirmed_at || !c.settings.presence_hours || Date.parse(c.b.starts_at) <= Date.now())) ||
        (n.kind === "outcome" && c.b.status !== "booked") ||
        (n.kind === "invite" && (c.b.status !== "booked" || Date.parse(c.b.starts_at) <= Date.now()))
      ) {
        await client
          .from("customer_agenda_notices")
          .update({ status: "skipped", reason: "booking_or_recipient_changed" })
          .eq("id", n.id)
          .eq("claim_token", claimToken);
        continue;
      }
      if (!c.b.agent_id) throw new Error("missing_responsible_agent");
      const sender = await resolveConversationSender(client, {
        organizationId: n.organization_id,
        leadId: c.b.lead_id,
        conversationId: c.b.conversation_id,
        agentId: c.b.agent_id,
        startWhenUnowned: true,
      });
      if (!sender) throw new Error("original_attendance_unavailable");
      const instance = await client
        .from("whatsapp_instances")
        .select("id,status,instance_token_encrypted,metadata")
        .eq("organization_id", n.organization_id)
        .eq("id", sender.whatsappInstanceId)
        .eq("metadata->>agent_id", c.b.agent_id)
        .eq("status", "connected")
        .limit(1)
        .maybeSingle();
      if (instance.error || !instance.data?.instance_token_encrypted)
        throw new Error("whatsapp_unavailable");
      if (!(await getContractAccess(n.organization_id, client)).allowed)
        throw new Error("billing_blocked");
      const options =
        n.kind === "outcome"
          ? [
              ["Sim, realizado", "complete"],
              ["Não compareceu", "no_show"],
              ["Ainda não sei", "unknown"],
            ]
          : n.kind === "presence" || (n.kind === "reminder" && n.audience==="lead" && !c.b.confirmed_at) ||
              (n.audience === "responsible" && (n.kind === "event:booked" || n.kind === "event:rescheduled"))
            ? [
                ["Confirmar", "confirm"],
                ["Remarcar", "reschedule"],
                ["Cancelar", "cancel"],
              ]
            : n.kind === "invite"
              ? [
                  ["Remarcar", "reschedule"],
                  ["Cancelar", "cancel"],
                ]
              : [];
      const choices: string[] = [];
      for (const [label, action] of options) {
        const saved = await client.from("customer_agenda_actions").upsert(
          {
            notice_id: n.id,
            organization_id: n.organization_id,
            booking_id: n.booking_id,
            booking_version: n.booking_version,
            recipient_phone: n.recipient_phone,
            action,
            expires_at: new Date(
              Math.max(
                Date.now() + 86400000,
                Date.parse(c.b.ends_at) + 86400000,
              ),
            ).toISOString(),
          },
          { onConflict: "notice_id,action", ignoreDuplicates: true },
        );
        if (saved.error) throw new Error("action_creation_failed");
        const token = await client
          .from("customer_agenda_actions")
          .select("token")
          .eq("notice_id", n.id)
          .eq("action", action)
          .single();
        if (token.error) throw new Error("action_missing");
        choices.push(`${label}|agenda-action:${token.data.token}`);
      }
      const credentials = await loadUazapiCredentials(client),
        token = decryptCredentialValue(instance.data.instance_token_encrypted);
      const unsubscribeUrl = n.audience === "lead" ? await prepareLeadContact(client, n.organization_id, c.b.lead_id) : null;
      if (n.audience === "lead" && !unsubscribeUrl) {
        await client.from("customer_agenda_notices").update({ status: "skipped", reason: "lead_opted_out" }).eq("id", n.id).eq("claim_token", claimToken);
        continue;
      }
      let text = n.message_text;
      if(n.kind==="reminder"){
        const minutes=Math.ceil((Date.parse(c.b.starts_at)-Date.now())/60000);
        if(minutes>0) text=`${minutes===1?"Falta 1 minuto":"Faltam "+minutes+" minutos"}. ${text}`;
      }
      // The room created for this booking, or the fixed one the company wrote in the service.
      const fixedRoom = c.b.appointment_context && Object.keys(c.b.appointment_context).length ? c.b.appointment_context.location_url : c.resource.location_url;
      const meetingRoom = c.b.google_meet_url && /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(c.b.google_meet_url) ? c.b.google_meet_url as string
        : !c.b.google_meet && isMeetingLink(fixedRoom) ? fixedRoom : null;
      if((n.kind==="meet"||n.kind==="reminder"||n.kind==="invite") && meetingRoom)
        text+=`\nEntrar na reunião: ${meetingRoom}`;
      else if(n.kind==="invite" && c.b.google_meet) text+="\nO link da reunião chega em seguida por aqui.";
      else if(n.kind==="reminder" && c.b.google_meet && n.audience==="responsible")
        text+="\nO link do Meet ainda não está disponível. Verifique a agenda.";
      if(n.kind==="reminder" && n.audience==="responsible") text+=c.b.confirmed_at?"\nPresença confirmada.":"\nO cliente ainda não confirmou presença.";
      // Someone who has just booked is not on a contact list: the exit action stays on the reminders.
      const booking = n.kind === "invite" || n.kind === "meet" || n.kind === "presence";
      // WhatsApp Web hides a message that mixes link and reply buttons: the room goes in the booking
      // message and Remarcar/Cancelar in a short one right after it.
      const room = n.kind === "invite" ? meetingRoom ?? undefined : undefined;
      const delivery = room ? { text: n.message_text, choices: [`Entrar na reunião|${room}`] }
        : unsubscribeUrl && !booking ? leadContactMessage(text, unsubscribeUrl, choices) : { text, choices };
      const start = await client.rpc("begin_customer_agenda_notice", { p_notice: n.id, p_claim: claimToken });
      if (start.error) throw new Error("delivery_claim_failed");
      if (!start.data) continue;
      sending = true;
      const body = {
        number: n.recipient_phone, ...delivery,
        footerText: c.agent?.persona_name ?? c.agent?.name ?? "Agenda",
        track_source: "connectyhub", track_id: `agenda_${n.id}`,
      };
      const deliver = (path: string, payload: Record<string, unknown>) => fetchWhatsappOutbound(`${credentials.baseUrl}${path}`, {
        method: "POST", headers: { "Content-Type": "application/json", token },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(25000),
      }, { instanceId: sender.whatsappInstanceId, client });
      const response = unsubscribeUrl && !booking
        ? await sendLeadContactMessage(deliver, body, async () => Boolean(await prepareLeadContact(client, n.organization_id, c.b.lead_id)))
        : await deliver(delivery.choices.length ? "/send/menu" : "/send/text", { ...body, ...(delivery.choices.length ? { type: "button" } : { linkPreview: false }) });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result || result.error || result.success === false)
        throw new Error("delivery_unconfirmed");
      if (room) {
        // The booking message already arrived: a failure here must never send it again.
        const actions = await deliver("/send/menu", { ...body, type: "button", text: changePrompt, choices, track_id: `agenda_change_${n.id}` }).catch(() => null);
        if (!actions?.ok) console.error("agenda_change_buttons_not_sent", n.id);
      }
      const saved = await client
        .from("customer_agenda_notices")
        .update({
          status: "sent",
          updated_at: new Date().toISOString(),
          reason: null,
          ...(n.kind === "invite" ? { message_text: text } : {}),
        })
        .eq("id", n.id)
        .eq("claim_token", claimToken);
      if (saved.error) throw new Error("delivery_state_missing");
      sent++;
      if (n.audience === "lead" && c.b.conversation_id)
        await client.from("conversation_messages").insert({
          organization_id: n.organization_id,
          conversation_id: c.b.conversation_id,
          lead_id: c.b.lead_id,
          whatsapp_instance_id: instance.data.id,
          provider: "uazapi",
          direction: "outbound",
          message_type: delivery.choices.length ? "interactive" : "text",
          text_content: room ? `${text}\n${changePrompt}` : delivery.text,
          occurred_at: new Date().toISOString(),
          payload: {
            delivery_source: "customer_agenda",
            booking_id: n.booking_id,
            notice_id: n.id,
            ...(n.kind==="voice_ready"?{voice_ready:true}:{}),
          },
        });
    } catch (error) {
      await client
        .from("customer_agenda_notices")
        .update({
          status: sending
            ? "uncertain"
            : n.kind==="voice_ready" || n.attempts >= 2
              ? "failed"
              : "pending",
          reason: error instanceof Error ? error.message : "notice_failed",
          due_at: new Date(Date.now() + 15 * 60000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", n.id)
        .eq("claim_token", claimToken)
        .neq("status", "sent");
    }
  }
  return { sent };
}

export const agendaActionFallbackReplies: Record<string, string> = {
  confirm: "Seu horário está confirmado!",
  cancel: "O agendamento foi cancelado.",
  reschedule: "Claro. Qual dia e horário você prefere para remarcar?",
  complete: "Atendimento registrado como realizado.",
  no_show: "Registrei que o cliente não compareceu.",
  unknown: "Tudo bem. O resultado continua pendente; você pode atualizar pela agenda.",
};

export type AgendaActionOutcome =
  | { ok: false; message: string }
  | { ok: true; action: string; actor: "responsible" | "lead"; phone: string; booking: Record<string, unknown>;
      context: Awaited<ReturnType<typeof bookingContext>>; fallback: string };

/** Kept for the agent's own path: the plain reply to an agenda button. */
export async function consumeAgendaAction(
  client: SupabaseClient,
  input: { organizationId: string; phone: string; payload: unknown; text: string },
) {
  const outcome = await applyAgendaAction(client, input);
  if (!outcome) return null;
  return outcome.ok ? outcome.fallback : outcome.message;
}

/** Applies a tapped agenda button. Who acted comes from the notice the button belonged to. */
export async function applyAgendaAction(
  client: SupabaseClient,
  input: {
    organizationId: string;
    phone: string;
    payload: unknown;
    text: string;
  },
): Promise<AgendaActionOutcome | null> {
  const fail = (message: string): AgendaActionOutcome => ({ ok: false, message });
  const match = `${input.text}\n${JSON.stringify(input.payload)}`.match(
    /agenda-action:([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i,
  );
  if (!match) return null;
  const phone = normalizeBrazilianWhatsappPhone(input.phone);
  const action = await client
    .from("customer_agenda_actions")
    .select("booking_id,action,recipient_phone,notice_id")
    .eq("organization_id", input.organizationId)
    .eq("token", match[1])
    .eq("recipient_phone", phone)
    .maybeSingle();
  if (action.error || !action.data)
    return fail("Esse botão não está disponível para este contato.");
  const c = await bookingContext(
    client,
    input.organizationId,
    action.data.booking_id,
  );
  if (!c.settings.enabled)
    return fail("A agenda está pausada. O responsável pode conferir seu horário pelo painel.");
  const owner = c.responsibles.some((person) => person.phone === phone);
  if (
    (["complete", "no_show", "unknown"].includes(action.data.action) &&
      !owner) ||
    (!owner && normalizeBrazilianWhatsappPhone(c.lead.phone_number) !== phone)
  )
    return fail("Esse botão não está disponível para este contato.");
  const notice = await client.from("customer_agenda_notices").select("audience").eq("id", action.data.notice_id).maybeSingle();
  const actor: "responsible" | "lead" = notice.data?.audience === "responsible" && owner ? "responsible" : "lead";
  // One tap must not cost money by surprise: past the deadline the customer has to say it in words.
  if (actor === "lead" && action.data.action === "cancel" && c.b.status === "booked" && c.charge?.money === "held" && Date.now() > refundDeadline(c.charge, c.b.starts_at)) {
    const text = `Antes de cancelar: o prazo para devolução já passou, então ${reais(c.charge.amount)} ficam com a empresa. Seu horário continua reservado. Quer cancelar mesmo assim? Me responda por aqui.`;
    if (c.b.conversation_id) await client.from("conversation_messages").insert({ organization_id: input.organizationId, conversation_id: c.b.conversation_id, lead_id: c.b.lead_id, provider: "uazapi", direction: "outbound", message_type: "text",
      text_content: text, occurred_at: new Date().toISOString(), payload: { delivery_source: "customer_agenda_action", author_type: "system", author_label: "Sistema", booking_id: c.b.id } });
    return fail(text);
  }
  const result = await client.rpc("consume_customer_agenda_action", {
    p_org: input.organizationId,
    p_token: match[1],
    p_phone: phone,
  });
  if (result.error)
    return fail("Esse agendamento foi atualizado ou o botão expirou. Vou precisar conferir o horário novamente.");
  if (result.data.action === "reschedule" && c.b.conversation_id) {
    const saved = await client
      .from("customer_agenda_offers")
      .upsert({
        organization_id: input.organizationId,
        conversation_id: c.b.conversation_id,
        lead_id: c.b.lead_id,
        resource_id: c.b.resource_id,
        slots: [],
        party_size: c.b.party_size,
        replace_booking_id: c.b.id,
        replace_version: c.b.version,
        expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
      });
    if (saved.error)
      return fail("Não consegui preparar a remarcação. Seu horário atual continua reservado.");
  }
  const applied = String(result.data.action);
  return {
    ok: true, action: applied, actor, phone,
    booking: (result.data.booking ?? {}) as Record<string, unknown>,
    context: c, fallback: agendaActionFallbackReplies[applied] ?? "Agenda atualizada.",
  };
}

export async function queueAgendaNotifications(client: SupabaseClient) {
  const now = new Date().toISOString();
  const expired = await client
    .from("customer_agenda_notices")
    .update({ status: "uncertain", reason: "delivery_confirmation_missing" })
    .eq("status", "sending")
    .lt("lease_until", now);
  if (expired.error) throw new Error(expired.error.message);
  const recovered = await client
    .from("customer_agenda_notices")
    .update({ status: "pending" })
    .eq("status", "processing")
    .lt("lease_until", now);
  if (recovered.error) throw new Error(recovered.error.message);
  const due = await client
    .from("customer_agenda_notices")
    .select("id,organization_id,due_at")
    .eq("status", "pending")
    .lte("due_at", new Date(Date.now()+125000).toISOString())
    .order("due_at")
    .limit(50);
  if (due.error) throw new Error(due.error.message);
  if (due.data?.length)
    await inngest.send(
      due.data.map((notice) => ({
        id: `agenda:${notice.id}:${Math.floor(Date.now() / 120000)}`,
        name: "connectyhub/agenda.notice",
        data: { noticeId: notice.id, organizationId: notice.organization_id, dueAt: Date.parse(notice.due_at)>Date.now()?notice.due_at:null },
      })),
    );
  return { queued: due.data?.length ?? 0 };
}
