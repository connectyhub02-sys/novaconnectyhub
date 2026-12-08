import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {beforeAll,afterAll,it,expect} from "vitest";
const db=new PGlite();const org="00000000-0000-4000-8000-000000000001",other="00000000-0000-4000-8000-000000000002",key="00000000-0000-4000-8000-000000000003";
beforeAll(async()=>{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table meta_whatsapp_connections(organization_id uuid,phone_number_id text,status text,webhook_subscribed boolean);
 insert into meta_whatsapp_connections values('${org}','12345','connected',true);
 create table meta_whatsapp_recipient_aliases(organization_id uuid,phone_number_id text,wa_id text,input_phone text,confirmed_at timestamptz);
 create table meta_whatsapp_campaigns(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number_id text,name text,template_name text,language text,template_snapshot jsonb,parameters jsonb,consent_note text,scheduled_at timestamptz,created_by uuid,request_key uuid,request_fingerprint text,unique(organization_id,request_key));
 create table meta_whatsapp_campaign_recipients(campaign_id uuid,organization_id uuid,phone text,unique(campaign_id,phone));`);
 await db.exec(readFileSync('supabase/migrations/0255_meta_campaign_contact_names.sql','utf8'));
},30000);
afterAll(()=>db.close());
const create=(names=[{phone:'5511999990001',name:'Maria'}],organization=org)=>db.query<{id:string}>("select create_meta_whatsapp_campaign_with_contacts($1,null,$2,'12345','Teste',$3,'[]','Formulário de inscrição',$4,null) id",[organization,key,JSON.stringify({name:'modelo',language:'pt_BR'}),JSON.stringify(names)]);
it("atomically persists names, retries without duplicates and rejects changes under the same key",async()=>{
 const first=await create();expect((await create()).rows[0].id).toBe(first.rows[0].id);
 expect((await db.query("select recipient_name,phone from meta_whatsapp_campaign_recipients")).rows).toEqual([{recipient_name:'Maria',phone:'5511999990001'}]);
 await expect(create([{phone:'5511999990001',name:'Outro'}])).rejects.toThrow('CAMPAIGN_KEY_CONFLICT');
 expect((await db.query<{n:number}>('select count(*)::int n from meta_whatsapp_campaigns')).rows[0].n).toBe(1);
});
it("rejects foreign senders and invalid input and only grants service role execution",async()=>{
 await expect(create(undefined,other)).rejects.toThrow('INVALID_SENDER');
 await expect(create([{phone:'not-a-phone',name:'A'}])).rejects.toThrow('INVALID_CONTACT');
 const privileges=await db.query<{anon:boolean;service:boolean}>("select has_function_privilege('anon','create_meta_whatsapp_campaign_with_contacts(uuid,uuid,uuid,text,text,jsonb,jsonb,text,jsonb,timestamptz)','execute') anon,has_function_privilege('service_role','create_meta_whatsapp_campaign_with_contacts(uuid,uuid,uuid,text,text,jsonb,jsonb,text,jsonb,timestamptz)','execute') service");expect(privileges.rows[0]).toEqual({anon:false,service:true});
});
