/** What the panel, the agent and the messages say about a fixed time. Safe for the browser. */
export type AgendaSeries = {
  id: string; organization_id: string; lead_id: string; resource_id: string; joined_resources: string[]; party_size: number;
  first_day: string; start_time: string; every_weeks: number; last_day: string | null; made_until: string;
  skipped: SkippedDay[]; status: "active" | "ended"; created_at: string;
  lead?: { display_name: string | null } | null;
};
export type SkippedDay = { day: string; reason: "busy" | "holiday" | "closed" | "past" };
export type SeriesDates = { id: string; resource_id: string; made: string[]; skipped: SkippedDay[] };

const weekdays = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
export const skipReasons: Record<SkippedDay["reason"], string> = { busy: "horário já ocupado", holiday: "feriado", closed: "sem atendimento", past: "já passou" };
export const skippedText = (days: SkippedDay[]) => days.filter(item => item.reason !== "past").map(item => `${shortDay(item.day)} (${skipReasons[item.reason]})`).join(", ");

/** "toda terça, às 14:00" */
export function seriesRhythm(series: Pick<AgendaSeries, "first_day" | "start_time" | "every_weeks" | "last_day">) {
  const day = weekday(series.first_day), name = weekdays[day], every = day === 0 || day === 6 ? `todo ${name}` : `toda ${name}`;
  return `${series.every_weeks === 1 ? every : `${name}, a cada ${series.every_weeks} semanas`}, às ${series.start_time.slice(0, 5)}${series.last_day ? `, até ${shortDay(series.last_day)}` : ""}`;
}
