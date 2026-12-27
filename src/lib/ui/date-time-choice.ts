const two = (n: number) => String(n).padStart(2, '0');
/** The same text a datetime-local field uses, in the time of the device. */
export const toLocalValue = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
export const fromLocalValue = (value: string) => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d : null; };
export type Limits = { min: number; max: number };
export const choiceLimits = (now: number, maxDays: number): Limits => ({ min: now + 5 * 60000, max: now + maxDays * 86400000 });

/** Keeps a choice inside the limits: too early goes to the next quarter of an hour, too late to the last one. */
export function fit(d: Date, { min, max }: Limits): Date {
  const quarter = 15 * 60000;
  if (d.getTime() < min) return new Date(Math.ceil(min / quarter) * quarter);
  return d.getTime() > max ? new Date(Math.floor(max / quarter) * quarter) : d;
}
export const dayOpen = (d: Date, { min, max }: Limits) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() > min + 15 * 60000 && new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() <= max;
export const hourOpen = (day: Date, hour: number, { min, max }: Limits) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 45).getTime() >= min && new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour).getTime() <= max;
/** Another day at the same time, nine in the morning when no time was chosen yet. */
export const withDay = (day: Date, chosen: Date | null, limits: Limits) => fit(new Date(day.getFullYear(), day.getMonth(), day.getDate(), chosen?.getHours() ?? 9, chosen?.getMinutes() ?? 0), limits);
export function quickChoices(now: number, maxDays: number): { label: string; at: Date }[] {
  const limits = choiceLimits(now, maxDays), today = new Date(now), day = (add: number, hour: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + add, hour);
  return [{ label: 'Daqui a 1 hora', at: fit(new Date(Math.ceil((now + 3600000) / 900000) * 900000), limits) }, { label: 'Hoje às 18h', at: day(0, 18) }, { label: 'Amanhã às 9h', at: day(1, 9) }, { label: 'Amanhã às 18h', at: day(1, 18) }]
    .filter(q => q.at.getTime() >= limits.min && q.at.getTime() <= limits.max);
}
