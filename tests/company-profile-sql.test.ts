import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { applyAgendaSetup, loadCompanyFacts, readCompanyProfile, readLiveSetup, saveCompanyAddress, saveCompanyAnswers, applyAddressAudience, suggestAnswers } from "@/lib/company-profile/server";
import { listCompanyProfiles } from "@/lib/company-profile/admin";
import { agendaDatabase } from "./helpers/agenda-database";
import { pgliteClient } from "./helpers/pglite-client";

let db: PGlite, client: SupabaseClient;
const user = randomUUID(), week = [{ days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }];
beforeAll(async () => {
  db = await agendaDatabase();
  await db.exec(`create table if not exists profiles(id uuid primary key);
    alter table organizations add column if not exists business_activity text, add column if not exists business_activity_set_at timestamptz;
    alter table intelligence_memory add column if not exists content text, add column if not exists created_at timestamptz, add column if not exists updated_at timestamptz;
    create table organization_locations(id uuid primary key default gen_random_uuid(),organization_id uuid,label text,address text,cep text,city text,region text,maps_url text,latitude numeric,longitude numeric,
      is_primary boolean,status text,notes text,metadata jsonb,created_by uuid,updated_by uuid,created_at timestamptz default now(),updated_at timestamptz default now());`);
  await db.exec(readFileSync("supabase/migrations/0377_company_profile.sql", "utf8"));
  await db.query("insert into profiles values($1)", [user]);
  const real = pgliteClient(db);
  // The helper has no insert: rows go in one by one through the same database.
  client = { rpc: real.rpc, from: (name: string) => Object.assign(real.from(name), { insert: (rows: Record<string, unknown>[]) => ({ select: async () => {
    for (const row of rows) await db.query(`insert into ${name}(${Object.keys(row).join(",")}) values(${Object.keys(row).map((_, i) => "$" + (i + 1)).join(",")})`, Object.values(row).map(v => v && typeof v === "object" ? JSON.stringify(v) : v));
    return { data: [], error: null };
  } }) }) } as unknown as SupabaseClient;
}, 60000);
afterAll(() => db.close());

async function company(activity: string) {
  const id = randomUUID();
  await db.query("insert into organizations(id,business_activity) values($1,$2)", [id, activity]);
  return id;
}
const answer = (organizationId: string, answers: Record<string, unknown>) => saveCompanyAnswers(client, { organizationId, userId: user, answers: answers as never });
const tables = async (org: string) => (await db.query<{ id: string; name: string; enabled: boolean; capacity: number; weekly_hours: typeof week }>("select * from customer_agenda_resources where organization_id=$1 and kind='table'", [org])).rows;
const pizzeria = { dine_in: "sim", tables: "sim", tables_count: 30, tables_seats: 4, tables_join: "sim", tables_minutes: 90, hours: week };

it("turns 30 tables into a working agenda, once", async () => {
  const org = await company("pizzaria_delivery");
  await answer(org, pizzeria);
  expect(await applyAgendaSetup(client, org)).toMatchObject({ state: "ready", message: "Agenda ligada: 30 mesas." });
  await applyAgendaSetup(client, org);
  expect(await tables(org)).toHaveLength(30);
  expect(await readLiveSetup(client, org)).toMatchObject({ tables: true, services: [] });
  expect((await loadCompanyFacts(client, org)).join("\n")).toContain("reserva mesa pela agenda");
  expect((await db.query("select join_tables from customer_agenda_settings where organization_id=$1", [org])).rows[0]).toEqual({ join_tables: true });
});

it("follows a changed answer and turns the agenda off when it is no longer used", async () => {
  const org = await company("pizzaria_delivery");
  await answer(org, pizzeria); await applyAgendaSetup(client, org);
  await answer(org, { tables_count: 10, tables_seats: 6 }); await applyAgendaSetup(client, org);
  const on = (await tables(org)).filter(row => row.enabled);
  expect(on).toHaveLength(10); expect(on.every(row => row.capacity === 6)).toBe(true);
  await answer(org, { tables: "nao" });
  expect((await applyAgendaSetup(client, org)).state).toBe("unused");
  expect((await readLiveSetup(client, org)).tables).toBe(false);
  expect((await loadCompanyFacts(client, org)).join("\n")).toContain("é só chegar");
  await answer(org, { tables: "sim" }); await applyAgendaSetup(client, org);
  expect((await tables(org)).filter(row => row.enabled)).toHaveLength(10);
  expect(await tables(org)).toHaveLength(30);
});

it("does not bring back what the company deleted, until the answer changes", async () => {
  const org = await company("pizzaria_delivery");
  await answer(org, { ...pizzeria, tables_count: 2 }); await applyAgendaSetup(client, org);
  const first = (await tables(org)).map(row => row.id);
  await db.query("select remove_agenda_resources($1,$2)", [org, first]);
  expect((await applyAgendaSetup(client, org)).state).toBe("kept");
  expect((await tables(org)).filter(row => row.enabled)).toHaveLength(0);
  await answer(org, { tables_seats: 6 });
  expect((await applyAgendaSetup(client, org)).state).toBe("ready");
  expect((await tables(org)).filter(row => row.enabled)).toHaveLength(2);
});

