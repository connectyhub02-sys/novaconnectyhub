import type { StorySummary } from "@/lib/social/stories-model";
import type { RoutineResult, WhatsappPostsSummary } from "@/lib/social/whatsapp-posts-model";

export type AttendanceDay = { date: string; ai: number; person: number; leads: number };
export type AttendanceCounts = {
  leads: number; channels: Record<string, number>; talks: number; byAi: number; byPerson: number; unanswered: number;
  sentAi: number; sentPerson: number; received: number; groupAnswers: number; days: AttendanceDay[];
};
export type AttendancePerformance = {
  days: number; all: boolean; from: string; to: string; current: AttendanceCounts; previous: AttendanceCounts | null;
  automations: { posts: WhatsappPostsSummary | null; routines: RoutineResult[]; stories: StorySummary | null; invited: number; leadStatus: { viewed: number; reacted: number; commented: number }; groupAnswers: number };
};
const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0;
const record = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

export function readAttendanceCounts(value: unknown): AttendanceCounts {
  const r = record(value);
  return {
    leads: number(r.leads), channels: Object.fromEntries(Object.entries(record(r.channels)).map(([key, n]) => [key, number(n)])), talks: number(r.talks), byAi: number(r.byAi), byPerson: number(r.byPerson), unanswered: number(r.unanswered),
    sentAi: number(r.sentAi), sentPerson: number(r.sentPerson), received: number(r.received), groupAnswers: number(r.groupAnswers),
    days: (Array.isArray(r.days) ? r.days : []).map(item => { const d = record(item); return { date: String(d.date).slice(0, 10), ai: number(d.ai), person: number(d.person), leads: number(d.leads) }; }),
  };
}

/** One point per day, quiet days included; a long history is read month by month. */
export function attendanceDays(days: AttendanceDay[], from: string | null, to: string): AttendanceDay[] {
  const start = from ?? days[0]?.date; if (!start) return [];
  const known = new Map(days.map(day => [day.date, day])), list: AttendanceDay[] = [];
  for (let at = Date.parse(`${start}T12:00:00Z`); at <= Date.parse(`${to}T12:00:00Z`); at += 86_400_000) { const date = new Date(at).toISOString().slice(0, 10); list.push(known.get(date) ?? { date, ai: 0, person: 0, leads: 0 }); }
  if (list.length <= 120) return list;
  const months = new Map<string, AttendanceDay>();
  for (const day of list) { const date = `${day.date.slice(0, 7)}-01`, month = months.get(date) ?? { date, ai: 0, person: 0, leads: 0 }; month.ai += day.ai; month.person += day.person; month.leads += day.leads; months.set(date, month); }
  return [...months.values()];
}
/** Percentage against the period before; null when there was nothing to compare. */
export const changeOf = (now: number, before: number | null | undefined) => before ? Math.round((now - before) / before * 100) : null;
