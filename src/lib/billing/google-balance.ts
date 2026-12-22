import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppBaseUrl } from "@/lib/client-os/guided-oauth";
import { loadGeminiCredentials } from "@/lib/gemini/credentials";
import { loadOwnerNoticeDelivery } from "./account-notice-preferences";
import { classifyGoogleProbe, estimateGoogleBalance, googleBalanceWhatsapp, type GoogleBalance, type GoogleProbe, type GoogleSpend } from "./google-balance-model";

const BALANCE_KEY = "google_ai_balance", PROBE_KEY = "google_ai_probe";
const record = (v: unknown) => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};

export async function saveGoogleBalance(client: SupabaseClient, amount: number, actorId: string, now = new Date()) {
  const { error } = await client.from("cost_center_settings").upsert({ setting_key: BALANCE_KEY, value: { amount, at: now.toISOString() }, updated_at: now.toISOString(), updated_by: actorId });
  if (error) throw new Error("Não foi possível salvar o saldo do Google.");
}

export async function loadGoogleBalance(client: SupabaseClient, now = new Date()): Promise<GoogleBalance> {
  const saved = await client.from("cost_center_settings").select("setting_key,value").in("setting_key", [BALANCE_KEY, PROBE_KEY]);
  if (saved.error) throw new Error("Não foi possível conferir o saldo do Google.");
  const read = (key: string) => record(saved.data?.find(row => row.setting_key === key)?.value);
  const balance = read(BALANCE_KEY), probe = read(PROBE_KEY);
  const informed = Number.isFinite(Number(balance.amount)) && typeof balance.at === "string" ? { amount: Number(balance.amount), at: balance.at } : null;
  const spend = await client.rpc("gemini_spend_since", { p_since: informed?.at ?? now.toISOString() });
  if (spend.error || !spend.data) throw new Error("Não foi possível somar o uso do Google.");
  const s = record(spend.data);
  const totals: GoogleSpend = { spent: Number(s.spent) || 0, last24h: Number(s.last24h) || 0, last72h: Number(s.last72h) || 0 };
  // An old answer says nothing about now.
  const fresh = typeof probe.checkedAt === "string" && now.getTime() - Date.parse(probe.checkedAt) < 3 * 3600_000;
  return estimateGoogleBalance(informed, totals, fresh ? { status: probe.status as GoogleProbe["status"], checkedAt: String(probe.checkedAt) } : null);
}

/** One minimal request with the platform key: the only documented sign that the credits ended is Google's refusal. */
async function probeGoogle(client: SupabaseClient): Promise<GoogleProbe["status"]> {
  try {
    const { apiKey, model } = await loadGeminiCredentials(client);
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey }, signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "ok" }] }], generationConfig: { maxOutputTokens: 1 } }),
    });
    return classifyGoogleProbe(response.status, (await response.text()).slice(0, 4000));
  } catch { return "unknown"; }
}

/** Every 30 minutes: checks Google and tells the platform owner once a day per level. Never charges or changes anything. */
export async function runGoogleBalanceCheck(client: SupabaseClient, now = new Date()) {
  const status = await probeGoogle(client);
  const saved = await client.from("cost_center_settings").upsert({ setting_key: PROBE_KEY, value: { status, checkedAt: now.toISOString() }, updated_at: now.toISOString() });
  if (saved.error) throw new Error("Não foi possível registrar a conferência do Google.");
  const balance = await loadGoogleBalance(client, now);
  const result = { level: balance.level, probe: status, notified: false };
  if (!["low", "critical", "depleted"].includes(balance.level)) return result;
  const office = await client.from("organizations").select("id").eq("slug", "connectyhub-platform-whatsapp").eq("plan_code", "internal").eq("status", "active").single();
  if (office.error || !office.data) throw new Error("Sede da ConnectyHub não encontrada.");
  const owner = await loadOwnerNoticeDelivery(client, office.data.id);
  if (!owner.enabled || !owner.phone) return result;
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(now);
  const message = googleBalanceWhatsapp(balance, `${getAppBaseUrl()}/admin/financeiro`);
  const queued = await client.from("billing_notification_events").insert({ organization_id: office.data.id, event_type: "google_ai_balance", dedupe_key: `google_ai_balance:${balance.level}:${day}`,
    channel: "whatsapp", status: "pending", recipient_phone: owner.phone.length <= 11 ? `55${owner.phone}` : owner.phone, message_preview: message.slice(0, 480), next_attempt_at: now.toISOString(),
    metadata: { source: "google_ai_balance", message_body: message } });
  if (queued.error && queued.error.code !== "23505") throw new Error("Não foi possível registrar o aviso do saldo do Google.");
  return { ...result, notified: !queued.error };
}
