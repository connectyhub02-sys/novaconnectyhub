import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";

const org = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";
const client = "33333333-3333-4333-8333-333333333333";
const conversation = "44444444-4444-4444-8444-444444444444";
const comments = "55555555-5555-4555-8555-555555555555";
const post = "66666666-6666-4666-8666-666666666666";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create schema auth; create table auth.users(id uuid primary key);
  create table organizations(id uuid primary key);
  create table connectyhub_api_clients(id uuid primary key,organization_id uuid,status text);
  create table connectyhub_api_keys(id uuid primary key);
  create table connectyhub_webhook_endpoints(id uuid primary key default gen_random_uuid(),client_id uuid,organization_id uuid,url text,status text default 'active',events text[]);
  create table connectyhub_webhook_deliveries(id uuid primary key default gen_random_uuid(),endpoint_id uuid,client_id uuid,organization_id uuid,event_type text not null,target_url text not null,status text default 'queued',payload jsonb not null default '{}');
  create table conversations(id uuid primary key,organization_id uuid,channel text,metadata jsonb default '{}');
  create table conversation_messages(id uuid primary key default gen_random_uuid(),organization_id uuid,conversation_id uuid,provider text,direction text,message_type text,text_content text,occurred_at timestamptz default now());
  create table meta_lead_deliveries(id uuid primary key default gen_random_uuid(),organization_id uuid,page_id text,form_id text,leadgen_id text,lead_id uuid,status text default 'pending');
  create type content_pipeline_status as enum ('draft','approved','scheduled','published','archived');
  create table content_pipeline_items(id uuid primary key,organization_id uuid,content_type text,status content_pipeline_status default 'draft',scheduled_for timestamptz,published_at timestamptz,metadata jsonb default '{}');
  insert into organizations values('${org}'),('${other}');
  insert into connectyhub_api_clients values('${client}','${org}','active');
  insert into conversations values('${conversation}','${org}','instagram_direct','{"external_user_id":"9"}'),('${comments}','${org}','facebook_comments','{"source_post_id":"p1"}');
  insert into content_pipeline_items(id,organization_id,content_type) values('${post}','${org}','meta_organic_post');`);
  await db.exec(readFileSync("supabase/migrations/0299_meta_api_control_events.sql", "utf8"));
}, 30000);
afterAll(async () => { await db?.close(); });
beforeEach(async () => {
  await db.exec(`delete from connectyhub_webhook_deliveries; delete from connectyhub_webhook_endpoints; delete from connectyhub_meta_api_settings;
  update connectyhub_meta_api_global set enabled=true;
  insert into connectyhub_webhook_endpoints(client_id,organization_id,url,events) values('${client}','${org}','https://a.example/meta','{meta.*}'),('${client}','${org}','https://b.example/wa','{messages}');`);
});

const events = async () => (await db.query<{ event_type: string; target_url: string }>("select event_type,target_url from connectyhub_webhook_deliveries order by event_type")).rows;
const message = (conversationId: string, direction = "inbound", provider = "meta", organization = org) =>
  db.exec(`insert into conversation_messages(organization_id,conversation_id,provider,direction,text_content) values('${organization}','${conversationId}','${provider}','${direction}','oi')`);

it("queues inbound Meta messages and comments only for endpoints that asked for Meta events", async () => {
  await message(conversation);
  await message(comments);
  await message(conversation, "outbound");
  await message(conversation, "inbound", "uazapi");
  expect(await events()).toEqual([
    { event_type: "meta.comment.received", target_url: "https://a.example/meta" },
    { event_type: "meta.message.received", target_url: "https://a.example/meta" },
  ]);
});

it("never sends a company's events to another company's endpoint", async () => {
  await message(conversation, "inbound", "meta", other);
  expect(await events()).toEqual([]);
});

it("respects families turned off by the administration and the global switch", async () => {
  await db.exec(`insert into connectyhub_meta_api_settings(client_id,disabled_families) values('${client}','{inbox}')`);
  await message(conversation);
  await message(comments);
  expect((await events()).map((row) => row.event_type)).toEqual(["meta.comment.received"]);
  await db.exec("update connectyhub_meta_api_global set enabled=false");
  await message(comments);
  expect(await events()).toHaveLength(1);
});

it("queues a lead once, when it is imported", async () => {
  await db.exec(`insert into meta_lead_deliveries(id,organization_id,page_id,form_id,leadgen_id) values('77777777-7777-4777-8777-777777777777','${org}','1','2','3')`);
  expect(await events()).toEqual([]);
  await db.exec(`update meta_lead_deliveries set status='imported'`);
  await db.exec(`update meta_lead_deliveries set status='imported'`);
  expect((await events()).map((row) => row.event_type)).toEqual(["meta.lead.received"]);
});

it("queues each publish failure attempt and the final publication once", async () => {
  await db.exec(`update content_pipeline_items set metadata='{"publish_status":"failed","publish_attempt_count":"1"}'`);
  await db.exec(`update content_pipeline_items set metadata=metadata||'{"note":"x"}'`);
  await db.exec(`update content_pipeline_items set metadata='{"publish_status":"failed","publish_attempt_count":"2"}'`);
  await db.exec(`update content_pipeline_items set status='published',published_at=now(),metadata='{"publish_status":"published","publish_attempt_count":"3"}'`);
  await db.exec(`update content_pipeline_items set metadata=metadata||'{"note":"y"}'`);
  expect((await events()).map((row) => row.event_type)).toEqual(["meta.publish.failed", "meta.publish.failed", "meta.publish.published"]);
});

it("hides control tables from signed-in users", async () => {
  await db.exec("set role authenticated");
  for (const table of ["connectyhub_meta_api_settings", "connectyhub_meta_api_global", "connectyhub_meta_onboarding_sessions"]) {
    await expect(db.query(`select * from ${table}`)).rejects.toThrow(/permission denied/);
  }
  await db.exec("reset role");
});

it("never blocks the message when queueing the webhook fails", async () => {
  await db.exec("alter table connectyhub_webhook_deliveries add constraint no_meta check (event_type not like 'meta.%')");
  await message(conversation);
  expect((await db.query("select count(*)::int as n from conversation_messages where conversation_id=$1", [conversation])).rows).toEqual([{ n: expect.any(Number) }]);
  expect(await events()).toEqual([]);
  await db.exec("alter table connectyhub_webhook_deliveries drop constraint no_meta");
});
