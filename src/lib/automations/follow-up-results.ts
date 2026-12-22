import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
export type FollowUpKind = "recovery" | "conversation" | "return" | "post_sale" | "birthday" | "browse" | "reactivation" | "recommendation";
export type FollowUpResultRow = { kind: FollowUpKind; label: string; sent: number; replied: number; sales: number; revenue: number };

const labels: Record<FollowUpKind, string> = {
  recovery: "Pagamento pendente",
  conversation: "Retomada de conversa",
  return: "Retornos programados",
  post_sale: "Pós-venda",
  birthday: "Aniversário",
  browse: "Navegou e não comprou",
  reactivation: "Reativação",
  recommendation: "Recomendação",
};
const hour = 3600_000;
const replyWindowMs = 48 * hour;
const saleWindowMs = 7 * 24 * hour;
const money = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value !== "string" || !value.trim()) return 0;
  const clean = value.replace(/[^0-9,.-]/g, "");
  const parsed = Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function followUpKind(dispatch: Row): FollowUpKind {
  const data = (dispatch.event_data ?? {}) as Row;
  if (dispatch.journey === "recommendation") return data.browseProductId ? "browse" : data.reactivation ? "reactivation" : "recommendation";
  return (dispatch.journey as FollowUpKind) ?? "conversation";
}

/**
 * What the follow-ups did in the period: messages accepted by WhatsApp, leads who answered within 48 h,
 * and paid orders credited to the last follow-up the lead received up to 7 days before paying
 * (a pending-payment recovery is credited to its own order).
 */
export function summarizeFollowUpResults(dispatches: Row[], inbound: Row[], orders: Row[]): { rows: FollowUpResultRow[]; revenue: number; sales: number } {
  const byKind = new Map<FollowUpKind, FollowUpResultRow>();
  const row = (kind: FollowUpKind) => {
    if (!byKind.has(kind)) byKind.set(kind, { kind, label: labels[kind], sent: 0, replied: 0, sales: 0, revenue: 0 });
    return byKind.get(kind)!;
  };
  const sent = dispatches.filter(dispatch => dispatch.status === "sent" && dispatch.sent_at)
    .map(dispatch => ({ lead_id: dispatch.lead_id as string, event_data: (dispatch.event_data ?? {}) as Row,
      at: Date.parse(dispatch.sent_at as string), kind: followUpKind(dispatch) }))
    .sort((a, b) => a.at - b.at);
  const inboundByLead = new Map<unknown, number[]>();
  for (const message of inbound) {
    const times = inboundByLead.get(message.lead_id) ?? [];
    times.push(Date.parse(message.occurred_at as string));
    inboundByLead.set(message.lead_id, times);
  }
  const sentByLead = new Map<unknown, typeof sent>();
  for (const dispatch of sent) {
    const touches = sentByLead.get(dispatch.lead_id) ?? [];
    touches.push(dispatch);
    sentByLead.set(dispatch.lead_id, touches);
    const entry = row(dispatch.kind);
    entry.sent += 1;
    const answered = inboundByLead.get(dispatch.lead_id)?.some(at => at > dispatch.at && at <= dispatch.at + replyWindowMs);
    if (answered) entry.replied += 1;
  }
  let revenue = 0;
  let sales = 0;
  for (const order of orders) {
    const paidAt = Date.parse((order.paid_at ?? order.updated_at ?? order.created_at) as string);
    const contacts = sentByLead.get(order.lead_id) ?? [];
    const direct = contacts.filter(dispatch => dispatch.kind === "recovery" && dispatch.event_data.salesCatalogOrderId === order.id && dispatch.at <= paidAt).at(-1);
    const touch = direct ?? contacts.filter(dispatch => dispatch.at <= paidAt && dispatch.at >= paidAt - saleWindowMs).at(-1);
    if (!touch) continue;
    const value = money(order.total);
    const entry = row(touch.kind);
    entry.sales += 1;
    entry.revenue = Math.round((entry.revenue + value) * 100) / 100;
    revenue = Math.round((revenue + value) * 100) / 100;
    sales += 1;
  }
  const order: FollowUpKind[] = ["recovery", "return", "post_sale", "browse", "reactivation", "birthday", "conversation", "recommendation"];
  return { rows: order.filter(kind => byKind.has(kind)).map(kind => byKind.get(kind)!), revenue, sales };
}

export async function loadFollowUpResults(client: SupabaseClient, organizationId: string, days = 30, now = new Date()) {
  const since = new Date(now.getTime() - days * 24 * hour).toISOString();
  async function pages(query:(start:number,end:number)=>PromiseLike<{data:Row[]|null;error:unknown}>) {
    const rows:Row[]=[];
    for(let start=0;;start+=500){
      const {data,error}=await query(start,start+499);
      if(error || !data) throw new Error("Não foi possível carregar os resultados.");
      rows.push(...data);
      if(data.length<500) return rows;
    }
  }
  const dispatches=await pages((start,end)=>client.from("automation_dispatches").select("lead_id,journey,status,sent_at,event_data")
    .eq("organization_id", organizationId).eq("status","sent").gte("sent_at",since).lte("sent_at",now.toISOString())
    .order("id").range(start,end));
  const leads = [...new Set(dispatches.map(dispatch => dispatch.lead_id as string))];
  const messages:Row[]=[], sales:Row[]=[];
  // Keep PostgREST URLs small and read every page instead of silently clipping totals.
  for(let offset=0;offset<leads.length;offset+=80){
    const group=leads.slice(offset,offset+80);
    const [inbound,orders]=await Promise.all([
      pages((start,end)=>client.from("conversation_messages").select("lead_id,occurred_at")
        .eq("organization_id",organizationId).eq("direction","inbound").in("lead_id",group).gte("occurred_at",since).order("id").range(start,end)),
      pages((start,end)=>client.from("sales_catalog_orders").select("id,lead_id,total,created_at,updated_at")
        .eq("organization_id",organizationId).eq("payment_status","confirmed").in("lead_id",group).gte("updated_at",since).order("id").range(start,end)),
    ]);
    messages.push(...inbound);
    for(let i=0;i<orders.length;i+=80){
      const batch=orders.slice(i,i+80);
      const paid=await pages((start,end)=>client.from("sales_catalog_payment_sessions").select("order_id,paid_at")
        .eq("organization_id",organizationId).in("order_id",batch.map(order=>order.id as string)).eq("status","approved").order("id").range(start,end));
      const paidAt = new Map(paid.map(session => [session.order_id,session.paid_at]));
      sales.push(...batch.map(order=>({...order,paid_at:paidAt.get(order.id)??null})));
    }
  }
  return { days, ...summarizeFollowUpResults(dispatches,messages,sales) };
}
