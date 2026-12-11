import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const org=id(100);
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_campaigns(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number_id text,name text,template_name text,language text,template_snapshot jsonb,parameters jsonb,consent_note text,created_by uuid,request_key uuid,request_fingerprint text,status text default 'draft',pause_code text,retry_after timestamptz,scheduled_at timestamptz default now(),updated_at timestamptz default now(),auto_resume boolean default false,auto_retry_attempts integer default 0,created_at timestamptz default now(),queue_entered_at timestamptz,queue_started_at timestamptz,unique(organization_id,request_key));
 create table meta_whatsapp_campaign_recipients(id uuid primary key default gen_random_uuid(),organization_id uuid,campaign_id uuid,phone text,recipient_name text,message_id uuid,status text default 'pending',request_key uuid default gen_random_uuid(),unique(campaign_id,phone));
 create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,phone_number_id text,provider_message_id text,status text,direction text,error_code text,updated_at timestamptz);
 create table meta_whatsapp_receipts(phone_number_id text,provider_message_id text,status text,primary key(phone_number_id,provider_message_id,status));
 create table maintenance_audit_logs(event_type text,target_table text,target_id uuid,metadata jsonb);`);
 await db.exec(readFileSync('supabase/migrations/0277_meta_capacity_queue_recovery.sql','utf8'));

 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,name,template_name,status,phone_number_id) values($1,$2,'Original','offer','completed','sender')",[id(1),org]);
 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,name,template_name,status,phone_number_id,request_fingerprint) values($1,$2,'Recovery','offer','completed','sender',$3)",[id(2),org,'recovery:'+id(1)]);
 // This represents an existing production recovery, created before the new migration.
 await db.exec(readFileSync('supabase/migrations/0282_meta_campaign_recovery_groups.sql','utf8'));
 const original=['delivered','failed','failed','failed','failed','failed','uncertain'];
 for(const [i,status] of original.entries()){
  await db.query("insert into meta_whatsapp_messages values($1,$2,'sender',$3,$4,'outbound','131026',now())",[id(10+i),org,'msg-'+i,status]);
  await db.query("insert into meta_whatsapp_campaign_recipients(id,organization_id,campaign_id,phone,message_id,status) values($1,$2,$3,$4,$1,$5)",[id(10+i),org,id(1),'551199999000'+i,status==='uncertain'?'uncertain':'sent']);
 }
 const children=['delivered','failed','pending','skipped'];
 for(const [i,status] of children.entries()){
  if(i<2)await db.query("insert into meta_whatsapp_messages values($1,$2,'sender',$3,$4,'outbound','131048',now())",[id(20+i),org,'child-'+i,status]);
  await db.query("insert into meta_whatsapp_campaign_recipients(id,organization_id,campaign_id,phone,message_id,status,recovery_source_id) values($1,$2,$3,$4,$5,$6,$7)",[id(20+i),org,id(2),'551199999000'+(i+1),i<2?id(20+i):null,status==='delivered'?'sent':status,id(11+i)]);
 }
 await db.exec("insert into meta_whatsapp_receipts values('sender','msg-4','delivered')");
},20000);
afterAll(()=>db.close());
type Group={id:string;summary:{total:number;counts:Record<string,number>;recovered:number;recovery_reserved:number;recovery_exhausted:number;recovery_eligible:number};recoveries:{id:string;counts:Record<string,number>}[]};
async function page(status='',q='',page=1,tenant=org){return(await db.query<{v:{campaigns:Group[];total:number;page:number}}>('select meta_whatsapp_campaign_group_page($1,$2,$3,\'\',$4) v',[tenant,q,status,page])).rows[0].v;}
it('backfills lineage and consolidates unique people, including late delivery over failure',async()=>{
 const result=await page();expect(result.total).toBe(1);expect(result.campaigns).toHaveLength(1);
 const root=result.campaigns[0];expect(root.recoveries).toHaveLength(1);expect(root.recoveries[0].id).toBe(id(2));
 expect(root.summary).toEqual({total:7,counts:{delivered:3,failed:2,pending:1,uncertain:1},recovered:1,recovery_reserved:4,recovery_exhausted:1,recovery_eligible:0});
 // Initial counts remain available independently; totals never add the same recipients twice.
 expect(root).toMatchObject({total:7,counts:{delivered:2,failed:4,uncertain:1}});
 expect((await page('','Recovery')).campaigns[0].id).toBe(id(1));
 expect((await page('','',1,id(999))).campaigns).toEqual([]);
});
it('filters and paginates root campaigns while retaining an active child in the result',async()=>{
 await db.query("update meta_whatsapp_campaigns set status='running',queue_entered_at=now(),queue_started_at=null where id=$1",[id(2)]);
 expect((await page('queued')).campaigns[0].id).toBe(id(1));
 for(let n=200;n<213;n++)await db.query("insert into meta_whatsapp_campaigns(id,organization_id,name,template_name,status,created_at) values($1,$2,$3,'offer','draft',now()+$4::interval)",[id(n),org,'Other '+n,`${n} minutes`]);
 const first=await page();expect(first.total).toBe(14);expect(first.campaigns).toHaveLength(12);
 const last=await page('','',50);expect(last.page).toBe(2);expect(last.campaigns).toHaveLength(2);
 expect((await page('','%')).total).toBe(0);
});
it('reserves one recovery per contact, idempotently, and rejects a second recovery or forged lineage',async()=>{
 await db.query("update meta_whatsapp_campaigns set status='completed' where id=$1",[id(200)]);
 for(let i=300;i<302;i++){
  await db.query("insert into meta_whatsapp_messages values($1,$2,'sender',$3,'failed','outbound','131048',now())",[id(i),org,'test-'+i]);
  await db.query("insert into meta_whatsapp_campaign_recipients(id,organization_id,campaign_id,phone,message_id,status) values($1,$2,$3,$4,$1,'sent')",[id(i),org,id(200),'55119999'+i]);
 }
 // Merely inspecting eligible contacts never consumes the recovery.
 for(let i=0;i<2;i++)expect((await db.query<{v:{eligible:number}}>('select meta_campaign_recovery_preview($1,$2) v',[org,id(200)])).rows[0].v.eligible).toBe(2);
 const args=[org,id(200),id(500),id(501)];
 const draft=(await db.query<{v:string}>('select create_meta_campaign_recovery($1,$2,$3,$4) v',args)).rows[0].v;
 expect((await db.query<{v:string}>('select create_meta_campaign_recovery($1,$2,$3,$4) v',args)).rows[0].v).toBe(draft);
 expect((await db.query('select status,recovery_parent_id from meta_whatsapp_campaigns where id=$1',[draft])).rows[0]).toEqual({status:'draft',recovery_parent_id:id(200)});
 await expect(db.query('select create_meta_campaign_recovery($1,$2,$3,$4)',[org,id(200),id(500),id(502)])).rejects.toThrow('NO_ELIGIBLE_FAILURES');
 await expect(db.query('select create_meta_campaign_recovery($1,$2,$3,$4)',[org,draft,id(500),id(503)])).rejects.toThrow('NO_ELIGIBLE_FAILURES');
 await expect(db.query("insert into meta_whatsapp_campaigns(organization_id,recovery_parent_id) values($1,$2)",[id(999),id(200)])).rejects.toThrow('INVALID_RECOVERY_PARENT');
 await expect(db.query("insert into meta_whatsapp_campaign_recipients(organization_id,campaign_id,phone,recovery_source_id) values($1,$2,'wrong-phone',$3)",[org,draft,id(300)])).rejects.toThrow('INVALID_RECOVERY_CONTACT');
 // An already-reserved contact is protected by the existing unique index, even in another draft.
 await expect(db.query("insert into meta_whatsapp_campaign_recipients(organization_id,campaign_id,phone,recovery_source_id) values($1,$2,'55119999300',$3)",[org,draft,id(300)])).rejects.toThrow(/duplicate key/);
});
it('denies direct client access to all tenant-selecting summaries',async()=>{
 for(const role of ['anon','authenticated']){
  await db.exec(`set role ${role}`);await expect(page()).rejects.toThrow(/permission denied/);
  await expect(db.query('select meta_campaign_group_summary($1,$2)',[org,id(1)])).rejects.toThrow(/permission denied/);
  await db.exec('reset role');
 }
});

