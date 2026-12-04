import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {beforeAll,beforeEach,afterAll,it,expect} from 'vitest';
let db:PGlite;
const org='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',user='33333333-3333-4333-8333-333333333333';
beforeAll(async()=>{
 db=new PGlite();await db.exec(`create role anon;create role authenticated;create role service_role;create table organizations(id uuid primary key);insert into organizations values('${org}'),('${other}');create table social_connections(id uuid primary key default gen_random_uuid(),organization_id uuid,provider text,status text,selected_account_id text,scopes text[],updated_at timestamptz default now());create table organization_integrations(id uuid primary key default gen_random_uuid(),organization_id uuid,provider_id text,status text,metadata jsonb,scopes text[],updated_at timestamptz default now());`);
 await db.exec(readFileSync('supabase/migrations/0234_social_content_groups.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/0235_social_group_scope_order.sql','utf8'));
 await db.exec(readFileSync('supabase/migrations/0249_social_group_edit.sql','utf8'));
},30000);
beforeEach(async()=>{await db.exec('delete from social_content_groups;delete from social_connections;delete from organization_integrations;');});
afterAll(async()=>{await db.close();});
async function members(){
 const y=(await db.query<{id:string;version:string}>(`insert into social_connections(organization_id,provider,status,selected_account_id) values($1,'youtube','connected','channel') returning id,updated_at::text version`,[org])).rows[0];
 const m=(await db.query<{id:string;version:string}>(`insert into organization_integrations(organization_id,provider_id,status,metadata) values($1,'meta-ads','connected','{"instagram_business_id":"own"}') returning id,updated_at::text version`,[org])).rows[0];
 return [{network:'youtube',id:'abcdefghijk',accountId:'channel',connection:y.id,version:y.version},{network:'instagram',id:'123',accountId:'own',integration:m.id,version:m.version}];
}
const save=(m:unknown,tenant=org)=>db.query<{confirm_social_content_group:string}>('select confirm_social_content_group($1,$2,$3)',[tenant,user,JSON.stringify(m)]);
it('commits all members atomically and denies duplicate, foreign and stale bindings',async()=>{
 const m=await members();await save(m);
 await expect(save(m)).rejects.toThrow('already grouped');
 await expect(save(m,other)).rejects.toThrow('authorization changed');
 await expect(save([{...m[0],version:'2020-01-01'},m[1]])).rejects.toThrow('authorization changed');
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(1);
});
it('clears the group after explicit Meta deselection and denies late recreation',async()=>{
 const m=await members();await save(m);
 await db.query(`update organization_integrations set metadata=metadata||'{"selected_instagram_business_id":null}' where id=$1`,[m[1].integration]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
 await expect(save(m)).rejects.toThrow('account changed');
});
it('clears references on disconnect or deleted connection, preserving token refresh',async()=>{
 const m=await members();await save(m);
 await db.query("update social_connections set status='checking' where id=$1",[m[0].connection]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(1);
 await db.query('delete from social_connections where id=$1',[m[0].connection]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
});
it('denies browser roles read and RPC execution',async()=>{
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);try{
 await expect(db.query('select * from social_content_groups')).rejects.toThrow('permission denied');
 await expect(db.query('select confirm_social_content_group(null,null,null)')).rejects.toThrow('permission denied');
 }finally{await db.exec('reset role');}}
});

it.each(['social_connections','organization_integrations'])('preserves %s groups when refresh only reorders the same grant',async(table)=>{
 const m=await members();
 const id=table==='social_connections'?m[0].connection:m[1].integration;
 await db.query(`update ${table} set scopes=ARRAY['read','publish'] where id=$1`,[id]);
 await save(m);
 await db.query(`update ${table} set scopes=ARRAY['publish','read','read'],updated_at=now() where id=$1`,[id]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(1);
 await db.query(`update ${table} set scopes=ARRAY['publish'] where id=$1`,[id]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
});

it('still clears groups when an account is switched or access requires reconnection',async()=>{
 let m=await members();await save(m);
 await db.query("update social_connections set selected_account_id='another-channel' where id=$1",[m[0].connection]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
 m=await members();await save(m);
 await db.query("update social_connections set status='reconnect' where id=$1",[m[0].connection]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
});

const edit=(id:string,expected:unknown,m:unknown,tenant=org)=>db.query('select replace_social_content_group($1,$2,$3,$4,$5)',[tenant,user,id,JSON.stringify(expected),JSON.stringify(m)]);
it('edits in place, rejects stale/conflicting replacements and supports ungroup then regroup',async()=>{
 const m=await members();const id=(await save(m)).rows[0].confirm_social_content_group as string;
 const next=[{...m[0],id:'newvideo1234'},m[1]];
 await edit(id,m,next);
 expect((await db.query<{id:string;members:unknown}>('select id,members from social_content_groups')).rows[0]).toMatchObject({id,members:next});
 await expect(edit(id,m,m)).rejects.toThrow('group changed');
 const conflict=[{...m[0],id:'another1234'},{...m[1],id:'456'}];await save(conflict);
 await expect(edit(id,next,[conflict[0],m[1]])).rejects.toThrow('already grouped');
 await expect(edit(id,next,next,other)).rejects.toThrow();
 expect((await db.query<{members:unknown}>('select members from social_content_groups where id=$1',[id])).rows[0].members).toEqual(next);
 await db.query('delete from social_content_groups where id=$1',[id]);await save(next);
 expect((await db.query('select id from social_content_groups')).rows).toHaveLength(2);
});
it('denies atomic edit to browser roles',async()=>{
 for(const role of ['anon','authenticated']){await db.exec(`set role ${role}`);try{await expect(db.query('select replace_social_content_group(null,null,null,null,null)')).rejects.toThrow('permission denied');}finally{await db.exec('reset role');}}
});
