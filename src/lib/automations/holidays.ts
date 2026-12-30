/** National holidays of Brazil. The same rule lives in is_national_holiday() in the database. Safe for the browser. */
const fixed: Record<string, string> = {
  "01-01": "Ano-Novo", "04-21": "Tiradentes", "05-01": "Dia do Trabalho", "09-07": "Independência", "10-12": "Nossa Senhora Aparecida",
  "11-02": "Finados", "11-15": "Proclamação da República", "11-20": "Consciência Negra", "12-25": "Natal",
};

/** Two days before Easter (Gregorian computus). */
function goodFriday(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1 - 2)).toISOString().slice(0, 10);
}

/** day: AAAA-MM-DD. */
export function holidayName(day: string): string | null {
  return fixed[day.slice(5)] ?? (goodFriday(Number(day.slice(0, 4))) === day ? "Sexta-feira Santa" : null);
}

type HolidayRules = { closed_on_holidays?: boolean; open_holidays?: string[] | null };
/** The holiday that closes this calendar on this day, if any. */
export function closedHoliday(rules: HolidayRules, day: string): string | null {
  return rules.closed_on_holidays && !rules.open_holidays?.includes(day) ? holidayName(day) : null;
}

/** Holidays of the next twelve months, from the given day. */
export function nextHolidays(from: string) {
  const start = Date.parse(from + "T12:00:00Z"), days: Array<{ day: string; name: string }> = [];
  for (let i = 0; i < 365; i++) {
    const day = new Date(start + i * 86400000).toISOString().slice(0, 10), name = holidayName(day);
    if (name) days.push({ day, name });
  }
  return days;
}
