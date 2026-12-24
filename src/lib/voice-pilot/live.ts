import type { SupabaseClient } from "@supabase/supabase-js";
import { heartbeatWindow } from "./line-control";
import { policyFor, minutesFor, type Kind } from "./policy";

export type LiveLine = { who: "agent" | "contact"; at: number; text: string };
/** O que o motor mantém em voice_line_controls.live_call. lines ausente = conversa não acompanhada. */
export type LiveCall = { event: string; since?: string; lines?: LiveLine[] };
const keep = 120;
export const addLine = (call: LiveCall, who: LiveLine["who"], text: string, now = Date.now()): LiveCall => {
  const clean = text.trim().slice(0, 600);
  if (!clean || !call.lines) return call;
  const at = call.since ? Math.max(0, Math.round((now - Date.parse(call.since)) / 1000)) : 0;
  return { ...call, lines: [...call.lines, { who, at, text: clean }].slice(-keep) };
};

/** Ligações em curso da empresa, em todos os números. A conversa só vai para quem administra. */
export async function liveCalls(db: SupabaseClient, org: string, manages: boolean, now = Date.now()) {
  const rows = await db.from("voice_line_controls").select("line_id,session_id,stop_session,changed_at,worker_status,policy,live_call")
    .eq("organization_id", org).not("session_id", "is", null).gt("heartbeat_at", new Date(now - heartbeatWindow).toISOString()).limit(20);
  if (rows.error) throw Error("storage");
  if (!rows.data.length) return [];
  const calls = rows.data.map((r) => ({ ...r, live: r.live_call as LiveCall | null }));
  const ids = calls.flatMap((c) => (c.live?.event ? [c.live.event] : []));
  const [events, lines] = await Promise.all([
    ids.length ? db.from("voice_sdr_events").select("id,kind,reserved,lead:leads(display_name,phone_number)").eq("organization_id", org).in("id", ids) : { data: [], error: null },
    db.from("whatsapp_instances").select("id,display_name,phone_number").eq("organization_id", org).in("id", calls.map((c) => c.line_id)),
  ]);
  return calls.map((c) => {
    const event = events.data?.find((e) => e.id === c.live?.event);
    const lead = (Array.isArray(event?.lead) ? event.lead[0] : event?.lead) as { display_name?: string; phone_number?: string } | undefined;
    const own = lines.data?.find((l) => l.id === c.line_id);
    const since = c.live?.since;
    return {
      session: c.session_id as string, line: c.line_id as string, revision: c.changed_at as string,
      number: own?.display_name || "WhatsApp " + (own?.phone_number?.slice(-4) ?? ""),
      name: lead?.display_name ?? null, ending: lead?.phone_number?.slice(-4) ?? null,
      inbound: event?.kind === "incoming",
      status: c.stop_session === c.session_id ? "stopping" as const : since ? "active" as const : "ringing" as const,
      seconds: since ? Math.max(0, Math.round((now - Date.parse(since)) / 1000)) : null,
      limit: event ? event.reserved || minutesFor(policyFor(c.policy), event.kind as Kind) * 60 : null,
      lines: manages ? c.live?.lines ?? null : null, manages,
    };
  });
}
export type PanelLiveCall = Awaited<ReturnType<typeof liveCalls>>[number];
