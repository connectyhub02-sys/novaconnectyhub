import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { agendaDatabase } from "./helpers/agenda-database";
import { agendaClient } from "./helpers/agenda-client";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/inngest/client", () => ({ inngest: { send: vi.fn() } }));
import { poolAppointments, type AgendaResource } from "@/lib/automations/agenda";
import { createSeries, endSeries, listSeries, planSeries, sweepSeries } from "@/lib/automations/agenda-series";
import { seriesRhythm, skippedText } from "@/lib/automations/agenda-series-view";
import { agendaSeriesDeclarations, agendaToolDeclarations, agendaWaitlistDeclarations, prepareAgendaTools } from "@/lib/automations/agenda-agent";
import { prepareAgendaNotifications } from "@/lib/automations/agenda-notifications";
import { shiftDate } from "@/lib/automations/calendar-view";

const zone = "America/Sao_Paulo", today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const first = shiftDate(today, 3), at = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00-03:00`);
let db: PGlite, client: never;
beforeAll(async () => {
  db = await agendaDatabase();
  await db.exec("alter table leads add column if not exists display_name text, add column if not exists phone_number text, add column if not exists channel text; alter table agent_registry add column if not exists persona_name text, add column if not exists name text;");
  client = agendaClient(db) as never;
}, 45000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => { await db.exec("update customer_agenda_series set status='ended'; update customer_agenda_events set notices_prepared_at=now()"); });

async function company(people = 1, kind = "service") {
  const org = randomUUID();
  await db.query("insert into organizations(id) values($1)", [org]);
  await db.query("insert into customer_agenda_settings(organization_id,enabled,timezone) values($1,true,$2)", [org, zone]);
  const pool: AgendaResource[] = [];
  for (let i = 0; i < people; i++) pool.push((await db.query<{ r: AgendaResource }>("insert into customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours,pooled) values($1,$2,'Corte',$3,60,$4,$5,$6) returning to_jsonb(customer_agenda_resources.*) r",
    [org, "Pessoa " + i, kind, kind === "table" ? 4 : 1, JSON.stringify([{ days: [1, 2, 3, 4, 5, 6, 7], start: "09:00", end: "18:00" }]), people > 1])).rows[0].r);
  let n = 0;
  const lead = async (name: string) => { const id = randomUUID(); await db.query("insert into leads(id,organization_id,display_name,phone_number,status,metadata) values($1,$2,$3,$4,'active','{}')", [id, org, name, `55479${10000000 + ++n}`]); return id; };
  const book = (who: string, day: string, hour: number, resource = pool[0].id) => db.query("select reserve_customer_appointment($1,$2,$3,$4,1,$5)", [org, resource, who, at(day, hour).toISOString(), randomUUID()]);
  const input = (leadId: string, extra: object = {}) => ({ org, leadId, pool, party: 1, start: at(first, 14), weeks: 1, timezone: zone, key: randomUUID(), ...extra });
  const make = async (leadId: string, extra: object = {}) => { const wanted = input(leadId, extra), plan = await planSeries(client, wanted); expect(plan.error).toBeNull(); const saved = await createSeries(client, wanted, plan.data!); expect(saved.error).toBeNull(); return saved.data!; };
  const days = async (leadId: string, status = "booked") => (await db.query<{ d: string }>("select to_char(starts_at at time zone $2,'YYYY-MM-DD HH24:MI') d from customer_agenda_bookings where lead_id=$1 and status=$3 order by starts_at", [leadId, zone, status])).rows.map(r => r.d);
  return { org, pool, lead, book, input, make, days };
}

describe("fixed time", () => {
  it("plans without writing, then books the coming weeks once", async () => {
    const c = await company(), ana = await c.lead("Ana"), wanted = c.input(ana);
    const plan = await planSeries(client, wanted);
    expect(plan.data!.made.length).toBeGreaterThanOrEqual(6);
    expect(await c.days(ana)).toHaveLength(0);
    expect(await listSeries(client, c.org)).toHaveLength(0);
    const saved = await createSeries(client, wanted, plan.data!);
    expect((await createSeries(client, wanted, plan.data!)).data!.id).toBe(saved.data!.id);
    const days = await c.days(ana);
    expect(days).toHaveLength(plan.data!.made.length);
    expect(days[1]).toBe(`${shiftDate(first, 7)} 14:00`);
  });

  it("explains busy days and holidays, and still books the rest", async () => {
    const c = await company(), ana = await c.lead("Ana"), other = await c.lead("Outro");
    await c.book(other, shiftDate(first, 7), 14);
    await db.query("update customer_agenda_resources set blocked_dates=array[$2::date] where organization_id=$1", [c.org, shiftDate(first, 14)]);
    const made = await c.make(ana);
    expect(made.skipped.map(s => [s.day, s.reason])).toEqual(expect.arrayContaining([[shiftDate(first, 7), "busy"], [shiftDate(first, 14), "closed"]]));
    expect(await c.days(ana)).toHaveLength(made.made.length);
  });

  it("keeps the time for the customer beyond the booked weeks, on both sides", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    await c.make(ana);
    const far = shiftDate(first, 7 * 14), otherDay = shiftDate(far, 1);
    await expect(c.book(bia, far, 14)).rejects.toThrow("SLOT_UNAVAILABLE");
    await c.book(bia, far, 15); await c.book(bia, otherDay, 14);
    const free = async (leadId?: string) => (await poolAppointments(client, c.org, [c.pool[0].id], at(far, 0), { calendarDay: far, leadId })).map(s => s.starts_at);
    expect(await free(bia)).not.toContain(at(far, 14).toISOString());
    expect(await free(ana)).toContain(at(far, 14).toISOString());
    // Fortnightly: the week in between is free.
    const d = await company(), eva = await d.lead("Eva"), leo = await d.lead("Leo");
    await d.make(eva, { weeks: 2 });
    await d.book(leo, shiftDate(first, 7), 14); await d.book(leo, shiftDate(first, 7 * 15), 14);
    await expect(d.book(leo, shiftDate(first, 7 * 14), 14)).rejects.toThrow("SLOT_UNAVAILABLE");
  });

  it("adds the next weeks as time passes, without repeating a cancelled day", async () => {
    const c = await company(), ana = await c.lead("Ana"), made = await c.make(ana);
    const row = (await db.query<{ id: string; version: number }>("select id,version from customer_agenda_bookings where series_id=$1 order by starts_at limit 1", [made.id])).rows[0];
    await db.query("select update_customer_appointment($1,$2,$3,'cancel','lead')", [c.org, row.id, row.version]);
    expect((await sweepSeries(client)).errors).toBe(0);
    expect(await c.days(ana)).toHaveLength(made.made.length - 1);
    await sweepSeries(client, Date.now() + 14 * 86400000);
    expect(await c.days(ana)).toHaveLength(made.made.length + 1);
    // Paused calendar: nothing is lost.
    await db.query("update customer_agenda_settings set enabled=false where organization_id=$1", [c.org]);
    expect(await sweepSeries(client, Date.now() + 28 * 86400000)).toMatchObject({ extended: 0, errors: 0 });
    await db.query("update customer_agenda_settings set enabled=true where organization_id=$1", [c.org]);
    await sweepSeries(client, Date.now() + 28 * 86400000);
    expect(await c.days(ana)).toHaveLength(made.made.length + 3);
  });

  it("stops on the last day and frees everything when it ends", async () => {
    const c = await company(), ana = await c.lead("Ana"), bia = await c.lead("Bia");
    const short = await c.make(ana, { lastDay: shiftDate(first, 14) });
    expect(short.made).toHaveLength(3);
    expect(await endSeries(client, c.org, short.id, "team")).toBe(3);
    expect(await endSeries(client, c.org, short.id, "team")).toBeNull();
    expect(await c.days(ana)).toHaveLength(0);
    await c.book(bia, first, 14);
    await c.make(ana, { start: at(first, 16) });
    expect(await endSeries(client, randomUUID(), short.id, "team")).toBeNull();
  });

  it("moves the whole fixed time, or nothing at all", async () => {
    const c = await company(), ana = await c.lead("Ana"), other = await c.lead("Outro"), old = await c.make(ana);
    const moved = await c.make(ana, { start: at(first, 15), replaceId: old.id });
    expect((await c.days(ana)).every(d => d.endsWith("15:00"))).toBe(true);
    expect((await listSeries(client, c.org, ana)).map(s => s.id)).toEqual([moved.id]);
    for (let i = 0; i < 9; i++) await c.book(other, shiftDate(first, 7 * i), 10);
    expect((await planSeries(client, c.input(ana, { start: at(first, 10), replaceId: moved.id }))).data).toBeNull();
    expect((await c.days(ana)).length).toBe(moved.made.length);
  });

  it("chooses the person who is free on more weeks, and adopts a booking the customer already has", async () => {
    const c = await company(2), ana = await c.lead("Ana"), other = await c.lead("Outro");
    await c.book(other, shiftDate(first, 7), 14, c.pool[0].id);
    await c.book(ana, first, 14, c.pool[1].id);
    const made = await c.make(ana);
    expect(made.resource_id).toBe(c.pool[1].id);
    expect(made.skipped).toHaveLength(0);
    expect(await c.days(ana)).toHaveLength(made.made.length);
  });

  it("sends one message for the whole fixed time and one when it ends, but asks before each day", async () => {
    const c = await company(), ana = await c.lead("Ana"), agent = randomUUID();
    await db.query("insert into agent_registry(id,organization_id,name,metadata) values($1,$2,'Bia','{}')", [agent, c.org]);
    const made = await c.make(ana, { agentId: agent });
    const notices = async (kind: string) => (await db.query<{ message_text: string }>("select message_text from customer_agenda_notices where organization_id=$1 and kind=$2 order by due_at", [c.org, kind])).rows.map(r => r.message_text);
    await prepareAgendaNotifications(client);
    const invites = await notices("invite");
    expect(invites).toHaveLength(1);
    expect(invites[0]).toContain("🔁 Horário fixo: ");
    expect(invites[0]).toContain("às 14:00");
    expect(await notices("presence")).toHaveLength(made.made.length);
    await endSeries(client, c.org, made.id, "lead");
    await prepareAgendaNotifications(client);
    const ended = await notices("event:cancel");
    expect(ended).toHaveLength(1);
    expect(ended[0]).toMatch(/^Seu horário fixo de Corte, .*foi encerrado/);
  });

  it("lets the agent create, warn about days left out, change and end it", async () => {
    const c = await company(), ana = await c.lead("Ana"), other = await c.lead("Outro"), agent = randomUUID(), chat = randomUUID();
    await db.query("insert into agent_registry(id,organization_id,name) values($1,$2,'Bia')", [agent, c.org]);
    await db.query("insert into conversations(id,organization_id,lead_id) values($1,$2,$3)", [chat, c.org, ana]);
    await c.book(other, shiftDate(first, 7), 14);
    const session = () => prepareAgendaTools({ client, organizationId: c.org, conversationId: chat, leadId: ana, leadName: "Ana", agentId: agent, runId: randomUUID(), assertCurrent: async () => {} });
    let s = await session();
    const args = { servico: "S1", primeiro_inicio: at(first, 14).toISOString(), a_cada_semanas: 1 };
    const warned = await s.execute("criar_horario_fixo", args);
    expect(warned).toMatchObject({ ok: false, dias_de_fora: expect.stringContaining("horário já ocupado") });
    expect(await c.days(ana)).toHaveLength(0);
    expect(await s.execute("criar_horario_fixo", { ...args, aceitou_dias_de_fora: true })).toMatchObject({ ok: true });
    s = await session();
    expect(s.context).toContain("HORÁRIO FIXO deste cliente: F1");
    expect(s.context).toContain("faz parte de F1");
    expect(await s.execute("criar_horario_fixo", { primeiro_inicio: at(first, 16).toISOString(), a_cada_semanas: 2, trocar: "F1" })).toMatchObject({ ok: true });
    s = await session();
    expect(await s.execute("encerrar_horario_fixo", { fixo: "F1" })).toMatchObject({ ok: true });
    expect(await c.days(ana)).toHaveLength(0);
    await db.query("update customer_agenda_settings set series_by_agent=false where organization_id=$1", [c.org]);
    expect((await session()).declarations.map(d => d.name)).not.toContain("criar_horario_fixo");
  });
});

it("says the rhythm in plain words", () => {
  expect(seriesRhythm({ first_day: "2027-01-05", start_time: "14:00:00", every_weeks: 1, last_day: null })).toBe("toda terça, às 14:00");
  expect(seriesRhythm({ first_day: "2027-01-09", start_time: "09:30", every_weeks: 1, last_day: "2027-03-06" })).toBe("todo sábado, às 09:30, até 06/03");
  expect(seriesRhythm({ first_day: "2027-01-05", start_time: "14:00", every_weeks: 2, last_day: null })).toBe("terça, a cada 2 semanas, às 14:00");
  expect(skippedText([{ day: "2027-12-25", reason: "holiday" }])).toBe("25/12 (feriado)");
});

it("only declares text options: Gemini refuses the whole conversation when an enum has numbers", () => {
  for (const tool of [...agendaToolDeclarations, ...agendaWaitlistDeclarations, ...agendaSeriesDeclarations])
    for (const field of Object.values(tool.parameters.properties) as Array<{ type: string; enum?: unknown[] }>)
      if (field.enum) { expect(field.type).toBe("string"); expect(field.enum.every(value => typeof value === "string")).toBe(true); }
});
