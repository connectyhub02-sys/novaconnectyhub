/** Atendimento › automations in groups, channels and Status: what the screen shows, without touching the network. */
export type GroupChatKind = "group" | "channel";
export type GroupReply = "off" | "mentions" | "all";
export type RoomState = { open: boolean; until: string | null; next: string | null };
export type GroupChatRow = {
  jid: string; targetId: string | null; kind: GroupChatKind; name: string; photo: string | null; participants: number | null; isAdmin: boolean | null;
  conversationId: string | null; last: { text: string; who: string | null; at: string } | null;
  /** Questions of the last 24 hours nobody of the company answered yet. */
  questions: number; reply: GroupReply; replyLimit: number; mutedUntil: string | null; privateInvites: boolean; room: RoomState;
  /** Automations that are on for this place. */
  automations: number; pollOnAir: boolean; lockedBy: string | null;
};
export type GroupBubble = {
  id: string; providerId: string | null; at: string; side: "in" | "out"; who: string;
  by: "person" | "ai" | "automation" | "publication" | "human" | "phone";
  phone: string | null; lead: { id: string; name: string; conversationId: string | null } | null;
  text: string; media: { kind: "image" | "video" | "audio" | "document" | "sticker"; url: string | null; name: string | null } | null;
  quoted: { who: string | null; text: string } | null; buttons: string[]; poll: { question: string; options: { label: string; votes: number | null }[] } | null;
  reactions: { emoji: string; who: string }[]; deleted: boolean;
  result: { seen: number | null; clicks: number | null; answers: number | null } | null; state: "sent" | "sending" | "failed";
};
export type GroupEvent = { id: string; at: string; kind: "open" | "close" | "warn" | "invite" | "invited" | "post" | "reply"; text: string };
export type StatusEntry = {
  id: string; lead: { id: string; name: string; phone: string | null } | null; text: string; media: "image" | "video" | null; at: string; until: string;
  viewedAt: string | null; reaction: string | null; comment: string | null; commentedAt: string | null; views: number | null; error: string | null; fromRoutine: boolean;
};
export type GroupCenter = {
  number: { id: string; name: string; phone: string | null; connected: boolean }; agentName: string; agentOn: boolean;
  /** How many groups and channels each connected number of the company has. */
  places: { agentId: string; groups: number; channels: number }[];
  /** The list is old or some photos were never looked up. */
  outdated: boolean;
  chats: GroupChatRow[]; leadStatuses: StatusEntry[]; ownStatuses: StatusEntry[]; invitesToday: number; checkedAt: string;
};
export type GroupChatView = { messages: GroupBubble[]; events: GroupEvent[]; older: string | null; pendingInvites: number; repliesToday: number };

const day = 24 * 3600_000;
export const isQuestion = (text: string) => text.includes("?");

/** Questions after the company's last word, inside the last 24 hours. Rows come from the newest to the oldest. */
export function openQuestions(rows: { inbound: boolean; text: string; at: string }[], now: number) {
  let count = 0;
  for (const row of rows) {
    if (!row.inbound || now - Date.parse(row.at) > day) break;
    if (isQuestion(row.text)) count += 1;
  }
  return count;
}

export type WindowItem = { status: string; phase: string; jid: string; scheduledFor: string | null; publishedAt: string | null };
/** The room is open when the last thing done was opening it. */
export function roomState(items: WindowItem[], jid: string, now: number): RoomState {
  const mine = items.filter(item => item.jid === jid && (item.phase === "open" || item.phase === "close"));
  const done = mine.filter(item => item.status === "published" && item.publishedAt).sort((a, b) => b.publishedAt!.localeCompare(a.publishedAt!))[0];
  const waiting = mine.filter(item => item.status === "scheduled" && item.scheduledFor).sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!));
  const close = waiting.find(item => item.phase === "close")?.scheduledFor ?? null;
  // An opening older than a day without its closing was interrupted: the room is not shown as open forever.
  const open = done?.phase === "open" && (Boolean(close) || now - Date.parse(done.publishedAt!) < day);
  return { open, until: open ? close : null, next: waiting.find(item => item.phase === "open")?.scheduledFor ?? null };
}

/** What people asked since the room opened and how much was answered. */
export function roomScore(messages: Pick<GroupBubble, "side" | "by" | "text" | "at">[], openedAt: string | null) {
  const since = messages.filter(message => !openedAt || message.at >= openedAt), asked = since.filter(message => message.side === "in" && isQuestion(message.text)).length;
  return { asked, answered: Math.min(asked, since.filter(message => message.by === "ai" || message.by === "human" || message.by === "phone").length) };
}
const week = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export function weekDays(days: number[]) {
  const list = [...new Set(days)].sort((a, b) => a - b);
  if (list.length === 7) return "Todo dia";
  if (list.length > 2 && list.at(-1)! - list[0] === list.length - 1) return `${week[list[0]]} a ${week[list.at(-1)!].toLowerCase()}`;
  return list.map(day => week[day]).join(", ");
}

/** Brazilian mobiles appear with and without the ninth digit. */
export function phoneForms(phone: string) {
  const digits = phone.replace(/\D/g, ""), found = /^55(\d{2})(9?)(\d{8})$/.exec(digits);
  return found ? [`55${found[1]}${found[3]}`, `55${found[1]}9${found[3]}`] : [digits];
}

/** Who wrote a message that left the company's number, by the mark each part of the system leaves on it. */
export function senderOf(track: string | null, human: boolean): GroupBubble["by"] {
  if (human) return "human";
  if (!track) return "ai";
  if (track.startsWith("social_")) return "publication";
  return /^(campaign|carousel|poll|group_window|newsletter|status|campaign_audio)_/.test(track) ? "automation" : "ai";
}

export type ChatFilter = "all" | "questions" | "live";
export const isLive = (chat: GroupChatRow) => chat.room.open || chat.pollOnAir;
export function filterChats(chats: GroupChatRow[], kind: GroupChatKind, filter: ChatFilter, search: string) {
  const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), wanted = plain(search.trim());
  return chats.filter(chat => chat.kind === kind && (filter === "all" || (filter === "questions" ? chat.questions > 0 : isLive(chat))) && (!wanted || plain(chat.name).includes(wanted)))
    .sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || (b.last?.at ?? "").localeCompare(a.last?.at ?? "") || b.automations - a.automations || a.name.localeCompare(b.name, "pt-BR"));
}
/** The AI may speak in this place right now. */
export const aiAnswers = (chat: GroupChatRow, agentOn: boolean, now: number) => agentOn && chat.reply !== "off" && !(chat.mutedUntil && Date.parse(chat.mutedUntil) > now);
