import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,afterAll,it,expect} from 'vitest';
const db=new PGlite(),org='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',id='00000000-0000-4000-8000-000000000003',key='00000000-0000-4000-8000-000000000004';
const original=[{phone:'5511999990001',name:'Maria'}],newAudience=[{phone:'5521999990002',name:'João'}];
beforeAll(async()=>{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);insert into organizations values('${org}'),('${other}');
 create table meta_whatsapp_connections(organization_id uuid,phone_number_id text,status text,webhook_subscribed boolean);insert into meta_whatsapp_connections values('${org}','12345','connected',true);
 create table meta_whatsapp_recipient_aliases(organization_id uuid,phone_number_id text,wa_id text,input_phone text,confirmed_at timestamptz);
 create table meta_whatsapp_campaigns(id uuid primary key default gen_random_uuid(),organization_id uuid,phone_number_id text,name text,template_name text,language text,template_snapshot jsonb,parameters jsonb,consent_note text,scheduled_at timestamptz,created_by uuid,created_at timestamptz default now(),request_key uuid,request_fingerprint text,unique(organization_id,request_key));
 create table meta_whatsapp_campaign_recipients(campaign_id uuid,organization_id uuid,phone text,unique(campaign_id,phone));`);
 await db.exec(readFileSync('supabase/migrations/0255_meta_campaign_contact_names.sql','utf8'));await db.exec(readFileSync('supabase/migrations/0268_meta_contact_lists.sql','utf8'));
},30000);
afterAll(()=>db.close());
const save=(revision=0,contacts=original,tenant=org)=>db.query('select save_meta_contact_list($1,null,$2,$3,$4,$5,$6)',[tenant,id,revision,'Clientes',JSON.stringify(contacts),'[]']);
const prepare=(tenant=org,revision=1,campaignKey=key)=>db.query<{id:string}>('select create_meta_campaign_from_list($1,null,$2,$3,$4,$5,$6,$7,null,$8,$9) id',[tenant,campaignKey,'12345','Teste',JSON.stringify({name:'contato',language:'pt_BR'}),'[{"source":"recipient_name","fallback":""}]','Formulário de inscrição',id,revision]);
it('saves idempotently, isolates tenants and denies direct browser access',async()=>{
 await save();await save();await expect(save(1,original,other)).rejects.toThrow('LIST_NOT_FOUND');await expect(prepare(other)).rejects.toThrow('LIST_NOT_FOUND');
 const access=await db.query<{anon:boolean;browser:boolean;rls:boolean}>("select has_table_privilege('anon','meta_whatsapp_contact_lists','select') anon,has_table_privilege('authenticated','meta_whatsapp_contact_lists','insert') browser,relrowsecurity rls from pg_class where oid='meta_whatsapp_contact_lists'::regclass");expect(access.rows[0]).toEqual({anon:false,browser:false,rls:true});
});
it('snapshots names/phones and source revision atomically, preserving prepared campaigns after list edits',async()=>{
 const first=await prepare();expect((await prepare()).rows[0].id).toBe(first.rows[0].id);
 await save(1,newAudience);await expect(save(1,original)).rejects.toThrow('LIST_CHANGED');await expect(prepare()).rejects.toThrow('LIST_CHANGED');
 expect((await db.query('select phone,recipient_name from meta_whatsapp_campaign_recipients')).rows).toEqual([{phone:'5511999990001',recipient_name:'Maria'}]);
 expect((await db.query('select contact_list_id,contact_list_revision,contact_list_name,parameters from meta_whatsapp_campaigns')).rows[0]).toMatchObject({contact_list_id:id,contact_list_revision:1,contact_list_name:'Clientes',parameters:[{source:'recipient_name',fallback:''}]});
 const next='00000000-0000-4000-8000-000000000005';await prepare(org,2,next);expect((await db.query('select count(*)::int n from meta_whatsapp_campaigns')).rows[0]).toEqual({n:2});
});
it('rejects invalid or duplicate contacts even through the service RPC',async()=>{
 await expect(save(2,[{name:'A',phone:'bad'}])).rejects.toThrow('INVALID_CONTACT');await expect(save(2,[...original,...original])).rejects.toThrow('DUPLICATE_CONTACT');
});
it('archiving blocks new use while keeping previous campaign recipients intact',async()=>{
 await db.query('update meta_whatsapp_contact_lists set archived_at=now() where id=$1',[id]);await expect(prepare(org,2)).rejects.toThrow('LIST_NOT_FOUND');expect((await db.query('select count(*)::int n from meta_whatsapp_campaign_recipients')).rows[0]).toEqual({n:2});
});
