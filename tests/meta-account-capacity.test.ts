import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {capacityLimit,remainingCapacity} from '../src/lib/meta/account-capacity-policy';
import {numberInsightProjection} from '../src/lib/meta/number-insights-policy';
it('keeps portfolio identity and distinguishes blocked, unlimited and unknown capacity',()=>{
 expect(capacityLimit('TIER_250')).toBe(250);expect(capacityLimit('TIER_2K')).toBe(2000);
 expect(remainingCapacity(250,10,0,false)).toBe(240);
 expect(remainingCapacity(250,10,3,false)).toBe(237);
 expect(remainingCapacity(250,10,0,true)).toBe(0);
 expect(remainingCapacity(null,10,0,false)).toBeNull();expect(remainingCapacity(250,null,null,false)).toBeNull();
 expect(remainingCapacity(250,260,2,false)).toBe(0);
 expect(numberInsightProjection('overview',{health:{health_status:{entities:[{entity_type:'BUSINESS',id:'12345',can_send_message:'BLOCKED'}]}}})).toMatchObject({business:{id:'12345',can_send_message:'BLOCKED'}});
});
it('counts unique recipients across owned phones with a rolling window, confirmed receipts and no cross-tenant leakage',async()=>{
 const db=new PGlite(),org='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_connections(organization_id uuid,phone_number_id text);
 create table meta_whatsapp_messages(organization_id uuid,phone_number_id text,phone text,provider_message_id text,direction text,message_type text,status text,occurred_at timestamptz);
 create table meta_whatsapp_receipts(phone_number_id text,provider_message_id text,status text,occurred_at timestamptz,pricing jsonb);`);
 await db.exec(readFileSync('supabase/migrations/0276_meta_account_capacity.sql','utf8'));
 await db.query('insert into meta_whatsapp_connections values($1,\'a\'),($1,\'b\'),($2,\'foreign\')',[org,other]);
 let id=0;
 const message=async(phone:string,sender='a',status='delivered',hours=1,tenant=org)=>{
  const key=String(++id);
  await db.query("insert into meta_whatsapp_messages values($1,$2,$3,$4,'outbound','template',$5,now()-make_interval(hours=>$6))",[tenant,sender,phone,key,status,hours]);
  if(['delivered','read'].includes(status))await db.query("insert into meta_whatsapp_receipts values($1,$2,'delivered',now()-make_interval(hours=>$3),null)",[sender,key,hours]);
  return key;
 };
 for(let i=0;i<10;i++)await message(String(i));
 await message('0','b'); // same recipient, shared account
 await message('pending','a','accepted');await message('pending','b','uncertain');
 await message('1','b','sent'); // already occupied
 await message('failed','a','failed');await message('expired','a','delivered',25);
 const old=await message('old-read','a','read',48);
 await db.query("insert into meta_whatsapp_receipts values('a',$1,'read',now(),null)",[old]);
 await message('service-window');
 await db.query("insert into meta_whatsapp_messages values($1,'a','service-window','incoming','inbound','text','received',now()-interval '2 hours')",[org]);
 const free=await message('free-entry');await db.query("update meta_whatsapp_receipts set pricing='{\"type\":\"free_entry_point\"}' where provider_message_id=$1",[free]);
 await message('foreign','foreign','delivered',1,other);
 const r=await db.query<{r:{observedRecipients:number;pendingRecipients:number}}>("select meta_account_capacity_usage($1,array['a','b','foreign']) r",[org]);
 expect(r.rows[0].r).toMatchObject({observedRecipients:10,pendingRecipients:1});
 expect(remainingCapacity(250,r.rows[0].r.observedRecipients,r.rows[0].r.pendingRecipients,false)).toBe(239);
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);await expect(db.query("select meta_account_capacity_usage($1,array['a'])",[org])).rejects.toThrow(/permission denied/);await db.exec('reset role');}
 }finally{await db.close();}
},20000);
