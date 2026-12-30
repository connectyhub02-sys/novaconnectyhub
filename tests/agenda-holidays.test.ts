import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { agendaDatabase } from "./helpers/agenda-database";
import { closedHoliday, holidayName, nextHolidays } from "@/lib/automations/holidays";
import { validateResource, withinHours } from "@/lib/automations/agenda";
import { presenceAskAt } from "@/lib/automations/agenda-notifications";
import { isMeetingLink } from "@/lib/automations/meeting-link";

const all = [1, 2, 3, 4, 5, 6, 7];
const service = { name: "Ana", service_name: "Consulta", duration_minutes: 60, capacity: 1, weekly_hours: [{ days: all, start: "08:00", end: "18:00" }] };

describe("national holidays", () => {
  it("knows the fixed ones and Good Friday", () => {
    expect(["2024-03-29", "2025-04-18", "2026-04-03", "2027-03-26", "2038-04-23"].map(holidayName)).toEqual(Array(5).fill("Sexta-feira Santa"));
    expect(holidayName("2026-12-25")).toBe("Natal");
    expect(holidayName("2026-12-24")).toBeNull();
    const next = nextHolidays("2026-12-30");
    expect(next).toHaveLength(10);
    expect(next[0]).toEqual({ day: "2027-01-01", name: "Ano-Novo" });
  });
  it("closes services by default, keeps tables open and respects the ones the company opens", () => {
    const at = { day: "2027-04-21", minute: 600 }, end = { ...at, minute: 660 };
    const r = validateResource(service);
    expect(withinHours(r, at, end)).toBe(false);
    expect(closedHoliday(r, at.day)).toBe("Tiradentes");
    expect(withinHours(validateResource({ ...service, open_holidays: [at.day] }), at, end)).toBe(true);
    expect(withinHours(validateResource({ ...service, closed_on_holidays: false }), at, end)).toBe(true);
    expect(validateResource({ ...service, kind: "table" }).closed_on_holidays).toBe(false);
    expect(() => validateResource({ ...service, open_holidays: ["amanhã"] })).toThrow("feriados");
  });

  let db: PGlite;
  beforeAll(async () => { db = await agendaDatabase(); }, 45000);
  afterAll(async () => { await db?.close(); });
  it("uses the same calendar in the database for the next decades", async () => {
    const rows = await db.query<{ d: string }>("select d::date::text d from generate_series('2024-01-01'::date,'2060-12-31','1 day') d where is_national_holiday(d::date)");
    const mine: string[] = [];
    for (let t = Date.UTC(2024, 0, 1); t <= Date.UTC(2060, 11, 31); t += 86400000) { const day = new Date(t).toISOString().slice(0, 10); if (holidayName(day)) mine.push(day); }
    expect(rows.rows.map(r => r.d)).toEqual(mine);
  });
  it("refuses the reservation itself, whoever asks, until the holiday is opened", async () => {
    const org = randomUUID(), lead = randomUUID();
    await db.query("insert into organizations(id) values($1)", [org]);
    await db.query("insert into leads(id,organization_id) values($1,$2)", [lead, org]);
    await db.query("insert into customer_agenda_settings(organization_id,enabled,timezone) values($1,true,'America/Sao_Paulo')", [org]);
    await db.query("select create_agenda_resources($1,$2,null,null)", [org, JSON.stringify([{ ...service, kind: "service" }, { ...service, name: "Mesa 1", kind: "table" }])]);
    const saved = (await db.query<{ id: string; kind: string; closed_on_holidays: boolean }>("select id,kind,closed_on_holidays from customer_agenda_resources where organization_id=$1 order by kind", [org])).rows;
    expect(saved.map(r => [r.kind, r.closed_on_holidays])).toEqual([["service", true], ["table", false]]);
    const now = (await db.query<{ d: string }>("select (now() at time zone 'America/Sao_Paulo')::date::text d")).rows[0].d;
    const day = nextHolidays(now).find(h => h.day > now)!.day;
    const book = (id: string, on = day) => db.query("select reserve_customer_appointment($1,$2,$3,$4,1,$5)", [org, id, lead, `${on}T10:00:00-03:00`, randomUUID()]);
    await expect(book(saved[0].id)).rejects.toThrow("OUTSIDE_HOURS");
    await book(saved[1].id);
    await db.query("update customer_agenda_resources set open_holidays=array[$1::date] where id=$2", [day, saved[0].id]);
    await book(saved[0].id);
  });
  it("can run the migration again without changing anything", async () => {
    await db.exec(readFileSync("supabase/migrations/0382_agenda_holidays_and_presence.sql", "utf8"));
  });
});

describe("asking whether the customer is coming", () => {
  const zone = "America/Sao_Paulo", now = Date.parse("2026-12-20T12:00:00-03:00"), made = "2026-12-20T12:00:00-03:00";
  const ask = (start: string, hours = 24, scheduled = made) => presenceAskAt(start, scheduled, hours, zone, now)?.toISOString() ?? null;
  const iso = (value: string) => new Date(value).toISOString();
  it("asks the chosen time before, never at night", () => {
    expect(ask("2026-12-28T14:00:00-03:00")).toBe(iso("2026-12-27T14:00:00-03:00"));
    expect(ask("2026-12-28T14:00:00-03:00", 48)).toBe(iso("2026-12-26T14:00:00-03:00"));
    expect(ask("2026-12-28T21:30:00-03:00")).toBe(iso("2026-12-27T20:00:00-03:00"));
    expect(ask("2026-12-28T06:00:00-03:00")).toBe(iso("2026-12-27T08:00:00-03:00"));
  });
  it("stays quiet when switched off, just booked or too close", () => {
    expect(ask("2026-12-28T14:00:00-03:00", 0)).toBeNull();
    expect(ask("2026-12-21T13:00:00-03:00")).toBeNull();
    expect(ask("2026-12-21T09:00:00-03:00", 3)).toBeNull();
    expect(ask("2026-12-20T15:00:00-03:00")).toBeNull();
  });
});

describe("fixed video room", () => {
  it("recognises rooms, not maps or anything that only looks like one", () => {
    expect(["https://meet.google.com/abc-defg-hij", "https://us02web.zoom.us/j/123", "https://teams.microsoft.com/l/meetup-join/x"].every(isMeetingLink)).toBe(true);
    expect(["https://maps.app.goo.gl/x", "http://zoom.us/j/1", "https://zoom.us.golpe.com/j/1", "https://meet.google.com/", "", null].some(isMeetingLink)).toBe(false);
  });
});
