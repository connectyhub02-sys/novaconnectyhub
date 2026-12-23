export type Call = {
  at: string;
  ending?: string;
  result: string;
  inbound: boolean;
  video: boolean;
  seconds: number | null;
  id: string;
  recording?: { id: string; status: string } | null;
};
const day = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export function activity(calls: Call[], direction: string, ending: string) {
  const rows = calls.filter(
    (c) =>
      (!direction || c.inbound === (direction === "in")) &&
      (!ending || c.ending?.includes(ending)),
  );
  let incoming = 0,
    total = 0,
    measured = 0;
  const series = new Map<string, { incoming: number; outgoing: number }>();
  for (const c of rows) {
    const key = day.format(new Date(c.at)),
      bin = series.get(key) ?? { incoming: 0, outgoing: 0 };
    if (c.inbound) {
      incoming++;
      bin.incoming++;
    } else bin.outgoing++;
    series.set(key, bin);
    if (c.seconds !== null && Number.isFinite(c.seconds) && c.seconds >= 0) {
      measured++;
      total += c.seconds;
    }
  }
  const bins = Array.from(series, ([label, b]) => ({ label, ...b })).sort(
    (a, b) =>
      a.label
        .split("/")
        .reverse()
        .join("")
        .localeCompare(b.label.split("/").reverse().join("")),
  );
  return {
    rows,
    incoming,
    outgoing: rows.length - incoming,
    measured,
    total: measured ? total : null,
    average: measured ? Math.round(total / measured) : null,
    bins,
  };
}
export function duration(n: number | null) {
  if (n === null) return "—";
  return [Math.floor(n / 3600), Math.floor((n % 3600) / 60), Math.floor(n % 60)]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
