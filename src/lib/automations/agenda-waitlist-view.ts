/** What the panel and the agent show about the waiting list. Safe for the browser. */
export type WaitlistEntry = {
  id: string; organization_id: string; lead_id: string; conversation_id: string | null; agent_id: string | null;
  resource_ids: string[]; catalog_item_id: string | null; party_size: number;
  first_day: string; last_day: string; from_time: string | null; to_time: string | null; replace_booking_id: string | null;
  status: "waiting" | "offered" | "booked" | "left" | "expired"; booking_id: string | null;
  offer_token: string | null; offered_resource: string | null; offered_joined: string[]; offered_start: string | null; offered_end: string | null; offer_expires_at: string | null;
  seen_starts: string[]; missed: number; check_due: string | null; attempts: number; problem: string | null; created_at: string;
  lead?: { display_name: string | null; phone_number: string | null } | null;
};

const short = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;
/** "de 05/01 a 07/01, das 14:00 às 18:00" */
export function waitlistPeriod(entry: Pick<WaitlistEntry, "first_day" | "last_day" | "from_time" | "to_time">) {
  const days = entry.first_day === entry.last_day ? `dia ${short(entry.first_day)}` : `de ${short(entry.first_day)} a ${short(entry.last_day)}`;
  const from = entry.from_time?.slice(0, 5), to = entry.to_time?.slice(0, 5);
  if (!from || !to) return `${days}, qualquer horário`;
  return to === "23:59" ? `${days}, a partir das ${from}` : from === "00:00" ? `${days}, até ${to}` : `${days}, das ${from} às ${to}`;
}
