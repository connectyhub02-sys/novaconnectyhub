import { afterEach, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
vi.mock('server-only', () => ({}));
import { beginR2Multipart, putR2Part, completeR2Multipart, multipartEtag, removeR2Multipart, r2Request } from '@/lib/storage/r2-multipart';
const config = { endpoint: 'https://test.r2.cloudflarestorage.com', bucket: 'media', accessKeyId: 'test', secretAccessKey: 'fixture', publicUrl: 'https://media.example' };
afterEach(() => vi.unstubAllGlobals());
it('signs encoded multipart queries and accepts only the confirmed part digest', async () => {
  const bytes = Buffer.from('a valid part'), md5 = createHash('md5').update(bytes).digest('hex');
  const fetcher = vi.fn().mockResolvedValueOnce(new Response('<UploadId>a&amp;b/+</UploadId>')).mockResolvedValueOnce(new Response(null, { headers: { etag: `"${md5}"` } })).mockResolvedValueOnce(new Response(null, { headers: { etag: 'bad' } }));
  vi.stubGlobal('fetch', fetcher);
  expect(await beginR2Multipart(config, 'folder/video.mp4')).toBe('a&b/+');
  expect(await putR2Part(config, 'folder/video.mp4', 'a&b/+', 1, bytes)).toBe(md5);
  expect(fetcher.mock.calls[1][0]).toContain('?partNumber=1&uploadId=a%26b%2F%2B');
  expect(fetcher.mock.calls[1][1].headers['content-md5']).toBe(createHash('md5').update(bytes).digest('base64'));
  expect(fetcher.mock.calls[1][1].redirect).toBe('error');
  await expect(putR2Part(config, 'folder/video.mp4', 'id', 1, bytes)).rejects.toThrow('não confirmado');
});
it('recovers a lost complete response through HEAD without completing twice', async () => {
  const parts = ['a'.repeat(32)], etag = multipartEtag(parts), fetcher = vi.fn().mockResolvedValue(new Response(null, { headers: { 'content-length': '20', etag: `"${etag}"` } }));
  vi.stubGlobal('fetch', fetcher);
  expect(await completeR2Multipart(config, 'video.mp4', 'id', parts, 20)).toBe(etag); expect(fetcher).toHaveBeenCalledTimes(1); expect(fetcher.mock.calls[0][1].method).toBe('HEAD');
  await expect(completeR2Multipart(config, 'video.mp4', 'id', parts, 21)).rejects.toThrow('não corresponde');
});
it('does not mistake an HTTP 200 XML error for completion and propagates cleanup failures', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValueOnce(new Response('<Error><Code>InvalidPart</Code></Error>')).mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', fetcher);
  await expect(completeR2Multipart(config, 'video.mp4', 'id', ['a'.repeat(32)], 20)).rejects.toThrow('não confirmada');
  await expect(removeR2Multipart(config, 'video.mp4', 'id')).rejects.toThrow('pendente'); expect(fetcher).toHaveBeenCalledTimes(3);
});
it('refuses insecure endpoints before signing credentials', async () => {
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  await expect(r2Request({ ...config, endpoint: 'http://test.example' }, 'video.mp4', 'GET')).rejects.toThrow('inválido'); expect(fetcher).not.toHaveBeenCalled();
});
