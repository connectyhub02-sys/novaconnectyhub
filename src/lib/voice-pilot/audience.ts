import type { SupabaseClient } from "@supabase/supabase-js";
import { officialPhone } from "@/lib/meta/whatsapp-policy";
type Lead = {
  phone_number: string;
  display_name: string | null;
  metadata?: {
    whatsapp_opt_out?: unknown;
    opt_out?: { requested_at?: unknown };
    lead_qualification?: { temperature?: string };
    lead_temperature?: string;
  } | null;
};

export function audienceContact(l: Lead, hot: boolean) {
  const m = l.metadata;
  if (m?.whatsapp_opt_out || m?.opt_out?.requested_at) return null;
  if (
    hot &&
    (m?.lead_qualification?.temperature ?? m?.lead_temperature) !== "hot"
  )
    return null;
  try {
    return {
      phone: officialPhone(l.phone_number),
      name: (l.display_name ?? "").trim(),
    };
  } catch {
    return null;
  }
}

export async function readAudience(
  db: SupabaseClient,
  org: string,
  params: URLSearchParams,
  offset: number,
) {
  const line = params.get("line"),
    days = Number(params.get("days"));
  if (
    !line ||
    !/^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.test(line) ||
    ![0, 7, 30, 90].includes(days)
  )
    throw Error("Confira a linha e o período.");
  const owned = await db
    .from("whatsapp_instances")
    .select("id")
    .match({ id: line, organization_id: org, status: "connected" })
    .single();
  if (!owned.data) throw Error("Linha indisponível nesta empresa.");
  let q = db
    .from("conversations")
    .select(
      "id,lead:leads!conversations_lead_id_fkey!inner(display_name,phone_number,metadata),messages:conversation_messages!conversation_messages_conversation_id_fkey!inner(id)",
    )
    .match({
      organization_id: org,
      whatsapp_instance_id: line,
      channel: "whatsapp",
      "lead.organization_id": org,
      "lead.channel": "whatsapp",
      "messages.organization_id": org,
      "messages.whatsapp_instance_id": line,
      "messages.direction": "inbound",
    })
    .neq("lead.status", "archived")
    .not("provider_chat_id", "like", "%@g.us")
    .limit(1, { referencedTable: "messages" });
  if (days)
    q = q.gte(
      "messages.occurred_at",
      new Date(Date.now() - days * 86400000).toISOString(),
    );
  const { data, error } = await q
    .order("last_message_at", { ascending: false })
    .order("id")
    .range(offset, offset + 100);
  if (error)
    throw Error("Não foi possível consultar os atendimentos desta linha.");
  const contacts = new Map<string, { name: string; phone: string }>();
  for (const c of data.slice(0, 100)) {
    const lead = Array.isArray(c.lead) ? c.lead[0] : c.lead;
    if (!lead || !c.messages?.length) continue;
    const item = audienceContact(lead, params.get("hot") === "1");
    if (item && !contacts.has(item.phone)) contacts.set(item.phone, item);
  }
  return {
    contacts: [...contacts.values()],
    next: data.length > 100 ? offset + 100 : null,
  };
}
