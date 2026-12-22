export type AgendaShift = { days: number[]; start: string; end: string; startDate?: string; endDate?: string };

export function isDay(value: unknown): value is string {
  return typeof value === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}

export function shiftDates(start: unknown, end: unknown, days: number[]) {
  if (start === undefined && end === undefined) return {};
  if (!isDay(start) || !isDay(end) || end < start)
    throw new Error("Informe o início e o fim do período em ordem.");
  const first = new Date(start).getUTCDay() || 7;
  const span = (Date.parse(end) - Date.parse(start)) / 86400000;
  if (!days.some(day => (day - first + 7) % 7 <= span))
    throw new Error("Selecione pelo menos um dia da semana que exista nesse período.");
  return { startDate:start, endDate:end };
}

function minutes(time: string) {
  const [h,m] = time.split(":").map(Number);
  return h*60+m;
}
export function lastStart(row: AgendaShift, duration: number) {
  const start=minutes(row.start), end=minutes(row.end);
  if (!row.days.length || !row.start || !row.end || start===end || duration < 5) return null;
  const last=Math.floor((end+(end<start ? 1440 : 0)-duration)/15)*15;
  if (last<start) return null;
  return [Math.floor(last/60)%24,last%60].map(n=>String(n).padStart(2,"0")).join(":") + (last>=1440 ? " do dia seguinte" : "");
}
