import type { SupabaseClient } from "@supabase/supabase-js";
import { voiceCredit } from "./billing";
import { callVoice, standardVoices } from "./call-voice";
import { voiceChecks, voiceVerdict } from "./health";
import { voiceStatus, type VoiceControl } from "./line-control";
import { dayStart } from "./policy";

/** Estado da linha para o painel, com o que falta para a próxima ligação ser atendida. */
export async function receiverView(db: SupabaseClient, org: string, line: string, control: VoiceControl, now = Date.now()) {
  const [instance, events] = await Promise.all([
    db.from("whatsapp_instances").select("metadata").match({ id: line, organization_id: org, status: "connected" }).maybeSingle(),
    db.from("voice_sdr_events").select("seconds,reserved").match({ organization_id: org, line_id: line }).gt("reserved", 0).gte("created_at", dayStart(now)).limit(200),
  ]);
  const behavior = instance.data?.metadata?.behavior_config as { audioVoiceId?: string; agentEnabled?: boolean } | undefined;
  const voice = behavior?.audioVoiceId?.trim();
  const [call, credit] = await Promise.all([callVoice(db, org, voice), voiceCredit(db, org).catch(() => null)]);
  const used = (events.data ?? []).reduce((n, r) => n + (r.seconds ?? r.reserved), 0);
  const checks = voiceChecks(control, {
    voice: !!voice, consent: !!call.id, credit: credit?.enough, agent: !!instance.data?.metadata?.agent_id && behavior?.agentEnabled === true, used,
  }, now);
  return { ...voiceStatus(control, now), voice: call.kind, maleVoice: call.id === standardVoices.male, price: credit && !credit.free ? credit.price : null, used, checks, verdict: voiceVerdict(control, checks, now) };
}
export type PanelVoiceState = Awaited<ReturnType<typeof receiverView>>;
