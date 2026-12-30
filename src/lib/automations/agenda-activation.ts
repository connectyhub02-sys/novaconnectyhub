import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgendaResource } from "./agenda";
import { bookablePool } from "./agenda-pool";
import { chargeRules } from "./agenda-charge-view";

export const agendaDisabledMessage = "O agendamento online está desativado nesta empresa. Solicite atendimento para combinar os próximos passos.";

export async function readAgendaActivation(client: SupabaseClient, companyId: string) {
  const { data, error } = await client.from("customer_agenda_settings")
    .select("enabled,timezone,default_resource_id,store_booking_channel,store_table_button,join_tables,whatsapp_enabled,booking_agent_id,charges_allowed").eq("organization_id", companyId).maybeSingle();
  if (error) throw new Error("Não foi possível verificar a agenda da empresa.");
  return {
    storeChannel: data?.store_booking_channel === "both" ? "both" as const : data?.store_booking_channel === "whatsapp" ? "whatsapp" as const : "direct" as const,
    tableButton: data?.store_table_button === true,
    chargesAllowed: data?.charges_allowed === true,
    joinTables: data?.join_tables === true,
    whatsappEnabled: data?.whatsapp_enabled !== false,
    bookingAgentId: data?.booking_agent_id as string | null | undefined,
    defaultResourceId: data?.default_resource_id ?? null,
    enabled: data?.enabled === true,
    timezone: data?.timezone ?? "America/Sao_Paulo",
  };
}

/** A service that everyone pays to reserve is arranged on WhatsApp, where the price is explained and the Pix is sent. */
export const paidBookingMessage = "Este atendimento é reservado com Pix. Peça o horário pelo WhatsApp da empresa.";
export const paidByAll = (settings: { chargesAllowed: boolean }, pool: readonly AgendaResource[]) => settings.chargesAllowed && chargeRules(pool)?.audience === "all";

type BookableResource = { id: string; enabled: boolean; weekly_hours: unknown[] | null };

/**
 * Item link first, then the company default. A company with exactly one
 * enabled calendar with hours needs no extra setup: that calendar is the
 * default, for WhatsApp and the public page alike.
 */
export function resolveAgendaResourceId(itemResourceId: string | null | undefined, defaultResourceId: string | null, resources: readonly BookableResource[]) {
  if (itemResourceId) return itemResourceId;
  if (defaultResourceId) return defaultResourceId;
  const bookable = resources.filter(resource => resource.enabled && resource.weekly_hours?.length);
  return bookable.length === 1 ? bookable[0].id : null;
}

export async function resolveCompanyAgendaResourceId(client: SupabaseClient, companyId: string, itemResourceId: string | null | undefined, defaultResourceId: string | null) {
  if (itemResourceId || defaultResourceId) return itemResourceId || defaultResourceId;
  return (await companyAgendaPool(client, companyId, null, null))[0]?.id ?? null;
}

/** Every table or person that can take a booking for this item. */
export async function companyAgendaPool(client: SupabaseClient, companyId: string, itemResourceId: string | null | undefined, defaultResourceId: string | null) {
  const { data, error } = await client.from("customer_agenda_resources").select("*").eq("organization_id", companyId).eq("enabled", true);
  if (error) throw new Error("Não foi possível verificar a agenda da empresa.");
  return bookablePool(itemResourceId, defaultResourceId, (data ?? []) as AgendaResource[]);
}

export async function requireAgendaActivation(client: SupabaseClient, companyId: string) {
  const settings = await readAgendaActivation(client, companyId);
  if (!settings.enabled) throw new Error(agendaDisabledMessage);
  return settings;
}
