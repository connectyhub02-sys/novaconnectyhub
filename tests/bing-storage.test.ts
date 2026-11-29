import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll,afterAll,it,expect } from 'vitest';
let db:PGlite;
const org='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',revision='33333333-3333-4333-8333-333333333333',lease='44444444-4444-4444-8444-444444444444';
beforeAll(async()=>{db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);');await db.exec(readFileSync('supabase/migrations/0237_bing_webmaster.sql','utf8'));await db.exec(`insert into organizations values('${org}'),('${other}');insert into bing_connections(organization_id,status,revision) values('${org}','connected','${revision}');`);},30000);
afterAll(async()=>db.close());
it('denies browser roles direct access to grants and attempts',async()=>{for(const table of ['bing_connections','bing_oauth_attempts']){expect((await db.query<{allowed:boolean}>('select has_table_privilege($1,$2,$3) allowed',['authenticated',table,'SELECT'])).rows[0].allowed).toBe(false);}expect((await db.query<{allowed:boolean}>("select has_function_privilege('authenticated','claim_bing_refresh(uuid,uuid,uuid)','EXECUTE') allowed")).rows[0].allowed).toBe(false);});
it('serializes refresh and rejects foreign organization and stale revision',async()=>{
 const claim=async(o:string,r:string)=>(await db.query<{ok:boolean}>('select claim_bing_refresh($1,$2,$3) ok',[o,r,lease])).rows[0].ok;
 expect(await claim(other,revision)).toBe(false);expect(await claim(org,other)).toBe(false);expect(await claim(org,revision)).toBe(true);expect(await claim(org,revision)).toBe(false);
 await db.exec(`update bing_connections set status='disconnected',revision=gen_random_uuid(),refresh_until=null where organization_id='${org}'`);expect(await claim(org,revision)).toBe(false);
});
