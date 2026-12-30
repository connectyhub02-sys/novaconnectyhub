import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClientSalesCatalogItem } from "./shared";
import { buildSalesCatalogStoreProductUrl } from "./public-urls";
import { paidByAll, readAgendaActivation } from "@/lib/automations/agenda-activation";
import { bookablePool } from "@/lib/automations/agenda-pool";
import type { AgendaResource } from "@/lib/automations/agenda";
import { normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";
import { activityAppointmentLabel } from "@/lib/whatsapp/activity-profile";
import { getAgentPromptTemplate } from "@/lib/whatsapp/agent-prompt-templates";
import { getCompanyActivity } from "@/lib/client-os/business-activity";

type Channel = { id: string; phone: string; agent: string };
type Constraints = Pick<ClientSalesCatalogItem,"assignedAgentIds"|"assignedWhatsappInstanceIds"|"sourceWhatsappInstanceId">;
type Origin = { organizationId: string; conversationId: string | null; agentId: string | null };

// An existing conversation is authoritative, even if that channel has been disconnected.
// Do not silently switch to another seller or pass private tracking parameters to WhatsApp.
export function selectBookingChannel(channels: Channel[], original: string | null, agentId: string | null, item?: Constraints) {
  const eligible = channels.filter(c => (!original || original === c.id) &&
    (original || !agentId || agentId === c.agent) &&
    (!item || (!item.assignedAgentIds.length && !item.assignedWhatsappInstanceIds.length)
      || item.assignedAgentIds.includes(c.agent) || item.assignedWhatsappInstanceIds.includes(c.id)));
  return eligible.find(c => c.id === item?.sourceWhatsappInstanceId) ?? eligible[0];
}

export async function loadStoreBooking(client: SupabaseClient, origin: Origin):Promise<StoreBooking> {
  const org = origin.organizationId;
  const config = await readAgendaActivation(client, org);
  if (!config.enabled) return null;
  const both = config.storeChannel === "both";
  const direct = config.storeChannel !== "whatsapp";
  const priced = config.chargesAllowed ? (await client.from("customer_agenda_resources").select("*").eq("organization_id", org).eq("enabled", true)).data as AgendaResource[] | null : null;
  const paid = priced?.some(r => paidByAll(config, [r])) ? (resourceId?: string | null) => paidByAll(config, bookablePool(resourceId, config.defaultResourceId, priced)) : undefined;
  if (direct && !both && !config.tableButton && !paid) return { direct };
  if (!config.whatsappEnabled) return { direct, ...(paid && { paid }) };
  const [instances, agents, conversation, tables, activity] = await Promise.all([
    client.from("whatsapp_instances").select("id,phone_number,metadata").eq("organization_id",org)
      .eq("status","connected").not("phone_number","is",null).order("connected_at",{ascending:false,nullsFirst:false}),
    client.from("agent_registry").select("id,metadata").eq("organization_id",org).neq("status","archived"),
    origin.conversationId ? client.from("conversations").select("whatsapp_instance_id,metadata").eq("organization_id",org)
      .eq("id",origin.conversationId).eq("channel","whatsapp").maybeSingle() : null,
    config.tableButton ? client.from("customer_agenda_resources").select("weekly_hours")
      .eq("organization_id",org).eq("kind","table").eq("enabled",true) : null,
    direct && !both ? null : getCompanyActivity(client,org).catch(() => null),
  ]);
  const original = conversation?.data?.whatsapp_instance_id ?? conversation?.data?.metadata?.whatsapp_instance_id;
  if (origin.conversationId && !original) return { direct, ...(paid && { paid }) };
  if(instances.data?.some(i=>i.metadata?.admin_whatsapp===true)){
    const internal=await client.rpc("agenda_internal_channel_agents",{p_org:org}).select("id,metadata");
    if(Array.isArray(internal.data)) agents.data?.push(...internal.data);
  }
  const active = new Set(agents.data?.filter(a => !a.metadata?.controls_all_whatsapp_agents &&
    normalizeWhatsappBehaviorSettings(a.metadata?.whatsapp_behavior_config).agentEnabled).map(a=>a.id));
  const channels: Channel[] = [];
  for (const row of instances.data ?? []) {
    const agent = row.metadata?.agent_id;
    const phone = String(row.phone_number ?? "").replace(/\D/g,"");
    if (!agent || !active.has(agent) || (config.bookingAgentId && config.bookingAgentId !== agent) || !/^\d{10,15}$/.test(phone)) continue;
    channels.push({id:row.id, agent, phone});
  }
  function href(message: string, item?: Constraints) {
    const channel = selectBookingChannel(channels,original ?? null,origin.agentId,item);
    return channel ? `https://wa.me/${channel.phone}?text=${encodeURIComponent(message)}` : null;
  }
  return {
    direct, activity, ...(both ? {both} : {}), ...(paid && { paid }),
    tableHref: tables?.data?.some(t=>t.weekly_hours?.length)
      ? href("Olá! Quero reservar uma mesa. Quais são os horários disponíveis?") : null,
    itemHref: href,
  };
}

export type StoreBooking = {
  direct:boolean;
  /** Items everyone pays to reserve: only WhatsApp takes them. */
  paid?:(resourceId?:string|null)=>boolean;
  both?:boolean;
  activity?:Awaited<ReturnType<typeof getCompanyActivity>> | null;
  itemHref?:(message:string,item?:Constraints)=>string|null;
  tableHref?:string|null;
} | null;
export function storeAppointment(item: ClientSalesCatalogItem, storeSlug: string, booking: StoreBooking) {
  if (item.salesDestination !== "appointment") return undefined;
  const label = activityAppointmentLabel(getAgentPromptTemplate(item.activityProfile?.templateId ?? booking?.activity).id);
  const paid = !!booking?.paid?.(item.fulfillment?.agendaResourceId);
  if (!booking || (booking.direct && !booking.both && !paid)) return { enabled: !!booking, label };
  const url = buildSalesCatalogStoreProductUrl({storeSlug,productId:item.id});
  const title = item.title.replace(/\s+/g," ").trim();
  const whatsappHref = booking.itemHref?.(`Olá! Quero ${label.toLowerCase()}.\nItem: ${title}\nReferência da agenda: ${url}`, item) ?? null;
  if (booking.direct && !paid) return {enabled:true, label, whatsappHref};
  return { enabled:false, label:label+" pelo WhatsApp", whatsappHref, whatsappOnly:true };
}
