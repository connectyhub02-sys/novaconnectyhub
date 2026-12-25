import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { listOperationUnits } from "@/lib/admin/operation-units";

export type MaxAgendaItem = { device: string; id: string; at: string; kind: string; contact: string; goal: string; repeat: string; status: string; result: string | null; updated_at: string };
export type MaxAgendaOrder = { id: string; action: string; item_id: string | null; payload: Record<string, unknown>; state: string; error: string | null; created_at: string };
const kinds = ["call", "video", "expect", "remind", "routine"];
const repeats = ["none", "daily", "weekdays", "weekly"];
const uuid = /^[0-9a-f-]{36}$/;
const clip = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const fail = (what: string): never => { throw new Error(`Não foi possível ${what}.`); };

/** The computer sends its commitments and takes what was asked on the screen. The timer never depends on this. */
export async function syncMaxAgenda(client: SupabaseClient, input: Record<string, unknown>, device: string) {
  const now = new Date().toISOString();
  if (Array.isArray(input.items)) {
    const rows = (input.items as Record<string, unknown>[]).slice(0, 300).flatMap(i => {
      const id = clip(i.id, 60), at = new Date(Number(i.at));
      if (id.length < 2 || !Number.isFinite(at.getTime()) || !kinds.includes(String(i.kind))) return [];
      return [{ device, id, at: at.toISOString(), kind: i.kind, contact: clip(i.contact, 160), goal: clip(i.goal, 500), repeat: clip(i.repeat, 40) || "none", status: clip(i.status, 20) || "pending", result: clip(i.result, 600) || null, updated_at: now }];
    });
    if (rows.length && (await client.from("max_agenda_items").upsert(rows, { onConflict: "device,id" })).error) fail("guardar os compromissos do Max");
  }
  for (const done of (Array.isArray(input.applied) ? input.applied : []).slice(0, 50) as Record<string, unknown>[]) {
    if (!uuid.test(String(done?.id))) continue;
    const { error } = await client.from("max_agenda_orders").update({ state: done.ok === true ? "done" : "refused", error: done.ok === true ? null : clip(done.error, 400), finished_at: now })
      .eq("id", String(done.id)).eq("device", device).eq("state", "waiting");
    if (error) fail("registrar o pedido");
  }
  const [orders, units] = await Promise.all([
    client.from("max_agenda_orders").select("id,action,item_id,payload").eq("device", device).eq("state", "waiting").order("created_at").limit(20),
    listOperationUnits().catch(() => []),
  ]);
  if (orders.error) fail("ler os pedidos da Agenda");
  // Appointments with customers of ConnectyHub itself, so that Max knows the day of the owner.
  let bookings: unknown[] = [];
  if (units.length) {
    const { data } = await client.from("customer_agenda_bookings")
      .select("id,starts_at,ends_at,confirmed_at,google_meet_url,lead:leads(display_name),resource:customer_agenda_resources(name,service_name)")
      .in("organization_id", units.map(u => u.id)).eq("status", "booked").gt("ends_at", now).lt("starts_at", new Date(Date.now() + 14 * 86_400_000).toISOString())
      .order("starts_at").limit(40);
    bookings = (data ?? []).map(b => {
      const lead = b.lead as unknown as { display_name?: string } | null, resource = b.resource as unknown as { name?: string; service_name?: string } | null;
      return { id: b.id, at: Date.parse(b.starts_at), with: lead?.display_name ?? "contato", what: resource?.service_name ?? resource?.name ?? "atendimento", confirmed: Boolean(b.confirmed_at), meet: b.google_meet_url ?? null };
    });
  }
  return { orders: orders.data ?? [], bookings };
}

export async function readMaxAgenda(client: SupabaseClient) {
  const { data: device } = await client.from("max_internal_identity").select("id,display_name,last_seen_at").is("revoked_at", null).eq("full_access", true)
    .order("last_seen_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  if (!device) return { device: null, items: [], orders: [] };
  const [items, orders] = await Promise.all([
    client.from("max_agenda_items").select("device,id,at,kind,contact,goal,repeat,status,result,updated_at").eq("device", device.id).order("at", { ascending: false }).limit(300),
    client.from("max_agenda_orders").select("id,action,item_id,payload,state,error,created_at").eq("device", device.id).order("created_at", { ascending: false }).limit(20),
  ]);
  if (items.error || orders.error) fail("ler os compromissos do Max");
  return { device: { id: device.id as string, name: device.display_name as string, seenAt: device.last_seen_at as string | null }, items: (items.data ?? []) as MaxAgendaItem[], orders: (orders.data ?? []) as MaxAgendaOrder[] };
}
export type MaxAgenda = Awaited<ReturnType<typeof readMaxAgenda>>;

/** What the screen may ask. Max applies it within two minutes and answers with the result. */
export function parseMaxAgendaOrder(body: Record<string, unknown>, now = Date.now()): { action: string; item_id: string | null; payload: Record<string, unknown> } | string {
  const action = String(body.action);
  const time = () => { const at = Date.parse(String(body.at)); return Number.isFinite(at) && at > now ? at : null; };
  if (action === "add") {
    const at = time(), kind = String(body.kind), goal = clip(body.goal, 500), contact = clip(body.contact, 160), repeat = String(body.repeat ?? "none");
    if (!at) return "Escolha uma data e hora que ainda não passou.";
    if (!["remind", "call", "expect"].includes(kind)) return "Escolha o tipo de compromisso.";
    if (goal.length < 2) return "Escreva o assunto.";
    if (kind !== "remind" && !contact) return "Informe o nome ou o telefone da pessoa.";
    if (!repeats.includes(repeat) || (repeat !== "none" && kind !== "remind")) return "Só lembretes podem se repetir.";
    return { action, item_id: null, payload: { at, kind, goal, repeat, ...(kind === "remind" ? {} : { contact }) } };
  }
  const item = clip(body.id, 60);
  if (item.length < 2) return "Escolha o compromisso.";
  if (action === "reschedule") { const at = time(); return at ? { action, item_id: item, payload: { at } } : "Escolha uma data e hora que ainda não passou."; }
  return ["cancel", "run", "pause", "resume"].includes(action) ? { action, item_id: item, payload: {} } : "Pedido inválido.";
}
