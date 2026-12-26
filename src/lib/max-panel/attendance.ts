import type { SupabaseClient } from "@supabase/supabase-js";
import { HEAD_OFFICE_SLUG } from "@/lib/admin/operation-units";

type Meta = Record<string, unknown> | null;
type Chat = { id: string; organization_id: string; channel: string; lead_id: string | null; last_message_preview: string | null; last_message_at: string | null; metadata: Meta;
  lead: { id: string; display_name: string | null; phone_number: string | null; status: string; metadata: Meta } | null };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const channels: Record<string, string> = { whatsapp: "WhatsApp", instagram_direct: "Instagram", facebook_messenger: "Messenger" };
const kinds: [RegExp, string][] = [[/audio|ptt/i, "[áudio]"], [/image/i, "[imagem]"], [/video/i, "[vídeo]"], [/document/i, "[documento]"], [/sticker/i, "[figurinha]"], [/reaction/i, "[reação]"], [/^call$/i, "[ligação]"], [/location/i, "[localização]"]];
const columns = "id,organization_id,channel,lead_id,last_message_preview,last_message_at,metadata,lead:leads(id,display_name,phone_number,status,metadata)";

/** Who is answering now: a person who took it over, or the agent. An expired takeover is the agent again. */
export function attendedBy(metadata: Meta, now = Date.now()) {
  const human = metadata?.human_intervention as { active?: boolean; paused_until?: string | null; reason?: string } | undefined;
  if (!human?.active || (human.paused_until && Date.parse(human.paused_until) <= now)) return "agente";
  return human.reason === "social_blocked" ? "bloqueada" : "pessoa";
}
const describe = (c: Chat) => ({ conversationId: c.id, leadId: c.lead?.id ?? c.lead_id, name: c.lead?.display_name ?? "Sem nome", phone: c.lead?.phone_number ?? null, channel: channels[c.channel] ?? c.channel,
  attendedBy: attendedBy(c.metadata), ...(c.lead?.metadata?.whatsapp_blocked_at ? { blocked: true } : {}), lastAt: c.last_message_at, last: c.last_message_preview?.slice(0, 160) ?? null });

/** The Atendimento screen in a size Max can hold: the inbox, or one conversation with its messages. */
export async function maxConversations(client: SupabaseClient, input: { organizationId?: string; query?: string }) {
  const company = input.organizationId ? client.from("organizations").select("id,name").eq("id", input.organizationId) : client.from("organizations").select("id,name").eq("slug", HEAD_OFFICE_SLUG);
  const { data: org } = await company.maybeSingle<{ id: string; name: string }>();
  if (!org) return { found: false };
  const query = input.query?.trim() ?? "";
  const base = () => client.from("conversations").select(columns).eq("organization_id", org.id).neq("status", "archived");
  if (uuid.test(query)) {
    const { data: chat, error } = await base().eq("id", query).maybeSingle<Chat>();
    if (error) throw new Error("Conversa indisponível.");
    if (!chat) return { found: false };
    const { data, error: failed } = await client.from("conversation_messages").select("direction,message_type,text_content,occurred_at,payload->>delivery_source").eq("organization_id", org.id).eq("conversation_id", chat.id)
      .order("occurred_at", { ascending: false }).limit(40).returns<{ direction: string; message_type: string; text_content: string | null; occurred_at: string; delivery_source: string | null }[]>();
    if (failed) throw new Error("Mensagens indisponíveis.");
    return { found: true, company: org.name, conversation: describe(chat), messages: (data ?? []).reverse().map(m => ({ from: m.direction === "inbound" ? "contato" : m.delivery_source?.includes("manual") ? "pessoa da equipe" : "agente", at: m.occurred_at,
      text: [kinds.find(([kind]) => kind.test(m.message_type))?.[1], m.text_content?.slice(0, 700)].filter(Boolean).join(" ") || "[sem texto]" })) };
  }
  let list = base().order("last_message_at", { ascending: false, nullsFirst: false }).limit(80);
  if (query) {
    const digits = query.replace(/\D/g, ""), word = query.replace(/[\\%_,()."]/g, " ").trim();
    const leads = await client.from("leads").select("id").eq("organization_id", org.id).neq("status", "archived").or(digits.length >= 4 ? `phone_number.like.%${digits.slice(-8)}` : `display_name.ilike.%${word}%`).limit(60);
    if (leads.error) throw new Error("Contatos indisponíveis.");
    if (!leads.data?.length) return { found: false, company: org.name };
    list = list.in("lead_id", leads.data.map(l => l.id as string));
  }
  const { data, error } = await list.returns<Chat[]>();
  if (error) throw new Error("Atendimento indisponível.");
  return { found: true, company: org.name, organizationId: org.id, conversations: (data ?? []).filter(c => c.metadata?.is_group_chat !== true).slice(0, 25).map(describe) };
}
