import type { SupabaseClient } from "@supabase/supabase-js";

export type UsageOverview = {
  days: Array<{ day: string; credits: number }>;
  categories: Array<{ category: string; credits: number; events: number }>;
  total: number;
  today: number;
};
type Row = { day: string; featureCode: string | null; credits: number | string; events: number | string };

/** Public names for what spends credits. Providers and internal codes never reach the customer. */
export function usagePublicCategory(featureCode: string | null) {
  if (!featureCode) return "Consumo da plataforma";
  if (featureCode.startsWith("studio_") || featureCode === "voice_clone") return "Estúdio de voz";
  if (featureCode.includes("audio") || featureCode === "voice_reply_whatsapp" || featureCode === "text_to_speech") return "Áudio";
  if (featureCode.includes("media") || featureCode.includes("image") || featureCode.includes("video") || featureCode.includes("document")) return "Arquivos e imagens";
  if (featureCode.includes("memory") || featureCode.includes("summary") || featureCode.includes("state")) return "Memória das conversas";
  if (featureCode.includes("prompt") || featureCode.includes("clone_profile")) return "Assistentes do painel";
  return "Atendimento com IA";
}

/** Every day of the period is present, so a day without use shows as zero. */
export function summarizeUsage(rows: Row[], days = 30, now = new Date()): UsageOverview {
  const byDay = new Map<string, number>(), byCategory = new Map<string, { category: string; credits: number; events: number }>();
  for (const row of rows) {
    const credits = Number(row.credits) || 0, category = usagePublicCategory(row.featureCode);
    byDay.set(row.day, (byDay.get(row.day) ?? 0) + credits);
    const item = byCategory.get(category) ?? { category, credits: 0, events: 0 };
    item.credits += credits;
    item.events += Number(row.events) || 0;
    byCategory.set(category, item);
  }
  const today = Date.parse(`${now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })}T00:00:00Z`);
  const list = Array.from({ length: days }, (_, index) => {
    const day = new Date(today - (days - 1 - index) * 86_400_000).toISOString().slice(0, 10);
    return { day, credits: byDay.get(day) ?? 0 };
  });
  return {
    days: list,
    categories: [...byCategory.values()].filter((item) => item.credits > 0).sort((a, b) => b.credits - a.credits),
    total: list.reduce((sum, item) => sum + item.credits, 0),
    today: list[list.length - 1]?.credits ?? 0,
  };
}

export async function loadUsageOverview(client: SupabaseClient, organizationId: string): Promise<UsageOverview | null> {
  const { data, error } = await client.rpc("account_usage_daily", { p_org: organizationId });
  if (error) { console.error("account_usage_daily_failed", { message: error.message }); return null; }
  return summarizeUsage((data ?? []) as Row[]);
}
