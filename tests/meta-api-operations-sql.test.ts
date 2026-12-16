import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";

const org = "11111111-1111-4111-8111-111111111111", project = "22222222-2222-4222-8222-222222222222", key = "33333333-3333-4333-8333-333333333333";
const otherOrg = "44444444-4444-4444-8444-444444444444";
let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create table organizations(id uuid primary key);
  create table connectyhub_api_clients(id uuid primary key,organization_id uuid,status text);
  create table connectyhub_api_keys(id uuid primary key,client_id uuid,organization_id uuid,status text,expires_at timestamptz);
  create table meta_whatsapp_connections(phone_number_id text primary key,organization_id uuid,status text);
  create table meta_whatsapp_messages(id uuid default gen_random_uuid(),direction text,status text,request_key uuid,organization_id uuid,phone_number_id text,phone text,message_type text,text_content text);
  create table connectyhub_webhook_endpoints(id uuid default gen_random_uuid(),client_id uuid,organization_id uuid,url text,status text,events text[]);
  create table connectyhub_webhook_deliveries(id uuid default gen_random_uuid(),endpoint_id uuid,client_id uuid,organization_id uuid,event_type text,target_url text,payload jsonb);
  insert into organizations values('${org}'),('${otherOrg}');
  insert into connectyhub_api_clients values('${project}','${org}','active');
  insert into connectyhub_api_keys values('${key}','${project}','${org}','active',null);`);
  await db.exec(readFileSync("supabase/migrations/0254_official_api.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0297_meta_api_operations.sql", "utf8"));
  await db.exec(`insert into connectyhub_official_api_projects(client_id,monthly_limit,per_minute) values('${project}',2,1000);`);
}, 30000);
afterAll(async () => { await db?.close(); });

type Op = { id: string; replay: boolean; status: string };
async function claim(input: { operation?: string; write?: boolean; idem?: string | null; hash?: string | null; tenant?: string } = {}) {
  const write = input.write ?? true;
  const result = await db.query<{ op: Op }>(
    "select claim_meta_api_operation($1,$2,$3,'publishing',$4,'1234',$5,$6,$7) as op",
    [project, key, input.tenant ?? org, input.operation ?? "posts.create", write, input.idem === undefined ? (write ? "idem-1" : null) : input.idem, input.hash === undefined ? (write ? "hash-1" : null) : input.hash],
  );
  return result.rows[0].op;
}

it("deduplicates writes and rejects a different body under the same key", async () => {
  const [first, second] = await Promise.all([claim(), claim()]);
  expect(first.id).toBe(second.id);
  expect([first, second].filter((op) => op.replay)).toHaveLength(1);
  await expect(claim({ hash: "hash-2" })).rejects.toThrow("idempotency_conflict");
});

it("requires an idempotency key on writes but not on reads", async () => {
  await expect(claim({ idem: null })).rejects.toThrow(/idempotency_required|check constraint/);
  const read = await claim({ write: false, operation: "posts.list" });
  expect(read).toMatchObject({ replay: false, status: "succeeded" });
});

it("denies a key used for another company, a revoked key and a paused project", async () => {
  await expect(claim({ idem: "x-tenant", tenant: otherOrg })).rejects.toThrow("access_denied");
  await db.exec("update connectyhub_api_keys set status='revoked'");
  await expect(claim({ idem: "x-revoked" })).rejects.toThrow("access_denied");
  await db.exec("update connectyhub_api_keys set status='active';update connectyhub_official_api_projects set enabled=false");
  await expect(claim({ idem: "x-paused" })).rejects.toThrow("official_api_disabled");
  await db.exec("update connectyhub_official_api_projects set enabled=true");
});

it("caps monthly writes but still replays an accepted write", async () => {
  await claim({ idem: "idem-2", hash: "h2" });
  await expect(claim({ idem: "idem-3", hash: "h3" })).rejects.toThrow("monthly_limit");
  expect((await claim()).replay).toBe(true);
  // Reads do not spend the monthly write quota.
  await expect(claim({ write: false, operation: "posts.list" })).resolves.toBeDefined();
});

it("shares one per-minute budget with the WhatsApp official API", async () => {
  await db.exec(`update connectyhub_official_api_projects set monthly_limit=100, per_minute=6;
  insert into connectyhub_official_api_operations(client_id,api_key_id,organization_id,phone_number_id,operation,idempotency_key,request_hash) values('${project}','${key}','${org}','1','messages','wa-1','h'),('${project}','${key}','${org}','1','messages','wa-2','h');`);
  // 4 Meta rows (2 writes + 2 reads) + 2 WhatsApp rows already used the minute.
  await expect(claim({ write: false, operation: "posts.list" })).rejects.toThrow("rate_limited");
  await db.exec("update connectyhub_official_api_projects set per_minute=1000");
});

it("finishes a write once and hides the table from signed-in users", async () => {
  const op = await claim({ idem: "idem-finish", hash: "hf" });
  await db.query("select finish_meta_api_operation($1,$2,'succeeded','{\"id\":\"post_1\"}'::jsonb)", [project, op.id]);
  await db.query("select finish_meta_api_operation($1,$2,'failed',null)", [project, op.id]);
  const row = await db.query<{ status: string; result: { id: string } }>("select status,result from connectyhub_meta_api_operations where id=$1", [op.id]);
  expect(row.rows[0]).toMatchObject({ status: "succeeded", result: { id: "post_1" } });
  await db.exec("set role authenticated");
  await expect(db.query("select * from connectyhub_meta_api_operations")).rejects.toThrow(/permission denied/);
  await expect(db.query("select claim_meta_api_operation($1,$2,$3,'publishing','posts.list',null,false)", [project, key, org])).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});

it("lets a write that certainly failed run again under the same key, never an uncertain one", async () => {
  const failed = await claim({ idem: "idem-retry", hash: "hr" });
  await db.query("select finish_meta_api_operation($1,$2,'failed',null)", [project, failed.id]);
  const again = await claim({ idem: "idem-retry", hash: "hr" });
  expect(again).toMatchObject({ id: failed.id, replay: false, status: "processing" });
  await db.query("select finish_meta_api_operation($1,$2,'uncertain',null)", [project, again.id]);
  expect(await claim({ idem: "idem-retry", hash: "hr" })).toMatchObject({ replay: true, status: "uncertain" });
});
