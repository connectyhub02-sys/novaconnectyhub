import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
let db: PGlite;
const org = '11111111-1111-4111-8111-111111111111', user = '22222222-2222-4222-8222-222222222222', media = '44444444-4444-4444-8444-000000000001', post = '44444444-4444-4444-8444-000000000002';
const hex = (c: string) => c.repeat(64);
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);
   insert into organizations values('${org}');insert into auth.users values('${user}');
   create type content_pipeline_status as enum ('idea','researching','draft','review','approved','scheduled','published','archived');
   create table content_pipeline_items(id uuid primary key,organization_id uuid,content_type text,status content_pipeline_status,published_at timestamptz,body text,metadata jsonb not null default '{}');
   create table social_uploads(id uuid primary key,organization_id uuid,created_at timestamptz not null default now(),retention_choice text);
   create table meta_creative_jobs(id uuid,organization_id uuid,brief jsonb,mode text,status text);
   create table whatsapp_traffic_campaigns(id uuid,organization_id uuid,settings jsonb);create table meta_campaign_templates(id uuid,organization_id uuid,config jsonb);`);
  await db.exec(readFileSync('supabase/migrations/0221_social_publishing.sql', 'utf8'));
  await db.exec(readFileSync('supabase/migrations/0236_social_media_retention.sql', 'utf8').replace('alter table public.social_uploads add column retention_choice text check(retention_choice in (\'keep\',\'delete_after_publish\'));', ''));
  for (const f of ['0242_social_adapted_media_retention', '0363_social_phone_upload', '0373_social_files_leave']) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'));
}, 60000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec('delete from social_deliveries;delete from social_posts;delete from social_phone_uploads;delete from social_media_retention;delete from content_pipeline_items;delete from social_uploads');
  await db.query("insert into social_uploads(id,organization_id) values($1,$2)", [media, org]);
  await db.query("insert into content_pipeline_items(id,organization_id,content_type,status,metadata) values($1,$2,'meta_organic_media','published',$3)", [media, org, { social_retention_choice: 'delete_after_publish', storage_provider: 'cloudflare-r2', storage_key: `meta/organic/${org}/${media}.mp4`, size: 10 }]);
});
const code = (when: string) => db.query("insert into social_phone_uploads(organization_id,created_by,token_hash,origin,upload_id,created_at) values($1,$2,$3,'[]',$4,$5)", [org, user, hex('a'), media, when]);
const due = async () => (await db.query<{ h: number | null }>('select round(extract(epoch from social_media_retention_due($1)-now())/3600)::int h', [media])).rows[0].h;
const ago = '2020-01-01T00:00:00Z', draft = (state: string) => db.query("insert into social_posts(id,organization_id,created_by,draft,state) values($1,$2,$3,$4,$5)", [post, org, user, { mediaId: media, targets: ['youtube'] }, state]);
describe('a video sent by phone does not stay behind', () => {
  it('leaves a day after an abandoned upload', async () => { await code(ago); expect(await due()).toBe(24); });
  it('stays while a draft or an unfinished delivery needs it', async () => {
    await code(ago); await draft('draft'); expect(await due()).toBeNull();
    await db.exec("update social_posts set state='approved'"); expect(await due()).toBeNull();
    await db.query("insert into social_deliveries(organization_id,post_id,target,status,account_id) values($1,$2,'youtube','failed','c')", [org, post]); expect(await due()).toBeNull();
    await db.exec("update social_deliveries set status='published',provider_id='1'"); expect(await due()).toBe(24);
  });
  it('never touches what is kept for ads and routines, and lets go of what nothing uses', async () => {
    expect(await due()).toBe(24);
    await db.query('insert into whatsapp_traffic_campaigns values(null,$1,$2)', [org, { url: `https://r2/meta/organic/${org}/${media}.mp4` }]); expect(await due()).toBeNull();
    await db.exec("delete from whatsapp_traffic_campaigns;update social_media_retention set mode='keep'"); expect(await due()).toBeNull();
  });
  it('the cuts of a video never hold the original, and a cancelled post lets it go', async () => {
    await draft('approved'); await db.query("insert into social_deliveries(organization_id,post_id,target,status,account_id,provider_id) values($1,$2,'youtube','published','c','1')", [org, post]);
    await db.query("insert into content_pipeline_items(id,organization_id,content_type,status,metadata) values(gen_random_uuid(),$1,'meta_organic_media','published',$2)", [org, { social_adapted_from_media_id: media }]);
    expect(await due()).toBe(24); await db.exec("delete from social_deliveries;update social_posts set state='cancelled'"); expect(await due()).toBe(24);
  });
  it('keeps the code out of reach of the browser roles', async () => {
    expect((await db.query<{ p: boolean }>("select has_table_privilege('authenticated','social_phone_uploads','select') or has_table_privilege('anon','social_phone_uploads','select') p")).rows[0].p).toBe(false);
  });
});
