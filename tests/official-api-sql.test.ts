import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {beforeAll,afterAll,expect,it} from "vitest";
const org="11111111-1111-4111-8111-111111111111",project="22222222-2222-4222-8222-222222222222",key="33333333-3333-4333-8333-333333333333";
let db:PGlite;
beforeAll(async()=>{
 db=new PGlite();
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table organizations(id uuid primary key);
 create table connectyhub_api_clients(id uuid primary key,organization_id uuid,status text);
 create table connectyhub_api_keys(id uuid primary key,client_id uuid,organization_id uuid,status text,expires_at timestamptz);
 create table meta_whatsapp_connections(phone_number_id text primary key,organization_id uuid,status text);
 create table meta_whatsapp_messages(id uuid default gen_random_uuid(),direction text,status text,request_key uuid,organization_id uuid,phone_number_id text,phone text,message_type text,text_content text);
 create table connectyhub_webhook_endpoints(id uuid default gen_random_uuid(),client_id uuid,organization_id uuid,url text,status text,events text[]);
 create table connectyhub_webhook_deliveries(id uuid default gen_random_uuid(),endpoint_id uuid,client_id uuid,organization_id uuid,event_type text,target_url text,payload jsonb);
 insert into organizations values('${org}');insert into connectyhub_api_clients values('${project}','${org}','active');insert into connectyhub_api_keys values('${key}','${project}','${org}','active',null);insert into meta_whatsapp_connections values('123456','${org}','connected');`);
 await db.exec(readFileSync('supabase/migrations/0254_official_api.sql','utf8'));
 await db.exec(`insert into connectyhub_official_api_projects(client_id,monthly_limit) values('${project}',2);insert into connectyhub_official_api_grants values('${project}','123456');`);
},30000);
afterAll(async()=>{await db?.close();});
it("limits authentication per recipient without storing phone or code in operations",async()=>{
 await db.exec("update connectyhub_official_api_projects set monthly_limit=100");
 const authClaim=(id:string,recipient="recipient-hmac")=>db.query("select claim_official_api_operation($1,$2,$3,'123456','authentication/messages',$4,'body-hmac',$5)",[project,key,org,id,recipient]);
 for(let i=0;i<5;i++)await authClaim(`otp-${i}`);
 await expect(authClaim("otp-sixth")).rejects.toThrow("rate_limited");
 await expect(authClaim("otp-0")).resolves.toBeDefined();
 await expect(authClaim("otp-other","another-hmac")).resolves.toBeDefined();
 await db.exec("delete from connectyhub_official_api_operations where operation='authentication/messages';update connectyhub_official_api_projects set monthly_limit=2");
});
async function claim(id:string,hash="hash",phone="123456",tenant=org){const r=await db.query<{op:{id:string;replay:boolean}}>("select claim_official_api_operation($1,$2,$3,$4,'messages',$5,$6) as op",[project,key,tenant,phone,id,hash]);return r.rows[0].op;}
it("deduplicates concurrent requests and rejects different bodies",async()=>{
 const ops=await Promise.all([claim("same-request"),claim("same-request")]);expect(ops[0].id).toBe(ops[1].id);expect(ops.filter(o=>o.replay)).toHaveLength(1);
 await expect(claim("same-request","changed")).rejects.toThrow("idempotency_conflict");
});
it("rejects foreign tenant, foreign phone, revoked key and paused project",async()=>{
 await expect(claim("bad-tenant","hash","123456",key)).rejects.toThrow("access_denied");
 await expect(claim("bad-phone","hash","999999")).rejects.toThrow("access_denied");
 await db.exec(`update connectyhub_api_keys set status='revoked';`);await expect(claim("revoked")).rejects.toThrow("access_denied");
 await db.exec(`update connectyhub_api_keys set status='active';update connectyhub_official_api_projects set enabled=false;`);await expect(claim("paused")).rejects.toThrow("disabled");
 await db.exec(`update connectyhub_official_api_projects set enabled=true;`);
});
it("enforces monthly quota atomically but allows idempotent replay",async()=>{
 await claim("second-request");await expect(claim("third-request")).rejects.toThrow("monthly_limit");expect((await claim("same-request")).replay).toBe(true);
});
it("queues minimal durable receipts once and exposes no direct tables to signed-in users",async()=>{
 const op=await claim("same-request");
 await db.exec(`insert into connectyhub_webhook_endpoints(client_id,organization_id,url,status,events) values('${project}','${org}','https://example.com/hook','active',array['whatsapp.*']);
 insert into meta_whatsapp_messages(direction,status,request_key,organization_id,phone_number_id) values('outbound','sending','${op.id}','${org}','123456');
 update meta_whatsapp_messages set status='accepted';update meta_whatsapp_messages set status='delivered';update meta_whatsapp_messages set status='delivered';`);
 const result=await db.query<{payload:Record<string,unknown>}>("select payload from connectyhub_webhook_deliveries");expect(result.rows).toHaveLength(2);expect(Object.keys(result.rows[0].payload)).toEqual(expect.arrayContaining(["event_id","event","project_id","occurred_at","data"]));
 expect(JSON.stringify(result.rows)).not.toMatch(/code|token|text_content/);
 await db.exec("set role authenticated");await expect(db.query("select * from connectyhub_official_api_operations")).rejects.toThrow(/permission denied/);await db.exec("reset role");
});
it("routes inbound events only to explicitly granted projects and stops at pause",async()=>{
 await db.exec(`insert into meta_whatsapp_messages(direction,status,organization_id,phone_number_id,phone,message_type,text_content) values('inbound','received','${org}','123456','5511999990000','text','Preciso de ajuda');`);
 const result=await db.query<{payload:{data:{text:string}}}>("select payload from connectyhub_webhook_deliveries where event_type='whatsapp.message.received'");expect(result.rows).toHaveLength(1);expect(result.rows[0].payload.data.text).toBe("Preciso de ajuda");
 await db.exec(`update connectyhub_official_api_projects set enabled=false;insert into meta_whatsapp_messages(direction,status,organization_id,phone_number_id,phone,message_type,text_content) values('inbound','received','${org}','123456','5511999990000','text','Não encaminhar');`);
 expect((await db.query("select * from connectyhub_webhook_deliveries where event_type='whatsapp.message.received'")).rows).toHaveLength(1);
 await db.exec("update connectyhub_official_api_projects set enabled=true");
});
