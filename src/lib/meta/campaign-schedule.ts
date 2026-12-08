/** Persist instants in UTC; the editor displays dates in the browser's named timezone. */
export function campaignScheduledAt(value: unknown, now = Date.now()): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value))
    throw new Error("Informe uma data e um horário válidos para o agendamento.");
  const timestamp = Date.parse(value);
  const [year,month,day,hour,minute,second]=value.slice(0,19).split(/\D/).map(Number);
  const calendar=new Date(Date.UTC(year,month-1,day));
  if(calendar.getUTCFullYear()!==year || calendar.getUTCMonth()!==month-1 || calendar.getUTCDate()!==day || hour>23 || minute>59 || second>59)
    throw new Error("Informe uma data e um horário válidos para o agendamento.");
  if (!Number.isFinite(timestamp) || timestamp <= now)
    throw new Error("Escolha uma data e um horário futuros para programar a campanha.");
  if (timestamp > now + 365 * 86400000)
    throw new Error("Programe a campanha para os próximos 365 dias.");
  return new Date(timestamp).toISOString();
}

export function localCampaignDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function localScheduleToIso(day: string, time: string, now = Date.now()): string {
  const value = `${day}T${time}`;
  const date = new Date(value);
  // Reject invalid dates and wall-clock times skipped by daylight saving changes.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !Number.isFinite(date.getTime()) ||
      localCampaignDate(date) !== day || `${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}` !== time)
    throw new Error("Informe uma data e um horário válidos no fuso deste dispositivo.");
  return campaignScheduledAt(date.toISOString(), now)!;
}
