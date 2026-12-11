import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {campaignCountdown} from '../src/lib/meta/campaign-countdown';
let db:PGlite;
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const org=id(100),template={id:'model',name:'offer',language:'pt_BR',status:'APPROVED',components:[]};
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_campaigns(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number_id text,name text,template_name text,language text,template_snapshot jsonb,parameters jsonb,consent_note text,created_by uuid,request_key uuid,request_fingerprint text,status text default 'draft',scheduled_at timestamptz default now(),updated_at timestamptz default now(),auto_resume boolean default false,queue_account_key text,queue_entered_at timestamptz,queue_started_at timestamptz,recovery_parent_id uuid,contact_list_id uuid,contact_list_revision integer,contact_list_name text,auto_retry_attempts integer default 0,pause_code text,pause_reason text,pause_details jsonb,paused_at timestamptz,retry_after timestamptz,unique(organization_id,request_key));
 create table meta_whatsapp_campaign_recipients(id uuid primary key default gen_random_uuid(),organization_id uuid,campaign_id uuid,phone text,recipient_name text,message_id uuid,status text default 'pending',request_key uuid default gen_random_uuid(),unique(campaign_id,phone));
 create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,request_key uuid);
 create table meta_whatsapp_connections(organization_id uuid,phone_number_id text,status text,webhook_subscribed boolean);
 create table meta_whatsapp_recipient_aliases(organization_id uuid,phone_number_id text,wa_id text,input_phone text,confirmed_at timestamptz);
 create table meta_whatsapp_contact_lists(id uuid,organization_id uuid,name text,revision integer,contacts jsonb,archived_at timestamptz);
 create function meta_campaign_queue_head(text) returns uuid language sql as 'select null::uuid';`);
 const queue=readFileSync('supabase/migrations/0278_meta_campaign_account_queue.sql','utf8');
 await db.exec(queue.slice(queue.indexOf('create function enqueue_meta_campaign('),queue.indexOf('create or replace function claim_meta_whatsapp_campaign_batch')));
 await db.exec(readFileSync('supabase/migrations/0283_meta_campaign_draft_edit.sql','utf8'));
 await db.query("insert into meta_whatsapp_connections values($1,'sender','connected',true)",[org]);
},20000);
afterAll(()=>db.close());
async function seed(n:number){
 await db.query("insert into meta_whatsapp_campaigns(id,organization_id,name,phone_number_id,template_snapshot,parameters,consent_note,queue_account_key) values($1,$2,'Original','sender',$3,'[]','Autorizados','business:123')",[id(n),org,template]);
 await db.query("insert into meta_whatsapp_campaign_recipients(organization_id,campaign_id,phone,recipient_name) values($1,$2,'5511999990001','Maria')",[org,id(n)]);
 return snapshot(n);
}
async function snapshot(n:number,tenant=org){return(await db.query<{v:{updatedAt:string;contacts:{phone:string;name:string}[];name:string;status:string}}> ('select meta_campaign_edit_snapshot($1,$2) v',[tenant,id(n)])).rows[0].v;}
async function save(n:number,version:string,over:Record<string,unknown>={}){
 const args={org,id:id(n),expected:version,key:id(n+1000),sender:'sender',name:'Editada',template,parameters:[],consent:'Autorizados',contacts:null,keep:true,list:null,revision:null,scheduled:null,...over};
 return db.query('select update_meta_campaign_draft('+Object.keys(args).map((_,i)=>'$'+(i+1)).join(',')+') v',Object.values(args));
}
it('edits the same draft, preserving audience keys/names; duplicate save is idempotent',async()=>{
 const c=await seed(1);const before=await db.query('select * from meta_whatsapp_campaign_recipients where campaign_id=$1',[id(1)]);
 await save(1,c.updatedAt);const saved=await snapshot(1);expect(saved.name).toBe('Editada');expect(saved.status).toBe('draft');expect(saved.updatedAt).not.toBe(c.updatedAt);
 await save(1,c.updatedAt);expect(await snapshot(1)).toEqual(saved);
 expect((await db.query('select * from meta_whatsapp_campaign_recipients where campaign_id=$1',[id(1)])).rows).toEqual(before.rows);
 await expect(save(1,c.updatedAt,{name:'Outdated'})).rejects.toThrow('CAMPAIGN_CHANGED');
 expect((await db.query('select count(*) n from meta_whatsapp_campaigns where id=$1',[id(1)])).rows[0]).toEqual({n:1});
});
it('keeps the frozen audience after its saved list changes and checks replacements atomically',async()=>{
 const c=await seed(2);const contacts=[{name:'João',phone:'5521999990002'}];
 await db.query("insert into meta_whatsapp_contact_lists values($1,$2,'Lista',2,$3,null)",[id(800),org,JSON.stringify(contacts)]);
 await db.query("update meta_whatsapp_campaigns set contact_list_id=$1,contact_list_revision=1,contact_list_name='Lista original' where id=$2",[id(800),id(2)]);
 await save(2,c.updatedAt);expect((await snapshot(2)).contacts).toEqual([{name:'Maria',phone:'5511999990001'}]);
 const version=(await snapshot(2)).updatedAt;
 await expect(save(2,version,{keep:false,list:id(800),revision:1,contacts:JSON.stringify(contacts)})).rejects.toThrow('LIST_CHANGED');
 await save(2,version,{keep:false,list:id(800),revision:2,contacts:JSON.stringify(contacts)});
 expect((await snapshot(2)).contacts).toEqual(contacts);
});
it('disarms a future scheduled campaign on save, requiring a new confirmation',async()=>{
 const c=await seed(3);await db.query("update meta_whatsapp_campaigns set status='running',scheduled_at=now()+interval '1 hour',queue_entered_at=now() where id=$1",[id(3)]);
 await save(3,c.updatedAt,{scheduled:new Date(Date.now()+7200000).toISOString()});
 expect((await db.query('select status,queue_entered_at,queue_started_at from meta_whatsapp_campaigns where id=$1',[id(3)])).rows[0]).toEqual({status:'draft',queue_entered_at:null,queue_started_at:null});
});
it('rejects processing, dispatched, uncertain, recovery, other-tenant and elapsed schedules',async()=>{
 for(const [n,sql] of [[4,"update meta_whatsapp_campaign_recipients set status='processing' where campaign_id=$1"],[5,"update meta_whatsapp_campaigns set status='running',queue_started_at=now() where id=$1"],[6,"update meta_whatsapp_campaign_recipients set status='uncertain' where campaign_id=$1"],[7,"update meta_whatsapp_campaigns set recovery_parent_id=id where id=$1"],[8,"update meta_whatsapp_campaigns set status='running',scheduled_at=now()-interval '1 second' where id=$1"]] as const){
  const c=await seed(n);await db.query(sql,[id(n)]);await expect(save(n,c.updatedAt)).rejects.toThrow('NOT_EDITABLE');
 }
 const c=await seed(9);await expect(snapshot(9,id(999))).rejects.toThrow('NOT_EDITABLE');await expect(save(9,c.updatedAt,{org:id(999)})).rejects.toThrow('NOT_EDITABLE');
 await db.query('insert into meta_whatsapp_messages select gen_random_uuid(),organization_id,request_key from meta_whatsapp_campaign_recipients where campaign_id=$1',[id(9)]);
 await expect(save(9,c.updatedAt)).rejects.toThrow('NOT_EDITABLE');
});
it('rejects stale confirmation after editing and edits after confirmation/processing',async()=>{
 const c=await seed(10);await save(10,c.updatedAt);const current=await snapshot(10);
 const enqueue=(version:string)=>db.query("select enqueue_meta_campaign_reviewed($1,$2,'draft',$3,'business:123',true,true)",[org,id(10),version]);
 await expect(enqueue(c.updatedAt)).rejects.toThrow('CAMPAIGN_CHANGED');
 await enqueue(current.updatedAt);await expect(save(10,current.updatedAt)).rejects.toThrow('NOT_EDITABLE');
});
it('loads more than the REST page limit and denies direct browser RPC calls',async()=>{
 await seed(11);await db.query("insert into meta_whatsapp_campaign_recipients(organization_id,campaign_id,phone,recipient_name) select $1,$2,'55118888'||lpad(n::text,4,'0'),'Nome '||n from generate_series(1,1200) n",[org,id(11)]);
 expect((await snapshot(11)).contacts).toHaveLength(1201);
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);await expect(snapshot(11)).rejects.toThrow('permission denied');await db.exec('reset role');}
});
it('shows scheduled and retry countdowns without implying a full capacity reset',()=>{
 const now=Date.parse('2026-12-11T13:00:00Z'),c={status:'running',scheduled_at:'2026-12-11T14:00:00Z',queue_entered_at:'yes',queue_started_at:null};
 expect(campaignCountdown(c,now)).toMatchObject({time:'01:00:00',label:'Horário programado em'});
 expect(campaignCountdown(c,now+3600000)).toMatchObject({time:null,label:'Horário atingido · aguardando fila e capacidade'});
 expect(campaignCountdown({...c,status:'paused',auto_resume:true,retry_after:'2026-12-11T14:12:00Z'},now)).toMatchObject({time:'01:12:00',retry:true});
 expect(campaignCountdown({...c,status:'draft'},now)).toBeNull();expect(campaignCountdown({...c,status:'completed'},now)).toBeNull();expect(campaignCountdown(c,0)).toBeNull();
});
