import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
const org = '11111111-1111-4111-8111-111111111111', other = '22222222-2222-4222-8222-222222222222';
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create table organizations(id uuid primary key); insert into organizations values('${org}'),('${other}');
  create table organization_integrations(id uuid primary key default gen_random_uuid(), organization_id uuid references organizations(id), provider_id text, status text, metadata jsonb, scopes text[] default '{}', updated_at timestamptz default now());`);
  for (const name of ['0220_social_connections.sql', '0221_social_publishing.sql', '0222_social_api_data_retention.sql', '0232_social_insights.sql','0234_social_content_groups.sql','0239_tiktok_single_account.sql','0241_social_stories_and_whatsapp_targets.sql','0248_social_extended_providers.sql']) await db.exec(readFileSync(`supabase/migrations/${name}`, 'utf8'));
}, 30000);
beforeEach(async () => { await db.exec('delete from social_connections; delete from organization_integrations;'); });
afterAll(async () => { await db.close(); });
async function connection(organization = org) {
  return (await db.query<{ id: string; updated_at: string }>(`insert into social_connections(organization_id,provider,encrypted_tokens,selected_account_id) values($1,'youtube','fixture','own') returning id, updated_at::text`, [organization])).rows[0];
}
async function save(c: { id: string; updated_at: string }, organization = org, account = 'own') {
  return db.query(`select save_social_insight($1,'youtube',$2,'abcdefghijk',$3,null,$4,$5,true)`, [organization, account, c.id, c.updated_at, JSON.stringify({ network: 'youtube', id: 'abcdefghijk', accountId: account, values: { views: 10 } })]);
}
it('writes one hourly observation and refuses foreign organization/account/version', async () => {
  const c = await connection(); await save(c); await save(c);
  expect((await db.query('select * from social_insight_observations')).rows).toHaveLength(1);
  await expect(save(c, other)).rejects.toThrow('authorization changed');
  await expect(save(c, org, 'foreign')).rejects.toThrow('authorization changed');
  await expect(save({ ...c, updated_at: '2020-01-01' })).rejects.toThrow('authorization changed');
});
it('deletes data on account switch and fences a late response, preserving another tenant', async () => {
  const c = await connection(), foreign = await connection(other); await save(c); await save(foreign, other);
  await db.query("update social_connections set selected_account_id='new' where id=$1", [c.id]);
  expect((await db.query('select organization_id from social_insight_cache')).rows).toEqual([{ organization_id: other }]);
  await expect(save(c)).rejects.toThrow('authorization changed');
});
it('cascades disconnect and does not let a late worker recreate deleted history', async () => {
  const c = await connection(); await save(c); await db.query('delete from social_connections where id=$1', [c.id]);
  expect((await db.query('select * from social_insight_observations')).rows).toEqual([]);
  await expect(save(c)).rejects.toThrow('authorization changed');
});
it('honors explicit null Meta selection and erases data after permission changes', async () => {
  const m = (await db.query<{ id: string; updated_at: string }>(`insert into organization_integrations(organization_id,provider_id,status,metadata) values($1,'meta-ads','connected','{"facebook_page_id":"1"}') returning id,updated_at::text`, [org])).rows[0];
  const query = () => db.query(`select save_social_insight($1,'facebook','1','1_2',null,$2,$3,'{"network":"facebook","id":"1_2","accountId":"1","values":{"views":0}}',true)`, [org, m.id, m.updated_at]);
  await query();
  await db.query("update organization_integrations set metadata=metadata||'{\"selected_facebook_page_id\":null}' where id=$1", [m.id]);
  expect((await db.query('select * from social_insight_cache')).rows).toHaveLength(0);
  await expect(query()).rejects.toThrow('Meta account changed');
  await db.query("update organization_integrations set metadata='{}' where id=$1", [m.id]);
});
it('denies metric reads and writes to browser roles', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    try {
      await expect(db.query('select * from social_insight_cache')).rejects.toThrow(/permission denied/);
      await expect(db.query('select save_social_insight(null,null,null,null,null,null,null,null,false)')).rejects.toThrow(/permission denied/);
    } finally { await db.exec('reset role'); }
  }
});

it('supports new networks while preserving account isolation and disconnect erasure', async () => {
  for(const provider of ['threads','x','linkedin']) {
    const c=(await db.query<{id:string;updated_at:string}>(`insert into social_connections(organization_id,provider,encrypted_tokens,accounts,selected_account_id) values($1,$2,'fixture','[{"id":"own","name":"Own"}]','own') returning id,updated_at::text`,[org,provider])).rows[0];
    const args=[org,provider,'own','123',c.id,null,c.updated_at,JSON.stringify({network:provider,id:'123',accountId:'own',values:{views:10}}),true];
    await db.query('select save_social_insight($1,$2,$3,$4,$5,$6,$7,$8,$9)',args);
    await expect(db.query('select save_social_insight($1,$2,$3,$4,$5,$6,$7,$8,$9)',[other,...args.slice(1)])).rejects.toThrow('authorization changed');
    await db.query('delete from social_connections where id=$1',[c.id]);
    expect((await db.query('select * from social_insight_cache where network=$1',[provider])).rows).toHaveLength(0);
  }
});

it('groups five authorized networks and erases the group when any grant is removed',async()=>{
 await db.query('insert into auth.users(id) values($1) on conflict do nothing',[org]);
 const members=[];
 for(const provider of ['youtube','tiktok','threads','x','linkedin']){
  const c=(await db.query<{id:string;updated_at:string}>(`insert into social_connections(organization_id,provider,encrypted_tokens,accounts,selected_account_id) values($1,$2,'fixture','[{"id":"own","name":"Own"}]','own') returning id,updated_at::text`,[org,provider])).rows[0];
  members.push({network:provider,id:'post',accountId:'own',connection:c.id,version:c.updated_at});
 }
 await db.query('select confirm_social_content_group($1,$1,$2)',[org,JSON.stringify(members)]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(1);
 await db.query('delete from social_connections where id=$1',[members[2].connection]);
 expect((await db.query('select * from social_content_groups')).rows).toHaveLength(0);
});
