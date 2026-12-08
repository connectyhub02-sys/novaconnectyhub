import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {it,expect} from "vitest";
it("atomically queues one notice, rejects invalid data and denies browser roles",async()=>{
 const db=new PGlite();try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);create table billing_notification_events(id uuid default gen_random_uuid(),organization_id uuid,event_type text,dedupe_key text,channel text,status text,recipient_phone text,message_preview text,next_attempt_at timestamptz,metadata jsonb);create unique index notice_dedupe on billing_notification_events(dedupe_key) where dedupe_key is not null;insert into organizations values('00000000-0000-4000-8000-000000000001');`);
 await db.exec(readFileSync('supabase/migrations/0256_meta_template_reviews.sql','utf8'));
 const row=(await db.query<{id:string}>(`insert into meta_whatsapp_template_reviews(organization_id,waba_id,phone_number_id,template_id,name,language,status) values('00000000-0000-4000-8000-000000000001','99999','88888','12345','modelo','pt_BR','PENDING') returning id`)).rows[0];
 const queue=(phone:string,message:string|null)=>db.query<{queued:boolean}>(`select queue_meta_template_review_notice($1,$2,$3) as queued`,[row.id,phone,message]);
 expect((await queue('5511999999999','Aprovado')).rows[0].queued).toBe(false);
 await db.exec(`update meta_whatsapp_template_reviews set status='APPROVED'`);
 await expect(queue('invalid','Aprovado')).rejects.toThrow('INVALID_NOTICE');await expect(queue('5511999999999',null)).rejects.toThrow('INVALID_NOTICE');
 expect((await queue('5511999999999','A Meta aprovou')).rows[0].queued).toBe(true);expect((await queue('5511999999999','A Meta aprovou')).rows[0].queued).toBe(false);
 const notices=(await db.query<{event_type:string;metadata:object}>(`select event_type,metadata from billing_notification_events`)).rows;expect(notices).toHaveLength(1);expect(notices[0]).toMatchObject({event_type:'meta_template_approved',metadata:{message_body:'A Meta aprovou'}});
 expect((await db.query(`select notice_state,next_check_at from meta_whatsapp_template_reviews`)).rows[0]).toEqual({notice_state:'queued',next_check_at:null});
 await db.exec('set role authenticated');await expect(db.query('select * from meta_whatsapp_template_reviews')).rejects.toThrow('permission denied');await expect(queue('5511999999999','x')).rejects.toThrow('permission denied');
 }finally{await db.close();}
},20000);
