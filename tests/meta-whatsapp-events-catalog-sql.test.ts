import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const org = "11111111-1111-4111-8111-111111111111";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create table organizations(id uuid primary key);
  create table connectyhub_api_clients(id uuid primary key,organization_id uuid,status text);
  insert into organizations values('${org}');`);
  await db.exec(readFileSync("supabase/migrations/0298_meta_whatsapp_events_catalog.sql", "utf8"));
}, 30000);
afterAll(async () => { await db?.close(); });

const event = (eventId: string, extra = "'clid-1', null") =>
  db.query(`insert into meta_whatsapp_conversion_events(organization_id,waba_id,phone_number_id,event_name,event_id,event_time,ctwa_clid,phone_hash,source)
    values('${org}','111111','222222','Purchase','${eventId}',1,${extra},'api') on conflict do nothing returning id`);

it("keeps one event per company, account, name and event id", async () => {
  expect((await event("order-1")).rows).toHaveLength(1);
  expect((await event("order-1")).rows).toHaveLength(0);
  expect((await event("order-2")).rows).toHaveLength(1);
});

it("requires a click id or a hashed phone and a known event name", async () => {
  await expect(event("no-match", "null, null")).rejects.toThrow(/check/);
  await expect(event("bad-hash", "null, 'not-a-hash'")).rejects.toThrow(/check/);
  await expect(db.query(`insert into meta_whatsapp_conversion_events(organization_id,waba_id,phone_number_id,event_name,event_id,event_time,ctwa_clid,source) values('${org}','1','2','Lead','x',1,'c','api')`)).rejects.toThrow(/check/);
});

it("purges ad clicks after 30 days", async () => {
  await db.exec(`insert into meta_whatsapp_ad_clicks(organization_id,phone_number_id,phone,ctwa_clid,clicked_at) values
    ('${org}','222222','5511999990000','old',now()-interval '31 days'),('${org}','222222','5511999990000','new',now()-interval '1 day');`);
  const purged = await db.query<{ n: number }>("select purge_meta_whatsapp_ad_clicks() as n");
  expect(purged.rows[0].n).toBe(1);
  expect((await db.query("select ctwa_clid from meta_whatsapp_ad_clicks")).rows).toEqual([{ ctwa_clid: "new" }]);
});

it("hides measurement and catalog tables from signed-in users", async () => {
  await db.exec("set role authenticated");
  for (const table of ["meta_whatsapp_ad_clicks", "meta_whatsapp_datasets", "meta_whatsapp_conversion_events", "meta_catalog_links", "meta_catalog_batches"]) {
    await expect(db.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
  }
  await db.exec("reset role");
});
