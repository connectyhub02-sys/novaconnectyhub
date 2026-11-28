import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
const org = '11111111-1111-4111-8111-111111111111', sibling = '22222222-2222-4222-8222-222222222222', other = '33333333-3333-4333-8333-333333333333';
let db: PGlite;
type Upload = { id: string; lease_id: string; status: string; object_key: string; capacity_released: boolean; parts: string[] };
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
  create table organizations(id uuid primary key,billing_organization_id uuid);
  insert into organizations values('${org}',null),('${sibling}','${org}'),('${other}',null);
  create table organization_storage_usage(organization_id uuid primary key,used_bytes bigint default 0,billable_file_count integer default 0);
  create table content_pipeline_items(id uuid primary key,scope text,organization_id uuid,content_type text,status text,title text,summary text,body text,published_at timestamptz,tags text[],metadata jsonb);
  create function get_organization_storage_entitlement(p_org uuid) returns table(organization_id uuid,total_storage_limit_bytes bigint,storage_video_max_bytes bigint,total_storage_file_limit integer) language sql as $$ select coalesce(billing_organization_id,id),30000000::bigint,20000000::bigint,3 from organizations where id=p_org $$;
  create function record_organization_storage_usage(p_org uuid,p_bytes bigint,p_count integer,p_category text,p_metadata jsonb) returns void language sql as $$ insert into organization_storage_usage values(p_org,p_bytes,p_count) on conflict(organization_id) do update set used_bytes=organization_storage_usage.used_bytes+p_bytes,billable_file_count=organization_storage_usage.billable_file_count+p_count $$;
  create function release_organization_storage_usage(p_org uuid,p_bytes bigint,p_count integer,p_category text,p_metadata jsonb) returns void language sql as $$ update organization_storage_usage set used_bytes=used_bytes-p_bytes,billable_file_count=billable_file_count-p_count where organization_id=p_org $$;`);
  await db.exec(readFileSync('supabase/migrations/0233_social_resumable_uploads.sql', 'utf8'));
}, 30000);
beforeEach(async () => { await db.exec('delete from social_uploads;delete from content_pipeline_items;delete from organization_storage_usage;'); });
afterAll(async () => { await db.close(); });
async function start(organization = org, size = 20, fingerprint = 'a'.repeat(64)) {
  return (await db.query<{ u: Upload }>('select start_social_upload($1,$1,$2,$3,$4,$5) u', [organization, 'video.mp4', size, JSON.stringify(Array(Math.ceil(size / 8388608)).fill('b'.repeat(64))), fingerprint])).rows[0].u;
}
async function claim(u: Upload, action: string, organization = org, part: number | null = null) {
  return (await db.query<{ u: Upload | null }>('select claim_social_upload($1,$2,$3,$4) u', [organization, u.id, action, part])).rows[0].u;
}
async function finish(u: Upload, action: string, payload: object = {}, organization = org) {
  return (await db.query<{ u: Upload }>('select finish_social_upload($1,$2,$3,$4,$5) u', [organization, u.id, u.lease_id, action, JSON.stringify(payload)])).rows[0].u;
}
it('reserves once on retry and enforces account-wide quotas including sibling companies', async () => {
  const u = await start(org, 16000000); expect((await start(org, 16000000)).id).toBe(u.id);
  expect((await db.query('select used_bytes,billable_file_count from organization_storage_usage where organization_id=$1', [org])).rows).toEqual([{ used_bytes: 16000000, billable_file_count: 1 }]);
  await expect(start(sibling, 16000000)).rejects.toThrow('social_storage_limit');
  await expect(start(other, 21000000)).rejects.toThrow('social_storage_limit');
  await start(other, 16000000);
});
it('claims one part at a time, rejects foreign tenants and prevents premature completion', async () => {
  const u = await start(); expect(await claim(u, 'initialize', other)).toBeNull();
  const locked = (await claim(u, 'initialize'))!; expect(await claim(u, 'initialize')).toBeNull();
  await expect(finish(locked, 'initialized', { uploadId: 'r2' }, other)).rejects.toThrow();
  await finish(locked, 'initialized', { uploadId: 'r2' });
  expect(await claim(u, 'complete')).toBeNull(); expect(await claim(u, 'part', org, 2)).toBeNull();
  const part = (await claim(u, 'part', org, 1))!; await finish(part, 'part', { part: 1, etag: 'c'.repeat(32) });
  await expect(finish(part, 'part', { part: 1, etag: 'c'.repeat(32) })).rejects.toThrow('upload_lease_lost');
});
it('creates exactly one validated library item without double charging or allowing cleanup of ready media', async () => {
  const u = await start(); await finish((await claim(u, 'initialize'))!, 'initialized', { uploadId: 'r2' });
  await finish((await claim(u, 'part', org, 1))!, 'part', { part: 1, etag: 'c'.repeat(32) });
  await finish((await claim(u, 'complete'))!, 'completed');
  const worker = (await claim(u, 'inspect'))!;
  const result = await finish(worker, 'ready', { metadata: { storage_key: u.object_key, size: 20, storage_url: 'https://media.example/video.mp4', social_video_check: { version: 2, sha256: 'd'.repeat(64) } } });
  expect(result.status).toBe('ready'); await finish(worker, 'ready'); expect(await claim(u, 'cleanup')).toBeNull();
  expect((await start()).id).toBe(u.id); // Retry after a lost completion response, even after validation finished.
  expect((await db.query('select * from content_pipeline_items')).rows).toHaveLength(1);
  expect((await db.query('select used_bytes from organization_storage_usage where organization_id=$1', [org])).rows).toEqual([{ used_bytes: 20 }]);
});
it('reclaims expired worker leases but fences late results; quota is released only by confirmed cleanup', async () => {
  const u = await start(), old = (await claim(u, 'initialize'))!;
  await db.query("update social_uploads set lease_until=now()-interval '1 second' where id=$1", [u.id]);
  const next = (await claim(u, 'initialize'))!;
  await expect(finish(old, 'initialized', { uploadId: 'late' })).rejects.toThrow('upload_lease_lost');
  await finish(next, 'failed', { error: 'upload failed' });
  expect((await db.query('select used_bytes from organization_storage_usage where organization_id=$1', [org])).rows).toEqual([{ used_bytes: 20 }]);
  const cleanup = (await claim(u, 'cleanup'))!; await finish(cleanup, 'cleaned');
  expect(await claim(u, 'cleanup')).toBeNull();
  expect((await db.query('select used_bytes,billable_file_count from organization_storage_usage where organization_id=$1', [org])).rows).toEqual([{ used_bytes: 0, billable_file_count: 0 }]);
});
it('denies browser roles access to receipts and privileged transitions', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    try { await expect(db.query('select * from social_uploads')).rejects.toThrow('permission denied'); await expect(start()).rejects.toThrow('permission denied'); }
    finally { await db.exec('reset role'); }
  }
});
it('keeps a long inspection exclusive and fences its result after lease expiry', async () => {
  const u = await start();
  await finish((await claim(u, 'initialize'))!, 'initialized', { uploadId: 'r2' });
  await finish((await claim(u, 'part', org, 1))!, 'part', { part: 1, etag: 'c'.repeat(32) });
  await finish((await claim(u, 'complete'))!, 'completed');
  const worker = (await claim(u, 'inspect'))!;
  const lease = (await db.query<{ seconds: number }>('select extract(epoch from lease_until-now())::int seconds from social_uploads where id=$1', [u.id])).rows[0].seconds;
  expect(lease).toBeGreaterThan(1200);
  expect(lease).toBeLessThanOrEqual(1500);
  expect(await claim(u, 'inspect')).toBeNull();
  expect(await claim(u, 'cleanup')).toBeNull();
  const second = await start(other);
  await finish((await claim(second, 'initialize', other))!, 'initialized', { uploadId: 'r2-other' }, other);
  await finish((await claim(second, 'part', other, 1))!, 'part', { part: 1, etag: 'c'.repeat(32) }, other);
  await finish((await claim(second, 'complete', other))!, 'completed', {}, other);
  expect(await claim(second, 'inspect', other)).toBeNull();
  await db.query("update social_uploads set lease_until=now()-interval '1 second' where id=$1", [u.id]);
  const replacement = (await claim(u, 'inspect'))!;
  await expect(finish(worker, 'failed', { error: 'late failure' })).rejects.toThrow('upload_lease_lost');
  await finish(replacement, 'failed', { error: 'timeout' });
  expect(await claim(second, 'inspect', other)).not.toBeNull();
  expect((await db.query('select * from content_pipeline_items')).rows).toHaveLength(0);
});
