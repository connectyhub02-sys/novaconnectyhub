import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { getAgenda } from "@/lib/automations/agenda";
import { agendaDatabase } from "./helpers/agenda-database";
import { agendaClient } from "./helpers/agenda-client";

let db: PGlite;
beforeAll(async () => { db = await agendaDatabase(); await db.exec("alter table leads add column if not exists display_name text"); }, 60000);
afterAll(async () => { await db?.close(); });
const week = [{ days: [1, 2, 3, 4, 5, 6, 7], start: "00:00", end: "23:59" }];
const one = async <T>(sql: string, values: unknown[]) => (await db.query<T>(sql, values)).rows[0];
async function company(names = ["Mesa 01", "Mesa 02"], kind = "table") {
  const org = randomUUID(), lead = randomUUID();
  await db.query("insert into organizations(id) values($1)", [org]);
  await db.query("insert into leads(id,organization_id) values($1,$2)", [lead, org]);
  await db.query("insert into customer_agenda_settings(organization_id,enabled,timezone,store_table_button,presence_hours) values($1,true,'UTC',$2,48)", [org, kind === "table"]);
  await db.query("select create_agenda_resources($1,$2)", [org, JSON.stringify(names.map(name => ({ name, service_name: "Reserva", kind, duration_minutes: 60, capacity: kind === "table" ? 4 : 1, weekly_hours: week })))]);
  const ids = (await db.query<{ id: string }>("select id from customer_agenda_resources where organization_id=$1 order by name", [org])).rows.map(row => row.id);
  const start = new Date(Date.now() + 7 * 86400000); start.setUTCHours(15, 0, 0, 0);
  const book = (table = 0, joined: string[] = []) => one<{ r: { id: string } }>("select reserve_customer_appointment($1,$2,$3,$4,$5,$6,p_joined=>$7) r", [org, ids[table], lead, start.toISOString(), kind === "table" ? (joined.length ? 6 : 2) : 1, randomUUID(), joined]);
  const past = (table = 0) => db.query("insert into customer_agenda_bookings(organization_id,resource_id,lead_id,starts_at,ends_at,request_key,status) values($1,$2,$3,now()-interval '3 hours',now()-interval '2 hours',$4,'completed')", [org, ids[table], lead, randomUUID()]);
  const remove = (...list: string[]) => db.query("select remove_agenda_resources($1,$2)", [org, list]);
  return { org, lead, ids, book, past, remove, start, client: agendaClient(db) as never };
}

