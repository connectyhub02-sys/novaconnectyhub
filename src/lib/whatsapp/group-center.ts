import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { mapConversationMessages } from "@/lib/client-os/leads-crm";
import { enableWhatsappAutomationCapability, fetchWhatsappGroups, fetchWhatsappNewsletters, findOtherGroupResponder, groupResponderConflictMessage, isOperationalAgentEnabled, mapOtherGroupResponders, queueWhatsappGroupWindow, resolveClientWhatsappOperationalContext, sendWhatsappChatMessage, type WhatsappOperationalContext } from "@/lib/whatsapp/channel-operations";
import { refreshChatPhotos } from "@/lib/whatsapp/chat-photos";
import { loadTrafficRoutine } from "@/lib/whatsapp/traffic-routine";
import { describeHolder } from "@/lib/whatsapp/group-schedule";
import {
  openQuestions, phoneForms, roomState, senderOf,
  type GroupBubble, type GroupCenter, type GroupChatRow, type GroupChatView, type GroupEvent, type StatusEntry, type WindowItem,
} from "@/lib/whatsapp/group-center-model";

type Row = Record<string, unknown>;
const day = 24 * 3600_000, listLife = 6 * 3600_000;
const record = (value: unknown): Row => value && typeof value === "object" && !Array.isArray(value) ? value as Row : {};
const text = (value: unknown) => typeof value === "string" && value.trim() ? value.trim() : null;
const iso = (value: unknown) => new Date(String(value)).toISOString();
const ago = (now: number, ms: number) => new Date(now - ms).toISOString();
const messageKey = (id: string | null) => id?.split(":").at(-1) ?? null;
const mediaNames: Record<string, string> = { ImageMessage: "Foto", VideoMessage: "Vídeo", AudioMessage: "Áudio", DocumentMessage: "Documento", StickerMessage: "Figurinha", AlbumMessage: "Álbum", ContactMessage: "Contato", LocationMessage: "Localização", PollCreationMessage: "Enquete" };

async function windowItems(client: SupabaseClient, context: WhatsappOperationalContext, now: number) {
  const { data, error } = await client.from("content_pipeline_items").select("id, status, scheduled_for, published_at, metadata")
    .eq("content_type", "whatsapp_group_window").in("status", ["scheduled", "published"]).contains("metadata", { whatsapp_instance_id: context.instance.id })
    .gte("scheduled_for", ago(now, 2 * day)).order("scheduled_for", { ascending: false }).limit(300);
  if (error) throw new Error("Não foi possível consultar a sala dos grupos.");
  return ((data ?? []) as Row[]).map(item => {
    const payload = record(record(item.metadata).payload);
    return { id: String(item.id), status: String(item.status), phase: text(payload.phase) ?? "", jid: text(payload.target_jid) ?? "", scheduledFor: item.scheduled_for ? iso(item.scheduled_for) : null, publishedAt: item.published_at ? iso(item.published_at) : null } satisfies WindowItem & { id: string };
  });
}

async function leadsByPhone(client: SupabaseClient, organizationId: string, instanceId: string, phones: string[]) {
  const wanted = [...new Set(phones.flatMap(phoneForms))].slice(0, 400);
  const found = new Map<string, { id: string; name: string; conversationId: string | null }>();
  if (!wanted.length) return found;
  const { data } = await client.from("leads").select("id, phone_number, display_name").eq("organization_id", organizationId).in("phone_number", wanted);
  const leads = (data ?? []) as { id: string; phone_number: string; display_name: string | null }[];
  if (!leads.length) return found;
  // Only the private conversation of this same number: a payment link never goes out by another one.
  const talks = await client.from("conversations").select("id, lead_id").eq("organization_id", organizationId).eq("whatsapp_instance_id", instanceId)
    .in("lead_id", leads.map(lead => lead.id)).like("provider_chat_id", "%@s.whatsapp.net").order("last_message_at", { ascending: true });
  const talkOf = new Map(((talks.data ?? []) as { id: string; lead_id: string }[]).map(talk => [talk.lead_id, talk.id]));
  for (const lead of leads) for (const form of phoneForms(lead.phone_number)) found.set(form, { id: lead.id, name: lead.display_name?.trim() || "Cliente", conversationId: talkOf.get(lead.id) ?? null });
  return found;
}