it("never touches what the owner registered or edited", async () => {
  const org = await company("pizzaria_delivery");
  await db.query("insert into customer_agenda_settings(organization_id,enabled) values($1,true)", [org]);
  await db.query("insert into customer_agenda_resources(organization_id,name,service_name,kind,duration_minutes,capacity,weekly_hours) values($1,'Varanda','Jantar','table',60,8,$2)", [org, JSON.stringify(week)]);
  await answer(org, pizzeria);
  expect((await applyAgendaSetup(client, org)).state).toBe("kept");
  expect(await tables(org)).toHaveLength(1);
  await answer(org, { tables: "nao" });
  expect((await applyAgendaSetup(client, org)).state).toBe("kept");
  expect((await readLiveSetup(client, org)).tables).toBe(true);

  const other = await company("pizzaria_delivery");
  await answer(other, { ...pizzeria, tables_count: 2 }); await applyAgendaSetup(client, other);
  await db.query("update customer_agenda_resources set capacity=9 where organization_id=$1 and name='Mesa 1'", [other]);
  await answer(other, { tables_seats: 5 }); await applyAgendaSetup(client, other);
  expect((await tables(other)).find(row => row.name === "Mesa 1")?.capacity).toBe(9);
});

it("keeps a half answered company waiting, without a promise", async () => {
  const org = await company("advogado");
  await answer(org, { place: "own", arrival: "scheduled" });
  expect(await applyAgendaSetup(client, org)).toMatchObject({ state: "pending" });
  expect((await loadCompanyFacts(client, org)).join("\n")).toContain("não ofereça horário nem prometa");
});

it("merges answers of two screens, removes one and records the history", async () => {
  const org = await company("advogado");
  await Promise.all([answer(org, { place: "own" }), answer(org, { video: "sim" })]);
  await answer(org, { video: null });
  await answer(org, { place: "own" });
  expect((await readCompanyProfile(client, org))?.answers).toEqual({ place: "own" });
  const log = (await db.query<{ question: string; value: unknown }>("select question,value from company_profile_changes where organization_id=$1 order by id", [org])).rows;
  expect(log).toHaveLength(3); expect(log[2]).toEqual({ question: "video", value: null });
});

it("saves the address, opens it to the public only when people go there and keeps other units", async () => {
  const org = await company("advogado");
  await answer(org, { place: "client" });
  await saveCompanyAddress(client, { organizationId: org, userId: user, location: { address: "Rua A, 10", city: "Curitiba", uf: "pr", cep: "80000-000" } });
  await applyAddressAudience(client, org, user);
  const main = async () => (await db.query<{ address: string; mode: string }>("select address,metadata->>'service_mode' mode from organization_locations where organization_id=$1 and is_primary", [org])).rows[0];
  expect((await main()).mode).toBe("private_headquarters");
  await answer(org, { place: "own" }); await applyAddressAudience(client, org, user);
  expect(await main()).toEqual({ address: "Rua A, 10", mode: "public_storefront" });
});

it("suggests what a company already configured", async () => {
  const org = await company("pizzaria_delivery");
  await answer(org, { ...pizzeria, tables_count: 5 }); await applyAgendaSetup(client, org);
  expect(await suggestAnswers(client, org, "pizzaria_delivery")).toMatchObject({ dine_in: "sim", tables: "sim", tables_count: 5, tables_seats: 4, hours: week });
});

it("lists each client with its owner, answers and what is switched on", async () => {
  const org = await company("pizzaria_delivery"), owner = randomUUID();
  await db.exec("alter table profiles add column if not exists full_name text, add column if not exists phone text; alter table organizations add column if not exists name text; create table if not exists organization_members(organization_id uuid,user_id uuid,role text)");
  await db.query("update organizations set name='Exemplo' where id=$1", [org]);
  await db.query("insert into profiles(id,full_name,phone) values($1,'Titular','11999990000')", [owner]);
  await db.query("insert into organization_members values($1,$2,'owner')", [org, owner]);
  await db.query("insert into whatsapp_instances(id,organization_id,status,metadata) values($1,$2,'connected',$3)", [randomUUID(), org, JSON.stringify({ behavior_config: { agentEnabled: true } })]);
  await answer(org, { ...pizzeria, tables_count: 3 }); await applyAgendaSetup(client, org);
  const base = client as unknown as { from: (name: string) => Record<string, unknown> };
  // The helper has neq only through a filter; archived numbers do not matter here.
  const read = { from: (name: string) => { const q = base.from(name); const select = q.select as (c: string) => Record<string, unknown>; q.select = (c: string) => { const s = select(c); s.neq = () => s; return s; }; return q; } } as unknown as SupabaseClient;
  expect((await listCompanyProfiles(read)).find(row => row.id === org)).toMatchObject({ name: "Exemplo", owner: "Titular", phone: "11999990000", whatsapp: true, agentOn: true, agenda: true });
});
