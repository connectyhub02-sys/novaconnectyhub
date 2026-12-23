import {policyFor,permits,type VoicePolicy} from "./policy";
import type { SupabaseClient } from "@supabase/supabase-js";

export type VoiceControl = {
  policy?:VoicePolicy|null;
  enabled: boolean;
  receive: boolean;
  outbound: boolean;
  callbacks: boolean;
  muted: boolean;
  /** Grava a ligação e avisa a pessoa logo na saudação. */
  record?: boolean;
  /** null = linha em produção, aberta a qualquer contato. Preenchido = teste com um único número. */
  authorized_phone: string | null;
  remaining: number;
  max_seconds: number;
  expires_at: string;
  session_id: string | null;
  stop_session: string | null;
  heartbeat_at: string | null;
  worker_status: string;
  last_attempt_at: string | null;
  last_seconds: number | null;
  last_result: string | null;
  changed_at: string;
};
export const controlFields =
  "policy,enabled,receive,outbound,callbacks,muted,record,authorized_phone,remaining,max_seconds,expires_at,session_id,stop_session,heartbeat_at,worker_status,last_attempt_at,last_seconds,last_result,changed_at";
export const isLive = (c: VoiceControl) => c.authorized_phone === null;
export const phoneAllowed = (c: VoiceControl, phone: string | null | undefined) => !!phone && (isLive(c) || c.authorized_phone === phone);
export const hasCalls = (c: VoiceControl) => isLive(c) || c.remaining > 0;
export const unexpired = (c: VoiceControl, now = Date.now()) => isLive(c) || Date.parse(c.expires_at) > now;
export function voiceRoute(
  c: VoiceControl | null,
  phone: string,
  now = Date.now(),
) {
  return (
    !!c &&
    phoneAllowed(c, phone) &&
    c.enabled &&
    c.receive && (!c.muted || !!c.session_id) && (!!c.session_id || (hasCalls(c) && permits(policyFor(c.policy),"incoming",new Date(now)))) &&
    unexpired(c, now)
  );
}
export const heartbeatWindow = 35_000;
export const voiceOnline = (c: VoiceControl, now = Date.now()) =>
  !!c.heartbeat_at && Date.parse(c.heartbeat_at) > now - heartbeatWindow;
/** Só entrega a ligação à voz quando há um motor vivo e livre. Sem isso o telefone tocaria sem ninguém atender. */
export function voiceTakesCall(c: VoiceControl | null, phone: string, now = Date.now()) {
  return !!c && !c.session_id && c.worker_status === "ready" && voiceOnline(c, now) && voiceRoute(c, phone, now);
}
/** Por que o motor deve ficar parado. null = deve ficar conectado, mesmo que outras opções mudem. */
export function voiceIdleReason(
  c: VoiceControl,
  now = Date.now(),
): "expired" | "exhausted" | "paused" | null {
  if (!unexpired(c, now)) return "expired";
  if (!hasCalls(c)) return "exhausted";
  const p = policyFor(c.policy);
  // Fora do horário o motor segue conectado: quem decide a ligação é voiceRoute.
  return c.enabled && !c.muted && p.daily > 0 && (c.receive || c.outbound) ? null : "paused";
}
export function voiceStatus(c: VoiceControl, now = Date.now()) {
  const {
    authorized_phone,
    heartbeat_at: _heartbeat,
    worker_status,
    stop_session,
    ...safe
  } = c;
  void _heartbeat;
  const online = voiceOnline(c, now);
  const status =
    !unexpired(c, now)
      ? "expired"
      : !c.enabled
        ? "paused"
        : !online
          ? "offline"
          : c.session_id && stop_session === c.session_id
            ? "stopping"
            : c.session_id
              ? worker_status
              : c.muted || (!c.receive && !c.outbound)
                ? "paused"
                : !hasCalls(c)
                  ? "exhausted"
                  : worker_status;
  return { ...safe, live: isLive(c), ending: authorized_phone?.slice(-4) ?? null, status };
}
export async function readVoiceControl(
  db: SupabaseClient,
  org: string,
  line: string,
) {
  const r = await db
    .from("voice_line_controls")
    .select(controlFields)
    .match({ organization_id: org, line_id: line })
    .maybeSingle();
  if (r.error) throw Error("storage");
  return r.data as VoiceControl | null;
}
/** route: a voz atende. busy: a linha está em outra ligação. managed: linha com voz habilitada. */
export async function voiceDecision(
  db: SupabaseClient,
  org: string,
  line: string,
  phone: string,
) {
  try {
    const c = await readVoiceControl(db, org, line);
    return {
      route: voiceTakesCall(c, phone),
      busy: !!c?.session_id && voiceOnline(c),
      managed: !!c?.enabled && unexpired(c),
    };
  } catch {
    return { route: false, busy: false, managed: false };
  }
}
export function allowOutbound(
  c: VoiceControl | null,
  phone: string,
  callback: boolean,
  now = Date.now(),
) {
  return (
    !!c &&
    c.enabled &&
    c.outbound &&
    (!callback || c.callbacks) &&
    !c.muted &&
    !c.session_id &&
    phoneAllowed(c, phone) &&
    unexpired(c, now)
  );
}
