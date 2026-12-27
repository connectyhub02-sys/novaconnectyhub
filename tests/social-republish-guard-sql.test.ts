import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
let db: PGlite;
const org = '11111111-1111-4111-8111-111111111111', other = '33333333-3333-4333-8333-333333333333', user = '22222222-2222-4222-8222-222222222222';
const uuid = (n: number) => `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`;
const ig = { network: 'instagram', accountId: 'a', id: '1' }, tt = { network: 'tiktok', accountId: 't', id: '2' };
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table organizations(id uuid primary key);
   insert into organizations values('${org}'),('${other}');insert into auth.users values('${user}');
   create type content_pipeline_status as enum ('idea','researching','draft','review','approved','scheduled','published','archived');
   create table content_pipeline_items(id uuid primary key,organization_id uuid,content_type text,status content_pipeline_status,metadata jsonb not null default '{}');
   create table whatsapp_traffic_campaigns(id uuid,organization_id uuid,post_status boolean not null default false,target_ids uuid[] not null default '{}',product_mode text,catalog_item_ids uuid[],idea text,manual_text text,post_format text,intensity text,start_hour int,schedule_mode text,starts_at timestamptz,status_audience text,status_style text,status_color int,carousel_size int,include_audio boolean,daily_times text[],planned_until timestamptz,last_run_at timestamptz,last_error text,check(post_status or cardinality(target_ids)>0));
   alter table content_pipeline_items add tags text[],add updated_at timestamptz;
   create table social_content_groups(id uuid primary key default gen_random_uuid(),organization_id uuid,members jsonb);`);
  for (const file of ['0221_social_publishing', '0361_social_draft_removal', '0362_social_republish_guard', '0367_social_whatsapp_channel', '0369_social_stories_everywhere']) await db.exec(readFileSync(`supabase/migrations/${file}.sql`, 'utf8'));
  await db.exec('create trigger reset_edited_traffic_campaign before update on whatsapp_traffic_campaigns for each row execute function reset_edited_traffic_campaign()');
}, 60000);
beforeEach(() => db.exec('delete from social_deliveries;delete from social_posts;delete from content_pipeline_items;delete from social_content_groups'));
afterAll(() => db.close());
const post = (n: number, targets: string[], origin?: object[], o = org) => db.query('insert into social_posts(id,organization_id,created_by,draft) values($1,$2,$3,$4)', [uuid(n), o, user, { targets, ...(origin ? { origin } : {}) }]);
const approve = (n: number, targets: string[], when: string | null = null, o = org) => db.query('select approve_social_post($1,$2,1,$3,$4,$5)', [o, uuid(n), user, JSON.stringify(targets.map(target => ({ target, accountId: target[0] }))), when]);
const mark = (n: number, target: string, status: string, id: string | null = null) => db.query('update social_deliveries set status=$3,provider_id=$4 where post_id=$1 and target=$2', [uuid(n), target, status, id]);
const state = async (origin: object[], except: string | null = null, o = org) => (await db.query<{ s: { refs: object[]; targets: { target: string; state: string }[] } }>('select social_content_state($1,$2,$3) s', [o, JSON.stringify(origin), except])).rows[0].s;
const states = async (origin: object[]) => Object.fromEntries((await state(origin)).targets.map(t => [t.target, t.state]));

describe('one content, one publication per network', () => {
  it('lets only the first of two republishes to the same network in, and frees it after a confirmed failure', async () => {
    await post(1, ['youtube'], [ig]); await post(2, ['youtube'], [ig]); await post(3, ['tiktok'], [ig]);
    await approve(1, ['youtube']);
    await expect(approve(2, ['youtube'])).rejects.toThrow('duplicate_content_target');
    expect((await db.query("select state from social_posts where id=$1", [uuid(2)])).rows).toEqual([{ state: 'draft' }]);
    await approve(3, ['tiktok']);
    await mark(1, 'youtube', 'failed'); await approve(2, ['youtube']);
    // The old failure cannot come back while the new one is on its way.
    const id = (await db.query<{ id: string }>('select id from social_deliveries where post_id=$1', [uuid(1)])).rows[0].id;
    await expect(db.query('select retry_social_delivery($1,$2)', [org, id])).rejects.toThrow('duplicate_content_target');
  });
  it('treats the WhatsApp channel as one more place, and keeps groups apart', async () => {
    await post(1, ['whatsapp_channel'], [ig]); await approve(1, ['whatsapp_channel']); await mark(1, 'whatsapp_channel', 'published', 'ABC');
    expect((await states([ig])).whatsapp_channel).toBe('published');
    await post(2, ['whatsapp_channel'], [ig]); await expect(approve(2, ['whatsapp_channel'])).rejects.toThrow('duplicate_content_target');
    await post(3, ['whatsapp_groups'], [ig]); await approve(3, ['whatsapp_groups']);
  });
  it('lets a Story go again once it is out, and never two at the same time', async () => {
    await post(1, ['instagram_story'], [ig]); await approve(1, ['instagram_story']);
    await post(2, ['instagram_story'], [ig]); await expect(approve(2, ['instagram_story'])).rejects.toThrow('duplicate_content_target');
    await mark(1, 'instagram_story', 'published', 'S1'); await approve(2, ['instagram_story']);
  });
  it('does not take a photo Story for a post of the feed', async () => {
    const story = (n: number, format: string) => db.query("insert into content_pipeline_items(id,organization_id,content_type,status,metadata) values($1,$2,'meta_organic_post','draft',$3)", [uuid(n), org, { surfaces: ['facebook_page'], format, origin: [ig] }]);
    await story(1, 'story'); await story(2, 'feed');
    for (const n of [1, 2]) await db.query("update content_pipeline_items set status='scheduled' where id=$1", [uuid(n)]);
    expect(await states([ig])).toMatchObject({ facebook_story: 'scheduled', facebook: 'scheduled' });
    await story(3, 'story'); await expect(db.query("update content_pipeline_items set status='approved' where id=$1", [uuid(3)])).rejects.toThrow('duplicate_content_target');
  });
  it('accepts a routine only for Stories and replans it when that choice changes', async () => {
    await expect(db.query('insert into whatsapp_traffic_campaigns(id,organization_id) values($1,$2)', [uuid(1), org])).rejects.toThrow('destination_check');
    await db.query("insert into whatsapp_traffic_campaigns(id,organization_id,instagram_story,planned_until) values($1,$2,true,now())", [uuid(1), org]);
    await db.exec('update whatsapp_traffic_campaigns set facebook_story=true');
    expect((await db.query('select planned_until from whatsapp_traffic_campaigns')).rows).toEqual([{ planned_until: null }]);
  });
  it('counts scheduled, processing, uncertain and published ones', async () => {
    await post(1, ['youtube'], [ig]); await approve(1, ['youtube'], new Date(Date.now() + 86400000).toISOString());
    expect(await states([ig])).toEqual({ instagram: 'published', youtube: 'scheduled' });
    for (const s of ['processing', 'uncertain', 'published']) {
      await mark(1, 'youtube', s); await post(9, ['youtube'], [ig]);
      await expect(approve(9, ['youtube'])).rejects.toThrow('duplicate_content_target');
      await db.query('delete from social_posts where id=$1', [uuid(9)]);
    }
  });
  it('sees the rest of the original multi-network post, which has no origin of its own', async () => {
    await post(1, ['instagram', 'tiktok']); await approve(1, ['instagram', 'tiktok']);
    await mark(1, 'instagram', 'published', '1'); await db.exec("update social_deliveries set account_id='a' where target='instagram'");
    expect(await states([ig])).toEqual({ instagram: 'published', tiktok: 'queued' });
    await post(2, ['tiktok'], [ig]); await expect(approve(2, ['tiktok'])).rejects.toThrow('duplicate_content_target');
  });
  it('blocks the retry of an old failure when another republish already went live', async () => {
    await post(1, ['instagram', 'tiktok']); await approve(1, ['instagram', 'tiktok']);
    await mark(1, 'instagram', 'published', '1'); await db.exec("update social_deliveries set account_id='a' where target='instagram'"); await mark(1, 'tiktok', 'failed');
    await post(2, ['tiktok'], [ig]); await approve(2, ['tiktok']); await mark(2, 'tiktok', 'published', '2');
    const id = (await db.query<{ id: string }>("select id from social_deliveries where post_id=$1 and target='tiktok'", [uuid(1)])).rows[0].id;
    await expect(db.query('select retry_social_delivery($1,$2)', [org, id])).rejects.toThrow('duplicate_content_target');
  });
  it('follows groups and chains of links, and never crosses companies', async () => {
    await db.query('insert into social_content_groups(organization_id,members) values($1,$2)', [org, JSON.stringify([ig, tt])]);
    await post(1, ['youtube'], [tt]); await approve(1, ['youtube']); await mark(1, 'youtube', 'published', '3');
    expect(await states([ig])).toEqual({ instagram: 'published', tiktok: 'published', youtube: 'published' });
    expect((await state([ig])).refs).toHaveLength(3);
    expect((await state([ig], null, other)).targets).toEqual([{ target: 'instagram', state: 'published' }]);
    await post(2, ['youtube'], [ig], other); await approve(2, ['youtube'], null, other);
    expect((await db.query('select 1 from social_deliveries where organization_id=$1', [other])).rows).toHaveLength(1);
  });
  it('keeps ordinary posts and independent contents free', async () => {
    await post(1, ['youtube']); await approve(1, ['youtube']); await post(2, ['youtube']); await approve(2, ['youtube']);
    await post(3, ['youtube'], [ig]); await approve(3, ['youtube']); await post(4, ['youtube'], [{ ...ig, id: '99' }]); await approve(4, ['youtube']);
    expect((await db.query('select 1 from social_deliveries')).rows).toHaveLength(4);
  });
  it('guards photo and carousel posts, which use another table, in both directions', async () => {
    const item = (n: number, surface: string) => db.query("insert into content_pipeline_items values($1,$2,'meta_organic_post','draft',$3)", [uuid(n), org, { origin: [ig], surfaces: [surface] }]);
    const go = (n: number, s: string) => db.query('update content_pipeline_items set status=$2::content_pipeline_status where id=$1', [uuid(n), s]);
    await item(5, 'facebook_page'); await item(6, 'facebook_page');
    await go(5, 'approved'); await go(5, 'researching'); await expect(go(6, 'scheduled')).rejects.toThrow('duplicate_content_target');
    await post(7, ['facebook'], [ig]); await expect(approve(7, ['facebook'])).rejects.toThrow('duplicate_content_target');
    await expect((async () => { await item(8, 'instagram_feed'); await go(8, 'approved'); })()).rejects.toThrow('duplicate_content_target');
  });
  it('is out of reach of the browser', async () => {
    await db.exec('set role authenticated');
    try { await expect(state([ig])).rejects.toThrow(/permission denied/); } finally { await db.exec('reset role'); }
  });
});
