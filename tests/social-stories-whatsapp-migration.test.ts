import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

const org = '11111111-1111-4111-8111-111111111111';
const user = '22222222-2222-4222-8222-222222222222';
const mediaId = '33333333-3333-4333-8333-333333333333';
const postId = '44444444-4444-4444-8444-444444444444';

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    create table organizations(id uuid primary key);
    create table social_uploads(id uuid primary key);
    create table content_pipeline_items(
      id uuid primary key,
      organization_id uuid not null references organizations(id),
      content_type text not null,
      status text not null default 'draft',
      body text,
      metadata jsonb not null default '{}'::jsonb,
      published_at timestamptz
    );
    create table meta_creative_jobs(
      id uuid primary key,
      organization_id uuid not null references organizations(id),
      mode text not null,
      status text not null,
      brief jsonb not null default '{}'::jsonb
    );
    insert into auth.users values('${user}');
    insert into organizations values('${org}');
  `);
  for (const name of [
    '0220_social_connections.sql',
    '0221_social_publishing.sql',
    '0222_social_api_data_retention.sql',
    '0236_social_media_retention.sql',
    '0241_social_stories_and_whatsapp_targets.sql',
    '0242_social_adapted_media_retention.sql',
  ]) {
    await db.exec(readFileSync('supabase/migrations/' + name, 'utf8'));
  }
}, 30000);

beforeEach(async () => {
  await db.exec(
    'delete from social_deliveries; delete from social_posts; delete from social_media_retention; delete from content_pipeline_items; delete from social_connections;',
  );
});

afterAll(async () => {
  await db.close();
});

it('allows approving a post with all 8 targets and preserves 24h media retention until every Stories and WhatsApp delivery is published', async () => {
  const ytConn = await db.query<{ id: string }>(
    `insert into social_connections(organization_id,provider,encrypted_tokens,accounts,selected_account_id,checked_at)
     values($1,'youtube','enc','[{"id":"yt-ch","name":"Canal"}]','yt-ch',now()) returning id`,
    [org],
  );
  const ttConn = await db.query<{ id: string }>(
    `insert into social_connections(organization_id,provider,encrypted_tokens,accounts,selected_account_id,checked_at)
     values($1,'tiktok','enc','[{"id":"tt-acc","name":"TikTok"}]','tt-acc',now()) returning id`,
    [org],
  );

  await db.query(
    `insert into content_pipeline_items(id,organization_id,content_type,metadata)
     values($1,$2,'meta_organic_media',$3::jsonb)`,
    [
      mediaId,
      org,
      JSON.stringify({
        storage_provider: 'cloudflare-r2',
        storage_key: `meta/organic/${org}/video.mp4`,
        size: 1048576,
        social_retention_choice: 'delete_after_publish',
      }),
    ],
  );

  const allTargets = [
    'facebook',
    'facebook_story',
    'instagram',
    'instagram_story',
    'youtube',
    'tiktok',
    'whatsapp_status',
    'whatsapp_groups',
  ];

  await db.query(
    `insert into social_posts(id,organization_id,created_by,draft,revision,state)
     values($1,$2,$3,$4::jsonb,1,'draft')`,
    [postId, org, user, JSON.stringify({ mediaId, title: 'Multi 8', targets: allTargets })],
  );

  const deliveries = [
    { target: 'facebook', accountId: 'fb-page-1' },
    { target: 'facebook_story', accountId: 'fb-page-1' },
    { target: 'instagram', accountId: 'ig-biz-1' },
    { target: 'instagram_story', accountId: 'ig-biz-1' },
    { target: 'youtube', accountId: 'yt-ch', connectionId: ytConn.rows[0].id },
    { target: 'tiktok', accountId: 'tt-acc', connectionId: ttConn.rows[0].id },
    { target: 'whatsapp_status', accountId: 'wa-inst-1' },
    { target: 'whatsapp_groups', accountId: 'wa-inst-1' },
  ];

  await db.query(`select approve_social_post($1,$2,1,$3,$4::jsonb,null)`, [
    org,
    postId,
    user,
    JSON.stringify(deliveries),
  ]);

  const inserted = await db.query<{ target: string; status: string }>(
    `select target, status from social_deliveries where post_id=$1 order by target`,
    [postId],
  );
  expect(inserted.rows).toHaveLength(8);

  // Attach a derived auto-trimmed cut to whatsapp_status delivery and confirm its 24h retention follows the post.
  const adaptedCutId = '55555555-5555-4555-8555-555555555555';
  await db.query(
    `insert into content_pipeline_items(id,organization_id,content_type,metadata)
     values($1,$2,'meta_organic_media',$3::jsonb)`,
    [
      adaptedCutId,
      org,
      JSON.stringify({
        storage_provider: 'cloudflare-r2',
        storage_key: `meta/organic/${org}/video-30s.mp4`,
        size: 524288,
        social_retention_choice: 'delete_after_publish',
      }),
    ],
  );
  await db.query(
    `update social_deliveries set progress=$2::jsonb where post_id=$1 and target='whatsapp_status'`,
    [postId, JSON.stringify({ adaptedMediaId: adaptedCutId })],
  );

  // Mark 7 deliveries published while whatsapp_groups is still queued -> both original and derived cut MUST remain protected.
  await db.query(
    `update social_deliveries set status='published', updated_at=now() where post_id=$1 and target<>'whatsapp_groups'`,
    [postId],
  );
  const dueWhilePending = await db.query<{ due: string | null }>(
    `select social_media_retention_due($1) as due`,
    [mediaId],
  );
  const cutDueWhilePending = await db.query<{ due: string | null }>(
    `select social_media_retention_due($1) as due`,
    [adaptedCutId],
  );
  expect(dueWhilePending.rows[0].due).toBeNull();
  expect(cutDueWhilePending.rows[0].due).toBeNull();

  // Once the 8th delivery (whatsapp_groups) is published -> 24h retention countdown starts for both original and adapted cut.
  await db.query(
    `update social_deliveries set status='published', updated_at=now() where post_id=$1 and target='whatsapp_groups'`,
    [postId],
  );
  const dueWhenComplete = await db.query<{ due: string | null }>(
    `select social_media_retention_due($1) as due`,
    [mediaId],
  );
  const cutDueWhenComplete = await db.query<{ due: string | null }>(
    `select social_media_retention_due($1) as due`,
    [adaptedCutId],
  );
  expect(dueWhenComplete.rows[0].due).toBeTruthy();
  expect(cutDueWhenComplete.rows[0].due).toBeTruthy();
});
