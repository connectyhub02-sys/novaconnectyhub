import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,beforeEach,afterAll,it,expect} from 'vitest';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_connections(organization_id uuid,phone_number_id text);
 create table meta_whatsapp_campaigns(id uuid primary key,organization_id uuid,phone_number_id text,name text,template_name text,status text default 'draft',created_at timestamptz default now(),scheduled_at timestamptz default now(),updated_at timestamptz default now(),auto_resume boolean default false,auto_retry_attempts integer default 0,pause_code text,pause_reason text,pause_details jsonb,paused_at timestamptz,retry_after timestamptz);
 create table meta_whatsapp_campaign_recipients(id uuid primary key,organization_id uuid,campaign_id uuid,status text default 'pending',request_key uuid,message_id uuid,detail text,updated_at timestamptz default now());
 create table meta_whatsapp_messages(id uuid,organization_id uuid,request_key uuid,status text);`);
 await db.exec(readFileSync('supabase/migrations/0278_meta_campaign_account_queue.sql','utf8'));
},20000);
afterAll(()=>db.close());
beforeEach(()=>db.exec('truncate meta_whatsapp_campaign_recipients,meta_whatsapp_campaigns,meta_whatsapp_messages,meta_whatsapp_connections'));
async function seed(n:number,account='business:1',schedule='-1 minute',org=100){
 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,phone_number_id,name,scheduled_at,queue_account_key) values($1,$2,$3,$4,now()+$5::interval,$6)",[id(n),id(org),`phone-${n}`,`Campaign ${n}`,schedule,account]);
 await db.query('insert into meta_whatsapp_connections values($1,$2)',[id(org),`phone-${n}`]);
 for(let i=1;i<=2;i++)await db.query('insert into meta_whatsapp_campaign_recipients(id,campaign_id,organization_id,request_key) values($1,$2,$3,$1)',[id(n*10+i),id(n),id(org)]);
}
const enter=async(n:number,allow=true,canSend=true,account='business:1',org=100)=>(await db.query<{v:{queued:boolean}}> ('select enqueue_meta_campaign($1,$2,\'draft\',$3,$4,$5) v',[id(org),id(n),account,canSend,allow])).rows[0].v;
const claim=async()=> (await db.query<{campaign_id:string}>('select * from claim_meta_whatsapp_campaign_batch(20)')).rows;
it('atomically rejects another immediate start, but accepts explicit waiting in the same business across numbers',async()=>{
 await seed(1);await seed(2);
 expect((await enter(1,false)).queued).toBe(false);
 await expect(enter(2,false)).rejects.toThrow('QUEUE_REQUIRED');
 expect((await enter(2)).queued).toBe(true);
 const page=(await db.query<{v:{total:number;campaigns:{id:string}[]}}>("select meta_whatsapp_campaign_page($1,'','queued','',1) v",[id(100)])).rows[0].v;expect(page.total).toBe(1);expect(page.campaigns[0].id).toBe(id(2));
 expect(new Set((await claim()).map(r=>r.campaign_id))).toEqual(new Set([id(1)]));
});
it('keeps the first campaign through capacity and manual pauses, then advances only its terminal recipients',async()=>{
 await seed(1);await seed(2);await enter(1);await enter(2);await claim();
 await db.query("update meta_whatsapp_campaign_recipients set status='pending' where campaign_id=$1",[id(1)]);
 await db.query("update meta_whatsapp_campaigns set status='paused',auto_resume=true where id=$1",[id(1)]);
 expect(await claim()).toHaveLength(0);
 await db.query('update meta_whatsapp_campaigns set auto_resume=false where id=$1',[id(1)]);
 expect(await claim()).toHaveLength(0);
 await db.query("update meta_whatsapp_campaigns set status='running' where id=$1",[id(1)]);
 expect((await claim()).every(r=>r.campaign_id===id(1))).toBe(true);
 await db.query("update meta_whatsapp_campaign_recipients set status='sent' where campaign_id=$1",[id(1)]);
 await db.query("update meta_whatsapp_campaigns set status='completed' where id=$1",[id(1)]);
 expect((await claim()).every(r=>r.campaign_id===id(2))).toBe(true);
});
it('does not start a scheduled campaign early or let it overtake a campaign that has started',async()=>{
 await seed(1,'business:1','1 hour');await enter(1);expect(await claim()).toHaveLength(0);
 await seed(2);await enter(2);await claim();
 await db.query("update meta_whatsapp_campaigns set scheduled_at=now()-interval '1 hour' where id=$1",[id(1)]);
 await db.query("update meta_whatsapp_campaign_recipients set status='pending' where campaign_id=$1",[id(2)]);
 expect((await claim()).every(r=>r.campaign_id===id(2))).toBe(true);
});
it('holds a cancelled campaign until in-flight sends finish, while independent accounts can progress',async()=>{
 await seed(1);await seed(2);await seed(3,'business:2');await enter(1);await enter(2);await enter(3,true,true,'business:2');
 expect(new Set((await claim()).map(r=>r.campaign_id))).toEqual(new Set([id(1),id(3)]));
 await db.query("update meta_whatsapp_campaigns set status='cancelled' where id=$1",[id(1)]);
 expect(await claim()).toHaveLength(0);
 await db.query("update meta_whatsapp_campaign_recipients set status='uncertain' where campaign_id=$1",[id(1)]);
 expect((await claim()).map(r=>r.campaign_id)).toEqual([id(2),id(2)]);
});
it('blocks an immediate start without capacity and preserves drafts and unknown identities',async()=>{
 await seed(1);await expect(enter(1,false,false)).rejects.toThrow('QUEUE_REQUIRED');expect(await claim()).toHaveLength(0);
 expect((await enter(1,true,false)).queued).toBe(true);
 await seed(2);await db.query("update meta_whatsapp_campaigns set status='running',queue_entered_at=now(),queue_account_key=null where id=$1",[id(2)]);
 expect((await claim()).every(r=>r.campaign_id!==id(2))).toBe(true);
});
it('enforces tenant ownership and hides campaign details of another tenant sharing the account',async()=>{
 await seed(1);await enter(1);await seed(2,'business:1','-1 minute',101);
 const result=(await db.query<{v:{busy:boolean;name:string;campaignId:null}}>('select meta_campaign_queue_preview($1,$2) v',[id(101),'business:1'])).rows[0].v;
 expect(result).toMatchObject({busy:true,name:'Outra campanha desta conta',campaignId:null});
 await expect(enter(1,true,true,'business:1',101)).rejects.toThrow('CAMPAIGN_CHANGED');
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);await expect(db.query("select meta_campaign_queue_head('business:1')")).rejects.toThrow(/permission denied/);await db.exec('reset role');}
});
