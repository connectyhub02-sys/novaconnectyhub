/** Promotion notices to Google (pure code). */
export type Season = { id: string; name: string; since: string; until: string; change: number; where: string; cancelled: boolean };
const real = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
export const seasonDays = (since: string, until: string) => Math.round((Date.parse(until) - Date.parse(since)) / 86400000) + 1;
export function seasonProblem(x: { name: string; since: string; until: string; change: number }, today: string): string | null {
  if (x.name.trim().length < 2) return "Dê um nome para a promoção.";
  if (!real(x.since) || !real(x.until)) return "Informe o primeiro e o último dia.";
  if (x.until < x.since) return "O último dia precisa ser depois do primeiro."; if (x.until < today) return "Esta promoção já passou.";
  if (seasonDays(x.since, x.until) > 14) return "O Google aceita até 14 dias por aviso. Ele serve para períodos curtos.";
  if (!Number.isFinite(x.change) || x.change === 0 || x.change < -90 || x.change > 900) return "Informe quanto as vendas devem mudar, entre 90% a menos e 900% a mais.";
  return null;
}
export const seasonState = (x: Season, today: string): { label: string; tone: "good" | "wait" | "off" } => x.cancelled ? { label: "Cancelado", tone: "off" } : x.until < today ? { label: "Terminou", tone: "off" } : x.since > today ? { label: "Agendado", tone: "wait" } : { label: "Valendo agora", tone: "good" };
