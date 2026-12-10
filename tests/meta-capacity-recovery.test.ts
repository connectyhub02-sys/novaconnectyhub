import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_campaigns(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number_id text,name text,template_name text,language text,template_snapshot jsonb,parameters jsonb,consent_note text,created_by uuid,request_key uuid,request_fingerprint text,status text default 'draft',pause_code text,retry_after timestamptz,scheduled_at timestamptz default now(),updated_at timestamptz default now(),auto_resume boolean default false,auto_retry_attempts integer default 0,unique(organization_id,request_key));
 create table meta_whatsapp_campaign_recipients(id uuid primary key default gen_random_uuid(),organization_id uuid,campaign_id uuid,phone text,recipient_name text,message_id uuid,status text default 'pending',request_key uuid default gen_random_uuid());
 create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,phone_number_id text,provider_message_id text,status text,direction text,error_code text,updated_at timestamptz);
 create table meta_whatsapp_receipts(phone_number_id text,provider_message_id text,status text,primary key(phone_number_id,provider_message_id,status));
 create table maintenance_audit_logs(event_type text,target_table text,target_id uuid,metadata jsonb);`);
 await db.exec(readFileSync('supabase/migrations/0277_meta_capacity_queue_recovery.sql','utf8'));
 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,name,status,phone_number_id) values($1,$2,'Original','completed','sender')",[id(1),id(100)]);
 const cases=[['131048','failed','-1 hour'],['131049','failed','-25 hours'],['131049','failed','-1 hour'],['131026','failed','-25 hours'],['131048','delivered','-25 hours'],['131048','failed','-25 hours']];
 for(const [i,c] of cases.entries()){
  await db.query("insert into meta_whatsapp_messages values($1,$2,'sender',$3,$4,'outbound',$5,now()+$6::interval)",[id(i+10),id(100),`wamid-${i}`,c[1],c[0],c[2]]);
  await db.query("insert into meta_whatsapp_campaign_recipients(id,organization_id,campaign_id,phone,message_id,status) values($1,$2,$3,$4,$1,'sent')",[id(i+10),id(100),id(1),`551199999000${i}`]);
 }
 await db.exec("insert into meta_whatsapp_receipts values('sender','wamid-5','delivered')");
},20000);
afterAll(()=>db.close());
it('filters real failures, late deliveries, permanent errors and the 24h recipient cooldown',async()=>{
 const result=await db.query<{v:{eligible:number;excluded:number}}>('select meta_campaign_recovery_preview($1,$2) v',[id(100),id(1)]);
 expect(result.rows[0].v).toEqual({eligible:2,excluded:3});
 await expect(db.query('select meta_campaign_recovery_preview($1,$2)',[id(101),id(1)])).rejects.toThrow('CAMPAIGN_NOT_FOUND');
 for(const role of ['anon','authenticated']){
  await db.exec(`set role ${role}`);await expect(db.query('select meta_campaign_recovery_preview($1,$2)',[id(100),id(1)])).rejects.toThrow(/permission denied/);await db.exec('reset role');
 }
});
it('creates one tenant-scoped draft with fresh message keys, without changing original sends',async()=>{
 const before=(await db.query<{request_key:string}>('select * from meta_whatsapp_campaign_recipients where campaign_id=$1 order by id',[id(1)])).rows;
 const args=[id(100),id(1),id(200),id(300)];
 const draft=(await db.query<{v:string}>('select create_meta_campaign_recovery($1,$2,$3,$4) v',args)).rows[0].v;
 expect((await db.query<{v:string}>('select create_meta_campaign_recovery($1,$2,$3,$4) v',args)).rows[0].v).toBe(draft);
 expect((await db.query('select status from meta_whatsapp_campaigns where id=$1',[draft])).rows).toEqual([{status:'draft'}]);
 const children=(await db.query<{status:string;request_key:string;recovery_source_id:string}>('select * from meta_whatsapp_campaign_recipients where campaign_id=$1',[draft])).rows;
 expect(children).toHaveLength(2);expect(children.every(r=>r.status==='pending')).toBe(true);
 expect(children.every(r=>!before.some(b=>b.request_key===r.request_key))).toBe(true);
 expect(new Set(children.map(r=>r.recovery_source_id))).toEqual(new Set([id(10),id(11)]));
 expect((await db.query<{request_key:string}>('select * from meta_whatsapp_campaign_recipients where campaign_id=$1 order by id',[id(1)])).rows).toEqual(before);
 await expect(db.query('select create_meta_campaign_recovery($1,$2,$3,$4)',[id(100),id(1),id(200),id(301)])).rejects.toThrow('NO_ELIGIBLE_FAILURES');
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() n')).rows[0].n).toBe(0);
});
it('resumes only due automatic capacity waits, preserving manual pauses and in-flight work',async()=>{
 const cases=[['meta_capacity_wait',true,'pending'],['meta_capacity_check',true,'pending'],['meta_capacity_wait',false,'pending'],['131048',true,'pending'],['meta_capacity_wait',true,'processing']];
 for(const [i,c] of cases.entries()){
  await db.query("insert into meta_whatsapp_campaigns(id,organization_id,status,pause_code,auto_resume,retry_after) values($1,$2,'paused',$3,$4,now()-interval '1 minute')",[id(400+i),id(100),c[0],c[1]]);
  await db.query('insert into meta_whatsapp_campaign_recipients(campaign_id,organization_id,status) values($1,$2,$3)',[id(400+i),id(100),c[2]]);
 }
 const before=(await db.query('select * from meta_whatsapp_campaign_recipients order by id')).rows;
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() n')).rows[0].n).toBe(2);
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() n')).rows[0].n).toBe(0);
 expect((await db.query('select * from meta_whatsapp_campaign_recipients order by id')).rows).toEqual(before);
});
