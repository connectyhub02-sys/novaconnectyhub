import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type MaxNews = { id: string; at: string; kind: "template" | "call"; text: string };
const longest = 2 * 3600_000, summaryWait = 4 * 60_000;
const reasons = { incoming: "Foi o contato que ligou.", requested: "Foi a ligação que você pediu.", commercial: "Foi uma ligação comercial.", callback: "Foi um retorno." } as Record<string, string>;
const length = (s: number) => s < 60 ? `${s} segundos` : `${Math.round(s / 60)} ${Math.round(s / 60) === 1 ? "minuto" : "minutos"}`;

/**
 * What just happened in ConnectyHub and the owner wants to hear at once. Nothing is stored or queued: Max sends the
 * moment he was opened, so what happened while he was off never piles up, and he skips the ids he already told.
 */
export async function maxNews(client: SupabaseClient, units: string[], since: number, now = Date.now()): Promise<MaxNews[]> {
  if (!units.length) return [];
  const from = Math.max(since, now - longest), start = new Date(from).toISOString();
  const [templates, calls] = await Promise.all([
    client.from("meta_whatsapp_template_reviews").select("id,name,status,reason,updated_at").in("organization_id", units).in("status", ["APPROVED", "REJECTED"]).gte("updated_at", start).order("updated_at").limit(20),
    // A call may have begun before Max was opened and ended after.
    client.from("voice_sdr_events").select("id,kind,result,seconds,created_at,lead:leads(display_name)").in("organization_id", units).not("seconds", "is", null).gte("created_at", new Date(from - 15 * 60_000).toISOString()).order("created_at").limit(20),
  ]);
  const news: MaxNews[] = (templates.data ?? []).map(t => ({
    id: `template:${t.id}:${t.status}`, at: t.updated_at, kind: "template",
    text: t.status === "APPROVED" ? `A Meta aprovou o modelo de mensagem "${t.name}". Já dá para usar no disparo.` : `A Meta reprovou o modelo de mensagem "${t.name}".${t.reason ? ` Motivo: ${t.reason}.` : ""}`,
  }));
  const ended = (calls.data ?? []).map(c => ({ ...c, end: Date.parse(c.created_at) + Number(c.seconds) * 1000 })).filter(c => c.end >= from);
  const recordings = ended.length ? await client.from("voice_call_recordings").select("id,status,summary").in("organization_id", units).in("id", ended.map(c => c.id)) : { data: [] };
  for (const c of ended) {
    const recording = (recordings.data ?? []).find(r => r.id === c.id);
    // The summary comes a little after the call. Worth waiting for, but not for long.
    if (recording?.status === "pending" && now - c.end < summaryWait) continue;
    const lead = (Array.isArray(c.lead) ? c.lead[0] : c.lead) as { display_name?: string } | null;
    news.push({ id: `call:${c.id}`, at: new Date(c.end).toISOString(), kind: "call",
      text: `Terminou a ligação da clone Eliane com ${lead?.display_name || "um contato"}: ${c.result}${c.seconds > 0 ? `, ${length(c.seconds)}` : ""}. ${reasons[c.kind] ?? ""}${recording?.status === "ready" && recording.summary ? ` Resumo: ${String(recording.summary).slice(0, 700)}` : ""}` });
  }
  return news.sort((a, b) => a.at.localeCompare(b.at));
}
