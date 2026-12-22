import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
let db: PGlite;
const one = async <T>(sql: string) => (await db.query<T>(sql)).rows[0];
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create table credit_topup_policies(organization_id int, enabled boolean, last_error_code text, last_error_at timestamptz);
    create table usage_events(provider text, status text, provider_cost numeric, occurred_at timestamptz);
    create table lead_message_archive(id int primary key, message_id int, media_status text, next_attempt_at timestamptz default now(), claimed_at timestamptz, attempts int default 0);
    create table conversation_messages(id int, lead_id int, created_at timestamptz);
    create function archive_lead_message_snapshot(p jsonb, o text) returns void language sql as $$ insert into lead_message_archive(id,message_id,media_status) values((p->>'id')::int,(p->>'id')::int,'pending') $$;
    create function billing_reliability_snapshot() returns jsonb language sql stable as $$ select jsonb_build_object('topupErrors',(select count(*) from credit_topup_policies where last_error_code is not null)) $$;
    create function billing_attention_details() returns jsonb language sql stable as $$ select jsonb_build_object('n',(select count(*) from (select organization_id from credit_topup_policies where last_error_code is not null) x)) $$;`);
  await db.exec(readFileSync("supabase/migrations/0336_ops_alerts_and_archive_queue.sql", "utf8"));
}, 60000);
afterAll(async () => { await db?.close(); });

it("esquece só a recusa antiga já desligada e mantém cobrança incerta", async () => {
  await db.exec(`insert into credit_topup_policies values
    (1,false,'rejected',now()-interval '40 days'),(2,false,'rejected',now()-interval '1 day'),(3,true,'rejected',now()-interval '40 days'),
    (4,false,'payment_unknown',now()-interval '40 days'),(5,false,'reconciliation_required',now()-interval '40 days'),(6,true,null,null)`);
  expect((await one<{ r: { topupErrors: number } }>("select billing_reliability_snapshot() r")).r.topupErrors).toBe(4);
  expect((await one<{ r: { n: number } }>("select billing_attention_details() r")).r.n).toBe(4);
});
it("soma só o uso do Google desde o saldo informado", async () => {
  await db.exec(`insert into usage_events values('gemini','completed',5,now()-interval '1 hour'),('gemini','completed',7,now()-interval '30 hours'),
    ('gemini','failed',99,now()),('elevenlabs','completed',50,now()),('gemini','completed',11,now()-interval '10 days')`);
  const { r } = await one<{ r: Record<string, number> }>("select gemini_spend_since(now()-interval '2 hours') r");
  expect([Number(r.spent), Number(r.last24h), Number(r.last72h)]).toEqual([5, 5, 12]);
  expect(Number((await one<{ r: Record<string, number> }>("select gemini_spend_since(now()-interval '20 days') r")).r.spent)).toBe(23);
  expect(await one("select has_function_privilege('authenticated','gemini_spend_since(timestamptz)','EXECUTE') ok")).toEqual({ ok: false });
});
it("atende mídias novas antes das tentativas antigas", async () => {
  await db.exec(`insert into lead_message_archive(id,message_id,media_status,next_attempt_at) values(1,1,'retry',now()-interval '5 days'),(2,2,'pending',now()-interval '1 minute'),(3,3,'retry',now()+interval '1 day')`);
  expect((await db.query<{ id: number }>("select id from claim_lead_media_archives(1)")).rows).toEqual([{ id: 2 }]);
  expect((await db.query<{ id: number }>("select id from claim_lead_media_archives(5)")).rows).toEqual([{ id: 1 }]);
});
it("a varredura recupera mensagens recentes sem ler o histórico", async () => {
  await db.exec("insert into conversation_messages values(50,1,now()),(51,1,now()-interval '20 days'),(52,null,now())");
  expect(await one("select backfill_lead_message_archive(10) n")).toEqual({ n: 1 });
});
