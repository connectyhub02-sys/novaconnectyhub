import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

const org = '11111111-1111-4111-8111-111111111111';
const user = '22222222-2222-4222-8222-222222222222';
let db: PGlite;

type Upload = { id: string; size_bytes: number; retention_choice: string; object_key: string; lease_id: string };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values('${user}');
    create table organizations(id uuid primary key, billing_organization_id uuid);
    insert into organizations values('${org}', null);
    create table organization_storage_usage(organization_id uuid primary key, used_bytes bigint default 0, billable_file_count integer default 0);
    create table content_pipeline_items(id uuid primary key, scope text, organization_id uuid, content_type text, status text, title text, summary text, body text, published_at timestamptz, tags text[], metadata jsonb);
    create table social_posts(id uuid primary key, organization_id uuid, state text, draft jsonb, scheduled_for timestamptz);
    create table social_deliveries(id uuid primary key, post_id uuid, organization_id uuid, status text, updated_at timestamptz);
    create table meta_creative_jobs(id uuid primary key, organization_id uuid, mode text, status text, brief jsonb);
    create function get_organization_storage_entitlement(p_org uuid)
      returns table(organization_id uuid, total_storage_limit_bytes bigint, storage_video_max_bytes bigint, total_storage_file_limit integer)
      language sql as $$ select coalesce(billing_organization_id, id), 500000000::bigint, 262144000::bigint, 10 from organizations where id = p_org $$;
    create function record_organization_storage_usage(p_org uuid, p_bytes bigint, p_count integer, p_category text, p_metadata jsonb)
      returns void language sql as $$ insert into organization_storage_usage values(p_org, p_bytes, p_count) on conflict(organization_id) do update set used_bytes = organization_storage_usage.used_bytes + p_bytes, billable_file_count = organization_storage_usage.billable_file_count + p_count $$;
    create function release_organization_storage_usage(p_org uuid, p_bytes bigint, p_count integer, p_category text, p_metadata jsonb)
      returns void language sql as $$ update organization_storage_usage set used_bytes = used_bytes - p_bytes, billable_file_count = billable_file_count - p_count where organization_id = p_org $$;
  `);
  for (const name of [
    '0233_social_resumable_uploads.sql',
    '0236_social_media_retention.sql',
    '0240_social_temporary_video_2gb_limit.sql',
  ]) {
    await db.exec(readFileSync(`supabase/migrations/${name}`, 'utf8'));
  }
}, 30000);

beforeEach(async () => {
  await db.exec('delete from social_media_retention; delete from social_uploads; delete from content_pipeline_items; delete from organization_storage_usage;');
});

afterAll(async () => {
  await db.close();
});

async function start(size: number, retention: 'keep' | 'delete_after_publish', fingerprint: string) {
  const parts = Math.ceil(size / 8388608);
  const hashes = JSON.stringify(Array(parts).fill('a'.repeat(64)));
  const res = await db.query<{ u: Upload }>(
    'select start_social_upload($1, $2, $3, $4, $5, $6, $7) u',
    [org, user, 'video.mp4', size, hashes, fingerprint, retention],
  );
  return res.rows[0].u;
}

it('allows temporary 24h publishing videos up to 2 GiB even when permanent plan video cap is 250 MiB', async () => {
  const oneGiB = 1024 * 1024 * 1024;
  const twoGiB = 2 * 1024 * 1024 * 1024;

  const u1 = await start(oneGiB, 'delete_after_publish', '1'.repeat(64));
  expect(Number(u1.size_bytes)).toBe(oneGiB);
  expect(u1.retention_choice).toBe('delete_after_publish');

  const u2 = await start(twoGiB, 'delete_after_publish', '2'.repeat(64));
  expect(Number(u2.size_bytes)).toBe(twoGiB);

  // Above 2 GiB ceiling is still rejected.
  await expect(start(twoGiB + 1, 'delete_after_publish', '3'.repeat(64))).rejects.toThrow('invalid_upload');
});

it('still enforces permanent plan video cap (250 MiB) when retention is keep', async () => {
  const threeHundredMiB = 300 * 1024 * 1024;
  await expect(start(threeHundredMiB, 'keep', '4'.repeat(64))).rejects.toThrow('social_storage_limit');
});

it('prevents bypassing permanent plan cap by switching a large temporary video to keep later', async () => {
  const sixHundredMiB = 600 * 1024 * 1024;
  const u = await start(sixHundredMiB, 'delete_after_publish', '5'.repeat(64));
  await db.query(
    `insert into content_pipeline_items(id, scope, organization_id, content_type, status, title, metadata)
     values($1, 'organization', $2, 'meta_organic_media', 'published', 'big.mp4', $3::jsonb)`,
    [
      u.id,
      org,
      JSON.stringify({
        social_retention_choice: 'delete_after_publish',
        storage_provider: 'cloudflare-r2',
        storage_key: u.object_key,
        size: sixHundredMiB,
      }),
    ],
  );

  await expect(
    db.query('select set_social_media_retention($1, $2, true)', [org, u.id]),
  ).rejects.toThrow('social_storage_limit');
});