describe("removing from the agenda", () => {
  it("takes the table away for everyone, keeps what already happened and lets the name be used again", async () => {
    const f = await company();
    await f.past();
    await f.remove(f.ids[0]);
    const agenda = await getAgenda(f.client, f.org);
    expect(agenda.resources.map(row => row.name)).toEqual(["Mesa 02"]);
    expect(agenda.past).toEqual([{ id: f.ids[0], name: "Mesa 01", service_name: "Reserva" }]);
    expect(agenda.bookings).toHaveLength(1);
    await expect(f.book()).rejects.toThrow("AGENDA_UNAVAILABLE");
    // A forgotten tab cannot bring it back by saving the old form.
    await expect(db.query("update customer_agenda_resources set enabled=true where id=$1", [f.ids[0]])).rejects.toThrow("agenda_removed_rests");
    await db.query("select create_agenda_resources($1,$2)", [f.org, JSON.stringify([{ name: "Mesa 01", service_name: "Reserva", kind: "table", duration_minutes: 90, capacity: 6, weekly_hours: week }])]);
    expect((await getAgenda(f.client, f.org)).resources).toHaveLength(2);
  });
  it("refuses while a customer is counting on it, also as a joined table, and changes nothing", async () => {
    const f = await company();
    await db.query("update customer_agenda_settings set join_tables=true where organization_id=$1", [f.org]);
    const { r } = await f.book(0, [f.ids[1]]);
    await expect(f.remove(f.ids[1])).rejects.toThrow("AGENDA_IN_USE:1");
    await expect(db.query("select restart_agenda($1)", [f.org])).rejects.toThrow("AGENDA_IN_USE:1");
    expect(await one("select enabled from customer_agenda_settings where organization_id=$1", [f.org])).toEqual({ enabled: true });
    expect((await getAgenda(f.client, f.org)).resources).toHaveLength(2);
    await db.query("update customer_agenda_bookings set status='cancelled' where id=$1", [r.id]);
    await f.remove(f.ids[1]);
  });
  it("moves products and the default to a colleague, or frees them when nobody is left", async () => {
    const f = await company(["Ana", "Bia"], "service"), item = randomUUID();
    await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3,'Corte')", [item, f.org, { status: "active", sales_destination: "appointment", action_version: 1, fulfillment: { mode: "service", agenda_resource_id: f.ids[0] } }]);
    await db.query("update customer_agenda_settings set default_resource_id=$2 where organization_id=$1", [f.org, f.ids[0]]);
    const link = async () => (await one<{ f: unknown }>("select metadata->'fulfillment' f from intelligence_memory where id=$1", [item])).f;
    const standard = async () => (await one<{ d: string | null }>("select default_resource_id d from customer_agenda_settings where organization_id=$1", [f.org])).d;
    await f.remove(f.ids[0]);
    expect(await link()).toEqual({ mode: "service", agenda_resource_id: f.ids[1] });
    expect(await standard()).toBe(f.ids[1]);
    await f.remove(f.ids[1]);
    expect(await link()).toEqual({ mode: "service" });
    expect(await standard()).toBeNull();
  });
  it("keeps waiting only for what is left and turns the store button off with the last table", async () => {
    const f = await company(), both = randomUUID(), only = randomUUID();
    for (const [id, ids] of [[both, f.ids], [only, [f.ids[0]]]] as const)
      await db.query("insert into customer_agenda_waitlist(id,organization_id,lead_id,resource_ids,first_day,last_day) values($1,$2,$3,$4,current_date,current_date+3)", [id, f.org, f.lead, ids]);
    await f.remove(f.ids[0]);
    expect(await one("select status,resource_ids from customer_agenda_waitlist where id=$1", [both])).toEqual({ status: "waiting", resource_ids: [f.ids[1]] });
    expect(await one("select status from customer_agenda_waitlist where id=$1", [only])).toEqual({ status: "left" });
    await f.remove(f.ids[1]);
    expect(await one("select store_table_button from customer_agenda_settings where organization_id=$1", [f.org])).toEqual({ store_table_button: false });
  });
  it("never touches another company", async () => {
    const f = await company(), other = await company();
    await expect(f.remove(other.ids[0])).rejects.toThrow("STALE_AGENDA_SETUP");
    await expect(f.remove(f.ids[0], other.ids[0])).rejects.toThrow("STALE_AGENDA_SETUP");
    expect((await getAgenda(other.client, other.org)).resources).toHaveLength(2);
  });
  it("starts from zero, on or already off, and sets everything up again with the agenda still off", async () => {
    for (const enabled of [true, false]) {
      const f = await company(["Ana"], "service"), item = randomUUID();
      await f.past();
      await db.query("insert into intelligence_memory values($1,$2,'organization','sales_catalog_item',$3,'Corte')", [item, f.org, { status: "active", sales_destination: "appointment", action_version: 1, fulfillment: { agenda_resource_id: f.ids[0] } }]);
      await db.query("update customer_agenda_settings set enabled=$2,charges_allowed=true where organization_id=$1", [f.org, enabled]);
      await db.query("select restart_agenda($1)", [f.org]);
      const agenda = await getAgenda(f.client, f.org);
      expect(agenda).toMatchObject({ resources: [], bookings: [], settings: { enabled: false, presence_hours: 24, timezone: "UTC", charges_allowed: true, default_resource_id: null } });
      // The attendant still knows this contact came before.
      expect((await getAgenda(f.client, f.org, f.lead)).bookings).toHaveLength(1);
      await db.query("select create_agenda_resources($1,$2,'auto')", [f.org, JSON.stringify([{ name: "Ana", service_name: "Corte", kind: "service", duration_minutes: 30, capacity: 1, weekly_hours: week }])]);
      expect(await getAgenda(f.client, f.org)).toMatchObject({ settings: { enabled: false }, resources: [{ name: "Ana", service_name: "Corte" }] });
    }
  });
  it("is limited to the server", async () => {
    for (const name of ["remove_agenda_resources(uuid,uuid[])", "restart_agenda(uuid)"])
      expect(await one("select has_function_privilege('anon',$1,'execute') a, has_function_privilege('authenticated',$1,'execute') b, has_function_privilege('service_role',$1,'execute') c", [name])).toEqual({ a: false, b: false, c: true });
  });
});