/** Asks WhatsApp for the list when it is old (or the owner asked) and brings the next photos. */
export async function syncGroupCenter(client: SupabaseClient, context: WhatsappOperationalContext, input: { organizationId: string; force: boolean; now?: number }) {
  const now = input.now ?? Date.now();
  if (context.instance.status !== "connected") throw new Error("Conecte o WhatsApp deste número para atualizar os grupos.");
  const last = await client.from("whatsapp_channel_targets").select("last_synced_at").eq("whatsapp_instance_id", context.instance.id).not("last_synced_at", "is", null).order("last_synced_at", { ascending: false }).limit(1).maybeSingle();
  if (input.force || !last.data || now - Date.parse(last.data.last_synced_at) > listLife) {
    const [groups, channels] = await Promise.allSettled([fetchWhatsappGroups(context), fetchWhatsappNewsletters(context)]);
    if (groups.status === "rejected" && channels.status === "rejected") throw new Error("O WhatsApp não respondeu agora. Tente de novo em instantes.");
  }
  return refreshChatPhotos(client, context, input.organizationId, now);
}

/** Everything the screen lists for one number: groups, channels and Status. */
export async function loadGroupCenter(client: SupabaseClient, context: WhatsappOperationalContext, input: { organizationId: string; agentId: string; agentName: string; agentIds?: string[]; now?: number }): Promise<GroupCenter> {
  const now = input.now ?? Date.now(), instance = context.instance.id, org = input.organizationId;
  const [targets, talks, recent, campaigns, routine, windows, polls, leadStatuses, own, invites, all] = await Promise.all([
    client.from("whatsapp_channel_targets").select("id, target_type, provider_jid, display_name, participant_count, is_admin, enabled, reply_mode, max_replies_per_hour, mute_until, metadata, photo_url, photo_checked_at, last_synced_at").eq("whatsapp_instance_id", instance).limit(1000),
    client.from("conversations").select("id, provider_chat_id, last_message_preview, last_message_at").eq("organization_id", org).eq("whatsapp_instance_id", instance).like("provider_chat_id", "%@g.us").order("last_message_at", { ascending: false }).limit(300),
    client.from("conversation_messages").select("provider_chat_id, direction, message_type, text_content, occurred_at, sender:payload->message->>senderName, group:payload->message->>groupName")
      .eq("organization_id", org).eq("whatsapp_instance_id", instance).like("provider_chat_id", "%@g.us").gte("occurred_at", ago(now, day)).not("message_type", "in", "(ReactionMessage,PollUpdateMessage,error)").order("occurred_at", { ascending: false }).limit(600),
    client.from("whatsapp_traffic_campaigns").select("id, target_ids").eq("organization_id", org).eq("agent_id", input.agentId).eq("status", "active"),
    loadTrafficRoutine(client, org, input.agentId).catch(() => null),
    windowItems(client, context, now),
    client.from("whatsapp_post_stats").select("target_jid").eq("whatsapp_instance_id", instance).eq("extra", "poll").gte("published_at", ago(now, day)),
    client.from("whatsapp_lead_statuses").select("id, lead_id, sender_phone, message_type, caption, posted_at, expires_at, viewed_at, reaction, commented_at, comment_text, last_error, leads(display_name)").eq("organization_id", org).eq("whatsapp_instance_id", instance).gte("posted_at", ago(now, 2 * day)).order("posted_at", { ascending: false }).limit(200),
    client.from("social_stories").select("story_id, title, media_type, published_at, expires_at, metrics, routine_id").eq("organization_id", org).eq("target", "whatsapp_status").eq("account_id", instance).gte("published_at", ago(now, 7 * day)).order("published_at", { ascending: false }).limit(60),
    client.from("whatsapp_group_invites").select("id", { count: "exact", head: true }).eq("whatsapp_instance_id", instance).eq("status", "sent").gte("sent_at", ago(now, day)),
    client.from("whatsapp_channel_targets").select("agent_id, target_type").in("agent_id", [...new Set([input.agentId, ...input.agentIds ?? []])]).limit(5000),
  ]);
  if (targets.error || talks.error) throw new Error("Não foi possível carregar os grupos agora.");

  const talkOf = new Map(((talks.data ?? []) as Row[]).map(talk => [String(talk.provider_chat_id), talk]));
  const messages = new Map<string, Row[]>();
  for (const message of (recent.data ?? []) as unknown as Row[]) { const jid = String(message.provider_chat_id), list = messages.get(jid); if (list) list.push(message); else messages.set(jid, [message]); }
  const onAir = new Set(((polls.data ?? []) as Row[]).map(poll => String(poll.target_jid)));
  const active = (campaigns.data ?? []) as { id: string; target_ids: string[] }[];
  const groupJids = ((targets.data ?? []) as Row[]).filter(target => target.target_type === "group").map(target => String(target.provider_jid));
  const holders = groupJids.length ? await mapOtherGroupResponders(client, { organizationId: org, instanceId: instance, groupJids }).catch(() => new Map()) : new Map();

  const lastOf = (jid: string): GroupChatRow["last"] => {
    const message = messages.get(jid)?.[0];
    if (message) return { text: text(message.text_content) ?? mediaNames[String(message.message_type)] ?? "Mensagem", who: message.direction === "outbound" ? "Você" : text(message.sender)?.split(/\s+/)[0] ?? null, at: iso(message.occurred_at) };
    const talk = talkOf.get(jid);
    return talk?.last_message_at ? { text: text(talk.last_message_preview) ?? "Mensagem", who: null, at: iso(talk.last_message_at) } : null;
  };
  const row = (jid: string, target: Row | null): GroupChatRow => {
    const id = target ? String(target.id) : null, room = roomState(windows, jid, now), roomOn = Boolean(id && routine?.room_enabled && routine.room_target_ids.includes(id));
    const replying = target?.enabled === true && target.reply_mode !== "off";
    return {
      jid, targetId: id, kind: target?.target_type === "newsletter" ? "channel" : "group",
      name: text(target?.display_name) ?? text(messages.get(jid)?.find(message => text(message.group))?.group) ?? "Grupo sem nome", photo: text(target?.photo_url),
      participants: typeof target?.participant_count === "number" ? target.participant_count : null, isAdmin: typeof target?.is_admin === "boolean" ? target.is_admin : null,
      conversationId: talkOf.has(jid) ? String(talkOf.get(jid)!.id) : null, last: lastOf(jid),
      questions: openQuestions((messages.get(jid) ?? []).map(message => ({ inbound: message.direction === "inbound", text: String(message.text_content ?? ""), at: iso(message.occurred_at) })), now),
      reply: replying ? target.reply_mode === "all" ? "all" : "mentions" : "off", replyLimit: typeof target?.max_replies_per_hour === "number" ? target.max_replies_per_hour : 6,
      mutedUntil: target?.mute_until ? iso(target.mute_until) : null, privateInvites: record(target?.metadata).private_invites !== false, room,
      automations: active.filter(campaign => id && campaign.target_ids?.includes(id)).length + Number(roomOn) + Number(replying && !room.open),
      pollOnAir: onAir.has(jid), lockedBy: holders.has(jid) ? describeHolder(holders.get(jid)) : null,
    };
  };
  const known = ((targets.data ?? []) as Row[]).map(target => row(String(target.provider_jid), target)), listed = new Set(known.map(chat => chat.jid));
  const rows = (targets.data ?? []) as Row[], synced = Math.max(0, ...rows.map(target => target.last_synced_at ? Date.parse(String(target.last_synced_at)) : 0));
  const places = new Map<string, { agentId: string; groups: number; channels: number }>();
  for (const target of (all.data ?? []) as { agent_id: string; target_type: string }[]) {
    const place = places.get(target.agent_id) ?? { agentId: target.agent_id, groups: 0, channels: 0 };
    place[target.target_type === "newsletter" ? "channels" : "groups"] += 1; places.set(target.agent_id, place);
  }
  return {
    places: [...places.values()], outdated: now - synced > listLife || rows.some(target => !target.photo_checked_at),
    number: { id: instance, name: context.instance.display_name ?? "WhatsApp", phone: context.instance.phone_number, connected: context.instance.status === "connected" },
    agentName: input.agentName, agentOn: isOperationalAgentEnabled(context),
    chats: [...known, ...[...talkOf.keys()].filter(jid => !listed.has(jid)).map(jid => row(jid, null))],
    leadStatuses: ((leadStatuses.data ?? []) as Row[]).map(status => ({
      id: String(status.id), lead: { id: String(status.lead_id), name: text(record(status.leads).display_name) ?? "Lead", phone: text(status.sender_phone) }, text: text(status.caption) ?? "",
      media: /video/i.test(String(status.message_type)) ? "video" : /image/i.test(String(status.message_type)) ? "image" : null, at: iso(status.posted_at), until: iso(status.expires_at),
      viewedAt: status.viewed_at ? iso(status.viewed_at) : null, reaction: text(status.reaction), comment: text(status.comment_text), commentedAt: status.commented_at ? iso(status.commented_at) : null, views: null, error: text(status.last_error), fromRoutine: false,
    } satisfies StatusEntry)),
    ownStatuses: ((own.data ?? []) as Row[]).map(status => ({
      id: String(status.story_id), lead: null, text: text(status.title) ?? "", media: /video/i.test(String(status.media_type)) ? "video" : /image/i.test(String(status.media_type)) ? "image" : null,
      at: iso(status.published_at), until: iso(status.expires_at), viewedAt: null, reaction: null, comment: null, commentedAt: null,
      // Zero readings means WhatsApp told nothing: it is never shown as "nobody saw".
      views: Number(record(status.metrics).views) > 0 ? Number(record(status.metrics).views) : null, error: null, fromRoutine: Boolean(status.routine_id),
    } satisfies StatusEntry)),
    invitesToday: invites.count ?? 0, checkedAt: new Date(now).toISOString(),
  };
}

