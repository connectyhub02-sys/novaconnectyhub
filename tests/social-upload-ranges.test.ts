import { it, expect, vi, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/meta/organic-publishing', () => ({}));
vi.mock('@/lib/storage/r2', () => ({}));
import { socialVideoRange } from '@/lib/social/media';
import { socialUploadPartBytes as chunk } from '@/lib/social/upload-policy';
afterEach(() => vi.unstubAllGlobals());
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex');
it('verifies bounded source blocks across a partial YouTube offset and returns only the requested range', async () => {
  const first = Buffer.alloc(chunk, 1), last = Buffer.alloc(30, 2), size = chunk + 30;
  const media = { id: 'own', title: 'video', size, url: 'https://media.example/own.mp4', metadata: { social_upload_hashes: [hash(first), hash(last)], storage_etag: 'etag' }, check: undefined };
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(first, { status: 206, headers: { 'content-range': `bytes 0-${chunk - 1}/${size}` } })).mockResolvedValueOnce(new Response(last, { status: 206, headers: { 'content-range': `bytes ${chunk}-${size - 1}/${size}` } }));
  vi.stubGlobal('fetch', fetcher);
  expect(await socialVideoRange(media, chunk - 5, chunk + 9)).toEqual(Buffer.concat([Buffer.alloc(5, 1), Buffer.alloc(9, 2)]));
  expect(fetcher.mock.calls[0][1].headers['If-Match']).toBe('"etag"');
});
it('rejects a server ignoring Range and corrupt source data', async () => {
  const bytes = Buffer.alloc(20, 1), media = { id: 'own', title: 'video', size: 20, url: 'https://media.example/own.mp4', metadata: { social_upload_hashes: [hash(bytes)], storage_etag: 'etag' }, check: undefined };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(bytes)).mockResolvedValueOnce(new Response(Buffer.alloc(20), { status: 206, headers: { 'content-range': 'bytes 0-19/20' } })));
  await expect(socialVideoRange(media, 0, 10)).rejects.toThrow('não confirmou');
  await expect(socialVideoRange(media, 0, 10)).rejects.toThrow('mudou');
});
