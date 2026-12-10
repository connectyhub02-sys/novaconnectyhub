import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('retains webhook diagnostics before acknowledgment, isolates senders and never downgrades delivered messages',async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create table meta_whatsapp_campaigns(id text);
 create table meta_whatsapp_messages(id text primary key,phone_number_id text,provider_message_id text,direction text,status text,error_code text,updated_at timestamptz);
 create table meta_whatsapp_receipts(phone_number_id text,provider_message_id text,status text,error_code text,primary key(phone_number_id,provider_message_id,status));`);
 await db.exec(readFileSync('supabase/migrations/0272_meta_error_diagnostics.sql','utf8'));
 await db.exec(`insert into meta_whatsapp_receipts values('sender','wamid','failed','131048','[{"code":"131048","error_data":{"details":"Limit"}}]');
 select reconcile_meta_whatsapp_receipt('sender','wamid');
 insert into meta_whatsapp_messages(id,phone_number_id,provider_message_id,direction,status) values('one','sender','wamid','outbound','accepted'),('other','other-sender','wamid','outbound','accepted');
 select reconcile_meta_whatsapp_receipt('sender','wamid');`);
 let rows=(await db.query<{id:string;status:string;error_details:unknown}>('select id,status,error_details from meta_whatsapp_messages order by id')).rows;
 expect(rows[0]).toMatchObject({id:'one',status:'failed',error_details:[{code:'131048',error_data:{details:'Limit'}}]});
 expect(rows[1]).toMatchObject({id:'other',status:'accepted',error_details:null});
 await db.exec(`insert into meta_whatsapp_receipts(phone_number_id,provider_message_id,status) values('sender','wamid','delivered'); select reconcile_meta_whatsapp_receipt('sender','wamid'); select reconcile_meta_whatsapp_receipt('sender','wamid');`);
 rows=(await db.query<{id:string;status:string;error_details:unknown}>('select id,status,error_details from meta_whatsapp_messages order by id')).rows;
 expect(rows[0]).toMatchObject({status:'delivered',error_details:[{code:'131048'}]});
 for(const role of ['anon','authenticated']) {
  const rights=await db.query<{ok:boolean}>(`select has_function_privilege('${role}','reconcile_meta_whatsapp_receipt(text,text)','EXECUTE') as ok`);
  expect(rights.rows[0].ok).toBe(false);
 }
 } finally {await db.close();}
},30000);
