import type { SupabaseClient } from "@supabase/supabase-js";

/** Vozes públicas do serviço de voz, usadas quando a voz do agente não funciona em ligações. */
export const standardVoices = { female: "EXAVITQu4vr4xnSDxMaL", male: "cjVigY5qzO86Huf0OWal" } as const;
const maleEconomy = new Set(["gemini:puck", "gemini:charon", "gemini:iapetus", "gemini:orus"]);
export const standardVoiceFor = (saved: string) => (maleEconomy.has(saved.toLowerCase()) ? standardVoices.male : standardVoices.female);

export type CallVoice =
  /** clone: voz própria autorizada. premium: voz pública do catálogo. standard: a do agente não liga, usa a pública parecida. */
  | { id: string; kind: "clone" | "premium" | "standard" }
  /** Voz clonada sem autorização, de outra empresa ou ainda não pronta: nunca é usada. */
  | { id: null; kind: "missing" | "blocked" };

/** A voz do agente vale para as ligações. Uma voz clonada só fala pela empresa dona dela e com autorização. */
export async function callVoice(db: SupabaseClient, org: string, saved: string | null | undefined): Promise<CallVoice> {
  const id = saved?.trim() ?? "";
  if (!id) return { id: null, kind: "missing" };
  if (id.startsWith("gemini:")) return { id: standardVoiceFor(id), kind: "standard" };
  if (id === standardVoices.female || id === standardVoices.male) return { id, kind: "premium" };
  const { data, error } = await db.from("customer_voices").select("organization_id,consent_status,status").eq("provider_voice_id", id).limit(20);
  if (error) throw Error("storage");
  const own = (data ?? []).filter((v) => v.organization_id === org);
  if (own.some((v) => v.consent_status === "accepted" && v.status === "ready")) return { id, kind: "clone" };
  return data?.length ? { id: null, kind: "blocked" } : { id, kind: "premium" };
}
