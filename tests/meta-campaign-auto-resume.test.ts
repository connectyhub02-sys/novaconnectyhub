import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {automaticCampaignPause,campaignPause} from '../src/lib/meta/campaign-pause-policy';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_campaigns(id uuid primary key,organization_id uuid,status text,pause_code text,retry_after timestamptz,scheduled_at timestamptz default now(),updated_at timestamptz default now());
 create table meta_whatsapp_campaign_recipients(id uuid primary key,organization_id uuid,campaign_id uuid,status text,request_key uuid);
 create table maintenance_audit_logs(event_type text,target_table text,target_id uuid,metadata jsonb);`);
 await db.exec(readFileSync('supabase/migrations/0271_meta_campaign_auto_resume.sql','utf8'));
},20000);
afterAll(()=>db.close());
it('retries transient waits with increasing intervals, never before the provider deadline',()=>{
 const now=Date.parse('2026-12-09T20:00:00Z');
 const error=Object.assign(new Error('Limite'),{code:'80008',retryAt:'2026-12-09T20:30:00Z'});
 expect(automaticCampaignPause(error,0,now)).toMatchObject({auto_resume:true,auto_retry_attempts:1,retry_after:new Date(error.retryAt).toISOString()});
 const delays=[0,1,2,3,4,8].map(n=>Date.parse(automaticCampaignPause({code:'80008'},n,now).retry_after)-now);
 expect(delays).toEqual([300000,600000,1200000,2400000,3600000,3600000]);
 expect(Date.parse(automaticCampaignPause({code:'template_refresh_pending'},0,now).retry_after)-now).toBe(60000);
 expect(campaignPause(new Error('Pagamento necessário')).auto_resume).toBe(false);
});
it('only resumes due confirmed transient pauses and never touches recipient states or keys',async()=>{
 const scenarios=[
  ['paused',true,'80008','-1 minute','pending'],
  ['paused',true,'template_refresh_pending','-1 minute','pending'],
  ['paused',false,'80008','-1 minute','pending'],
  ['paused',true,'manual','-1 minute','pending'],
  ['paused',true,'80008','10 minutes','pending'],
  ['draft',true,'80008','-1 minute','pending'],
  ['cancelled',true,'80008','-1 minute','pending'],
  ['paused',true,'80008','-1 minute','processing'],
  ['paused',true,'80008','-1 minute','sent'],
  ['paused',true,'send_error','-1 minute','pending'],
 ];
 for(const [i,s] of scenarios.entries()){
  await db.query("insert into meta_whatsapp_campaigns(id,organization_id,status,auto_resume,pause_code,retry_after) values($1,$2,$3,$4,$5,now()+$6::interval)",[id(i+1),id(100),...s.slice(0,4)]);
  await db.query('insert into meta_whatsapp_campaign_recipients values($1,$2,$1,$3,$1)',[id(i+1),id(100),s[4]]);
 }
 // An in-flight recipient prevents a second scheduler from resuming a half-finished batch.
 await db.query("insert into meta_whatsapp_campaign_recipients values($1,$2,$3,'processing',$1)",[id(80),id(100),id(8)]);
 const before=(await db.query('select * from meta_whatsapp_campaign_recipients order by id')).rows;
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() as n')).rows[0].n).toBe(2);
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() as n')).rows[0].n).toBe(0);
 expect((await db.query('select * from meta_whatsapp_campaign_recipients order by id')).rows).toEqual(before);
 expect((await db.query<{id:string}>("select id from meta_whatsapp_campaigns where status='running' order by id")).rows.map(r=>r.id)).toEqual([id(1),id(2)]);
 expect((await db.query('select * from maintenance_audit_logs')).rows).toHaveLength(2);
});
it('a user pause or cancellation removes eligibility, including after a prior automatic resume',async()=>{
 await db.query("update meta_whatsapp_campaigns set status='paused',auto_resume=false,pause_code='manual',retry_after=null where id=$1",[id(1)]);
 await db.query("update meta_whatsapp_campaigns set status='cancelled',auto_resume=false where id=$1",[id(2)]);
 expect((await db.query<{n:number}>('select resume_due_meta_campaigns() as n')).rows[0].n).toBe(0);
 for(const role of ['anon','authenticated']){
  await db.exec(`set role ${role}`);await expect(db.query('select resume_due_meta_campaigns()')).rejects.toThrow(/permission denied/);await db.exec('reset role');
 }
});
