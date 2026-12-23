import {policyFor,permits,type VoicePolicy} from "./policy";
import type { SupabaseClient } from "@supabase/supabase-js";

export type VoiceControl = {
  policy?:VoicePolicy|null;
  enabled: boolean;
  receive: boolean;
  outbound: boolean;
  callbacks: boolean;
  muted: boolean;
  authorized_phone: string;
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
  "policy,enabled,receive,outbound,callbacks,muted,authorized_phone,remaining,max_seconds,expires_at,session_id,stop_session,heartbeat_at,worker_status,last_attempt_at,last_seconds,last_result,changed_at";
export function voiceRoute(
  c: VoiceControl | null,
  phone: string,
  now = Date.now(),
) {
  return (
    !!c &&
    c.authorized_phone === phone &&
    !!phone &&
    c.enabled &&
    c.receive && (!!c.session_id || (c.remaining>0 && permits(policyFor(c.policy),"incoming",new Date(now)))) &&
    Date.parse(c.expires_at) > now
  );
}
export function voiceStatus(c: VoiceControl, now = Date.now()) {
  const {
    authorized_phone,
    heartbeat_at,
    worker_status,
    stop_session,
    ...safe
  } = c;
  const online = !!heartbeat_at && Date.parse(heartbeat_at) > now - 35000;
  const status =
    Date.parse(c.expires_at) <= now
      ? "expired"
      : !c.enabled
        ? "paused"
        : !online
          ? "offline"
          : c.session_id && stop_session === c.session_id
            ? "stopping"
            : c.session_id
              ? worker_status
              : !c.receive
                ? "paused"
                : c.remaining <= 0
                  ? "exhausted"
                  : worker_status;
  return { ...safe, ending: authorized_phone.slice(-4), status };
}
export type PanelVoiceState = ReturnType<typeof voiceStatus>;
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
export async function routedByVoice(
  db: SupabaseClient,
  org: string,
  line: string,
  phone: string,
) {
  try {
    return voiceRoute(await readVoiceControl(db, org, line), phone);
  } catch {
    return false;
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
    c.authorized_phone === phone &&
    Date.parse(c.expires_at) > now
  );
}
