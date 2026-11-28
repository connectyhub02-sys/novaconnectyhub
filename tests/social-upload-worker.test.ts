import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdtemp, open, rm, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/meta/organic-publishing', () => ({}));
vi.mock('@/lib/storage/r2', () => ({ loadR2Config: async () => ({ ok: true, config: { publicUrl: 'https://media.example' } }), buildPublicObjectUrl: (base: string, key: string) => `${base}/${key}` }));
vi.mock('@/lib/storage/quotas', () => ({}));
vi.mock('@/lib/meta/organic-publishing-access', () => ({ assertOrganicPublishingAccess: async () => {} }));
vi.mock('@/lib/billing/contract-access', () => ({ assertContractAccess: async () => {} }));
vi.mock('@/lib/storage/r2-multipart', () => ({ r2Request: vi.fn(), removeR2Multipart: vi.fn(async () => {}), multipartEtag: () => 'test-etag' }));
import { r2Request, removeR2Multipart } from '@/lib/storage/r2-multipart';
import { inspectSocialUpload, writeSocialUploadPart, cleanupSocialUploads, largeUploadsEnabled, socialUploadOverview } from '@/lib/social/uploads';
const receipt = { id: 'receipt', organization_id: 'org', lease_id: 'lease', created_by: 'user', file_name: 'video.mp4', object_key: 'meta/organic/org/video.mp4', status: 'processing', upload_id: 'multipart', expires_at: new Date(Date.now() + 86400000).toISOString(), parts: ['a'.repeat(32)] };
beforeEach(() => vi.mocked(r2Request).mockReset());
afterEach(() => vi.unstubAllEnvs());
function client(row: object) {
  const rpc = vi.fn(async (name: string, payload: Record<string, unknown>) => ({ data: name === 'claim_social_upload' ? row : { ...row, status: payload.p_action }, error: null }));
  const query = { select: () => query, eq: () => query, single: async () => ({ data: row }) };
  return { rpc, from: () => query };
}
it('exposes the pilot only to exact selected companies, preserving disabled cleanup behavior', async () => {
  vi.stubEnv('SOCIAL_LARGE_UPLOADS_ENABLED', 'true');
  vi.stubEnv('SOCIAL_LARGE_UPLOAD_ORGANIZATIONS', 'first, second');
  expect(largeUploadsEnabled()).toBe(true);
  expect(largeUploadsEnabled('first')).toBe(true);
  expect(largeUploadsEnabled('second')).toBe(true);
  expect(largeUploadsEnabled('fir')).toBe(false);
  expect(await socialUploadOverview({} as never, 'other')).toMatchObject({ enabled: false, uploads: [] });
  vi.stubEnv('SOCIAL_LARGE_UPLOADS_ENABLED', 'false');
  expect(largeUploadsEnabled('first')).toBe(false);
});
it('rejects a changed file before acquiring a part lease or calling storage', async () => {
  const db = client({ ...receipt, size_bytes: 20, hashes: ['a'.repeat(64)], parts: [], status: 'uploading' });
  await expect(writeSocialUploadPart(db as never, 'org', 'receipt', 1, Buffer.alloc(20))).rejects.toThrow('não corresponde'); expect(db.rpc).not.toHaveBeenCalled(); expect(r2Request).not.toHaveBeenCalled();
});
it('keeps malformed content out of the library and records a validation failure', async () => {
  const bytes = Buffer.from('this is not an mp4 file'), hash = createHash('sha256').update(bytes).digest('hex'), db = client({ ...receipt, size_bytes: bytes.length, hashes: [hash] });
  vi.mocked(r2Request).mockResolvedValue(new Response(bytes, { headers: { 'content-length': String(bytes.length) } }));
  expect(await inspectSocialUpload(db as never, 'org', 'receipt')).toMatchObject({ failed: true });
  expect(db.rpc.mock.calls.filter(([, p]) => p.p_action === 'ready')).toHaveLength(0);
  expect(db.rpc.mock.calls.at(-1)?.[1].p_action).toBe('failed');
});
it('continues cleanup after disabling the rollout flag, releasing quota only after storage removal', async () => {
  vi.stubEnv('SOCIAL_LARGE_UPLOADS_ENABLED', 'false');
  const db = client({ ...receipt, status: 'failed' });
  const q = { select: () => q, eq: () => q, neq: () => q, or: () => q, order: () => q, limit: async () => ({ data: [{ id: 'receipt', organization_id: 'org' }], error: null }) };
  expect(await cleanupSocialUploads({ ...db, from: () => q } as never)).toEqual({ checked: 1 });
  expect(removeR2Multipart).toHaveBeenCalled(); expect(db.rpc.mock.calls.at(-1)?.[1].p_action).toBe('cleaned');
});
it.runIf(process.env.SOCIAL_VIDEO_BINARY_TESTS === 'true')('streams and fully decodes a real MP4 exceeding both former limits (101 MiB and 601 seconds)', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'connecty-long-video-test-'));
  try {
    const path = join(directory, 'long.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=24:d=601', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', path], { timeout: 60000 });
    const original = (await stat(path)).size, size = 101 * 1024 * 1024, padding = Buffer.alloc(8); padding.writeUInt32BE(size - original); padding.write('free', 4, 'ascii');
    const file = await open(path, 'r+'); try { await file.write(padding, 0, 8, original); await file.truncate(size); } finally { await file.close(); }
    const hashes: string[] = [], full = createHash('sha256');
    for await (const bytes of createReadStream(path, { highWaterMark: 8 * 1024 * 1024 })) { hashes.push(createHash('sha256').update(bytes).digest('hex')); full.update(bytes); }
    const db = client({ ...receipt, size_bytes: size, hashes });
    vi.mocked(r2Request).mockResolvedValue(new Response(Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array>, { headers: { 'content-length': String(size) } }));
    expect(await inspectSocialUpload(db as never, 'org', 'receipt')).toEqual({ ready: true });
    const saved = db.rpc.mock.calls.find(([, p]) => p.p_action === 'ready')![1].p_payload as { metadata: { social_video_check: object; social_upload_hashes: string[] } };
    expect(saved.metadata.social_video_check).toMatchObject({ version: 2, duration: 601, width: 160, height: 90, sizeBytes: size, sha256: full.digest('hex') });
    expect(saved.metadata.social_upload_hashes).toEqual(hashes);
  } finally { await rm(directory, { recursive: true, force: true }); }
}, 90000);
