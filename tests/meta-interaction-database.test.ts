import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {afterAll,beforeAll,expect,it} from "vitest";
const db=new PGlite(),org="00000000-0000-4000-8000-000000000001",msg="00000000-0000-4000-8000-000000000002",lead="00000000-0000-4000-8000-000000000003";
beforeAll(async()=>{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table organizations(id uuid primary key);insert into organizations values('${org}');
 create table meta_whatsapp_messages(id uuid primary key,organization_id uuid,phone text);insert into meta_whatsapp_messages values('${msg}','${org}','5547999991111');
 create table meta_whatsapp_contacts(organization_id uuid,phone text,lead_id uuid);insert into meta_whatsapp_contacts values('${org}','5547999991111','${lead}');
 create table meta_whatsapp_campaigns(id uuid primary key);
 create table whatsapp_outbound_links(id uuid primary key default gen_random_uuid(),delivery_id uuid not null,organization_id uuid,lead_id uuid,target_url text,label text,click_count integer default 0,last_clicked_at timestamptz);
 create table intelligence_events(scope text,organization_id uuid,source_type text,source_id uuid,event_type text,title text,summary text,visibility text,tags text[],payload jsonb);
 `);
 await db.exec(readFileSync('supabase/migrations/0253_meta_interactive_messages.sql','utf8'));
},30000);
afterAll(()=>db.close());
it("requires exactly one link owner and resolves official clicks into the same lead archive",async()=>{
 await expect(db.query("insert into whatsapp_outbound_links(organization_id,target_url,label) values($1,'https://example.com','Teste')",[org])).rejects.toThrow();
 await expect(db.query("insert into whatsapp_outbound_links(organization_id,official_message_id,delivery_id,target_url,label) values($1,$2,$2,'https://example.com','Teste')",[org,msg])).rejects.toThrow();
 const r=await db.query<{id:string}>("insert into whatsapp_outbound_links(organization_id,official_message_id,target_url,label) values($1,$2,'https://example.com','Teste') returning id",[org,msg]);
 expect((await db.query<{url:string}>("select record_whatsapp_outbound_click($1) url",[r.rows[0].id])).rows[0].url).toBe('https://example.com');
 const event=await db.query<{organization_id:string;payload:{lead_id:string;official_message_id:string}}>("select * from intelligence_events");expect(event.rows[0]).toMatchObject({organization_id:org,payload:{lead_id:lead,official_message_id:msg}});
});
it("keeps response data and click mutation inaccessible to browser roles",async()=>{
 const privileges=await db.query<{read:boolean;service:boolean;click:boolean}>("select has_table_privilege('authenticated','meta_whatsapp_interaction_responses','select') read,has_table_privilege('service_role','meta_whatsapp_interaction_responses','select') service,has_function_privilege('anon','record_whatsapp_outbound_click(uuid)','execute') click");expect(privileges.rows[0]).toEqual({read:false,service:true,click:false});
 const rls=await db.query<{relrowsecurity:boolean}>("select relrowsecurity from pg_class where relname in ('meta_whatsapp_template_extras','meta_whatsapp_interaction_responses')");expect(rls.rows.every(r=>r.relrowsecurity)).toBe(true);
});