function deliveryBubble(row: Row, agentName: string): GroupBubble {
  const body = record(row.payload), track = text(body.track_id), type = String(body.type ?? row.message_type ?? "text"), file = text(body.file);
  const mime = String(body.mimetype ?? type), choices = Array.isArray(body.choices) ? body.choices.map(String) : [], poll = type === "poll";
  const kind = /video/i.test(mime) || /\.mp4(\?|$)/i.test(file ?? "") ? "video" as const : /audio|ptt/i.test(mime) ? "audio" as const : /document/i.test(type) ? "document" as const : "image" as const;
  const by = senderOf(track, /_human$/.test(String(body.track_source ?? "")));
  return {
    id: String(row.id), providerId: messageKey(text(row.provider_message_id)), at: iso(row.created_at), side: "out", who: agentName, by, phone: null, lead: null,
    text: poll ? "" : text(row.text_content) ?? "", media: file && !poll ? { kind, url: /^https:\/\//.test(file) ? file : null, name: text(body.docName) } : null, quoted: null,
    buttons: poll ? [] : choices.map(choice => choice.split("|")[0].trim()).filter(Boolean), poll: poll ? { question: text(row.text_content) ?? "Enquete", options: choices.map(label => ({ label, votes: null })) } : null,
    reactions: [], deleted: false, result: null, state: row.status === "failed" ? "failed" : row.status === "sent" ? "sent" : "sending",
  };
}

/** One group or channel: the conversation, what the automations did there and what each post got. */
export async function loadGroupChat(client: SupabaseClient, context: WhatsappOperationalContext, input: { organizationId: string; jid: string; agentName: string; before?: string | null; now?: number }): Promise<GroupChatView> {
  const now = input.now ?? Date.now(), instance = context.instance.id, org = input.organizationId, size = 60, until = input.before ?? new Date(now + 60_000).toISOString();
  const talk = input.jid.endsWith("@g.us") ? await client.from("conversations").select("id").eq("organization_id", org).eq("whatsapp_instance_id", instance).eq("provider_chat_id", input.jid).maybeSingle() : { data: null };
  const found = talk.data ? await client.from("conversation_messages").select("id, organization_id, conversation_id, lead_id, whatsapp_instance_id, provider, provider_message_id, provider_chat_id, direction, message_type, text_content, payload, occurred_at, created_at")
    .eq("organization_id", org).eq("conversation_id", talk.data.id).lt("occurred_at", until).order("occurred_at", { ascending: false }).limit(size) : { data: [], error: null };
  if (found.error) throw new Error("Não foi possível abrir esta conversa.");
  const rows = (found.data ?? []) as Row[], from = rows.length === size ? iso(rows.at(-1)!.occurred_at) : "2000-01-01T00:00:00.000Z";
  const [sent, stats, windows, invites] = await Promise.all([
    client.from("whatsapp_outbound_deliveries").select("id, created_at, status, message_type, text_content, payload, provider_message_id").eq("whatsapp_instance_id", instance).eq("target", input.jid).gte("created_at", from).lt("created_at", until).neq("status", "prepared").order("created_at", { ascending: false }).limit(size),
    client.from("whatsapp_post_stats").select("key, title, message_ids, kind, reads, views, clicks, answers, reactions, options, choices, published_at").eq("whatsapp_instance_id", instance).eq("target_jid", input.jid).gte("published_at", from).lt("published_at", until).limit(200),
    windowItems(client, context, now),
    client.from("whatsapp_group_invites").select("id, sender_name, status, last_message_at, sent_at").eq("whatsapp_instance_id", instance).eq("group_jid", input.jid).in("status", ["pending", "sent"]).gte("last_message_at", from).limit(60),
  ]);

  const mapped = mapConversationMessages([...rows].reverse());
  const raw = new Map(rows.map(row => [String(row.id), record(record(row.payload).message)]));
  const phoneOf = (id: string) => { const sender = text(raw.get(id)?.sender_pn); return sender?.endsWith("@s.whatsapp.net") ? sender.split("@")[0] : null; };
  const leads = await leadsByPhone(client, org, instance, rows.filter(row => row.direction === "inbound").map(row => phoneOf(String(row.id))).filter((phone): phone is string => Boolean(phone)));
  const nameOf = (id: string) => text(raw.get(id)?.senderName);

  const reactions = new Map<string, Map<string, { emoji: string; who: string }>>();
  const bubbles: GroupBubble[] = [];
  for (const message of mapped) {
    const who = message.direction === "outbound" ? message.author === "ai" ? input.agentName : message.authorLabel || "Equipe" : nameOf(message.id) ?? "Participante";
    if (message.reaction) {
      const target = messageKey(message.reaction.targetProviderMessageId); if (!target) continue;
      const of = reactions.get(target) ?? new Map(); if (message.reaction.emoji) of.set(who, { emoji: message.reaction.emoji, who }); else of.delete(who); reactions.set(target, of); continue;
    }
    if (message.type === "PollUpdateMessage" || /^(PollUpdateMessage|error|ProtocolMessage)$/.test(String(rows.find(row => row.id === message.id)?.message_type))) continue;
    const phone = message.direction === "inbound" ? phoneOf(message.id) : null, kind = message.mediaKind === "unknown" ? null : message.mediaKind;
    const written = message.contact ? `Contato: ${message.contact.name}` : message.location ? message.location.name ?? "Localização" : message.text;
    if (!written && !kind && !message.deleted) continue;
    bubbles.push({
      id: message.id, providerId: messageKey(message.providerMessageId), at: message.occurredAt ?? new Date(now).toISOString(), side: message.direction === "inbound" ? "in" : "out", who,
      by: message.direction === "inbound" ? "person" : message.author === "ai" ? "ai" : message.originSource.startsWith("connected_whatsapp") ? "phone" : "human", phone, lead: phone ? leads.get(phone) ?? null : null,
      text: written, media: kind ? { kind, url: message.mediaUrl, name: message.mediaFileName } : null, quoted: message.quotedMessage ? { who: message.quotedMessage.authorLabel, text: message.quotedMessage.text } : null,
      buttons: [], poll: null, reactions: [], deleted: message.deleted, result: null, state: "sent",
    });
  }
  // What the system sends is not returned by WhatsApp: it is read from our own record, once.
  const seen = new Set(bubbles.map(bubble => bubble.providerId).filter(Boolean));
  for (const row of (sent.data ?? []) as Row[]) if (!seen.has(messageKey(text(row.provider_message_id)))) bubbles.push(deliveryBubble(row, input.agentName));
  for (const stat of (stats.data ?? []) as Row[]) {
    const ids = (Array.isArray(stat.message_ids) ? stat.message_ids : []).map(id => messageKey(String(id))), bubble = bubbles.find(item => item.providerId && ids.includes(item.providerId));
    if (!bubble) continue;
    const number = (value: unknown) => typeof value === "number" ? value : null, choices = record(stat.choices);
    bubble.result = { seen: number(stat.kind === "channel" ? stat.views : stat.reads), clicks: number(stat.clicks), answers: number(stat.answers) };
    if (bubble.poll) bubble.poll.options = bubble.poll.options.map(option => ({ ...option, votes: number(choices[option.label]) ?? (stat.answers === null ? null : 0) }));
  }
  for (const bubble of bubbles) bubble.reactions = bubble.providerId ? [...reactions.get(bubble.providerId)?.values() ?? []] : [];
  bubbles.sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

  const invited = (invites.data ?? []) as Row[], first = (name: unknown) => text(name)?.split(/\s+/)[0] ?? "Uma pessoa";
  const phases: Record<string, [GroupEvent["kind"], string]> = { open: ["open", "A automação abriu a sala de dúvidas"], pre_close: ["warn", "A automação avisou que a sala vai fechar"], close: ["close", "A automação fechou a sala de dúvidas"] };
  const events: GroupEvent[] = [
    ...windows.filter(item => item.jid === input.jid && item.status === "published" && item.publishedAt && item.publishedAt >= from && item.publishedAt < until && phases[item.phase])
      .map(item => ({ id: item.id, at: item.publishedAt!, kind: phases[item.phase][0], text: phases[item.phase][1] })),
    ...invited.map(invite => invite.status === "sent"
      ? { id: String(invite.id), at: iso(invite.sent_at ?? invite.last_message_at), kind: "invited" as const, text: `${first(invite.sender_name)} foi chamado(a) no privado` }
      : { id: String(invite.id), at: iso(invite.last_message_at), kind: "invite" as const, text: `${first(invite.sender_name)} vai ser chamado(a) no privado` }),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return {
    messages: bubbles, events, older: rows.length === size ? from : null, pendingInvites: invited.filter(invite => invite.status === "pending").length,
    repliesToday: bubbles.filter(bubble => bubble.by === "ai" && bubble.at >= ago(now, day)).length,
  };
}

export type ChatAttachment = { kind: "image" | "video" | "audio" | "document"; data: string; name: string };
/** A message typed by a person for the whole group or channel. */
export async function sendGroupMessage(client: SupabaseClient, context: WhatsappOperationalContext, input: { organizationId: string; jid: string; text: string; attachment: ChatAttachment | null; userId: string; userName: string; admin: boolean }) {
  const target = await client.from("whatsapp_channel_targets").select("id").eq("whatsapp_instance_id", context.instance.id).eq("provider_jid", input.jid).maybeSingle();
  const talk = input.jid.endsWith("@g.us") ? await client.from("conversations").select("id").eq("organization_id", input.organizationId).eq("whatsapp_instance_id", context.instance.id).eq("provider_chat_id", input.jid).maybeSingle() : { data: null };
  if (!target.data && !talk.data) throw new Error("Este grupo não pertence ao número escolhido.");
  await sendWhatsappChatMessage(context, { to: input.jid, text: input.text, attachment: input.attachment, trackSource: input.admin ? "connectyhub_admin_human" : "connectyhub_dashboard_human", trackId: `group_human_${input.userId.slice(0, 8)}_${Date.now()}` });
}

/** Opens the question room now and closes it after the chosen minutes. */
export async function openRoomNow(client: SupabaseClient, context: WhatsappOperationalContext, input: { organizationId: string; agentId: string; jid: string; targetId: string; minutes: number; now?: number }) {
  const now = input.now ?? Date.now(), minutes = Math.min(240, Math.max(20, Math.round(input.minutes)));
  const conflict = await findOtherGroupResponder(client, { organizationId: input.organizationId, instanceId: context.instance.id, groupJids: [input.jid] });
  if (conflict) throw new Error(groupResponderConflictMessage(conflict));
  let ready = context;
  if (!context.behavior.allowGroupChats) {
    await enableWhatsappAutomationCapability(client, context, { capability: "groups", enabled: true });
    ready = await resolveClientWhatsappOperationalContext(client, input.organizationId, input.agentId);
  }
  return queueWhatsappGroupWindow(client, ready, { targetId: input.targetId, openScheduledFor: new Date(now).toISOString(), closeScheduledFor: new Date(now + minutes * 60_000).toISOString(), preCloseMinutes: 5, roomReplies: true });
}

/** Brings the closing already planned to this moment; the closing warning is no longer needed. */
export async function closeRoomNow(client: SupabaseClient, context: WhatsappOperationalContext, jid: string, now = Date.now()) {
  const waiting = (await windowItems(client, context, now)).filter(item => item.jid === jid && item.status === "scheduled" && item.scheduledFor).sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!));
  const close = waiting.find(item => item.phase === "close");
  if (!close) throw new Error("Não há sala aberta neste grupo.");
  const warnings = waiting.filter(item => item.phase === "pre_close" && item.scheduledFor! <= close.scheduledFor!).map(item => item.id);
  if (warnings.length) await client.from("content_pipeline_items").update({ status: "archived" }).in("id", warnings).eq("status", "scheduled");
  const moved = await client.from("content_pipeline_items").update({ scheduled_for: new Date(now).toISOString() }).eq("id", close.id).eq("status", "scheduled").select("id").maybeSingle();
  if (moved.error || !moved.data) throw new Error("Não foi possível fechar a sala agora.");
  return close.id;
}
