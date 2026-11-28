import { it, expect, vi, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { resumableVideoUpload } from '@/lib/social/resumable-upload-client';
import { uploadManifest, socialUploadMaxBytes, socialUploadPartBytes } from '@/lib/social/upload-policy';
const partBytes = socialUploadPartBytes;
afterEach(() => vi.unstubAllGlobals());
it('resumes at the persisted offset after a connection loss, without resending the confirmed part', async () => {
  const file = new File([Buffer.alloc(partBytes, 1), Buffer.alloc(17, 2)], 'large.mp4');
  let confirmed = 0, interrupted = false;
  const uploaded: string[] = [], starts: string[][] = [];
  const receipt = () => ({ id: 'receipt', status: 'uploading', received: confirmed, size: file.size });
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    const u = new URL(url, 'https://connecty.example');
    if (u.searchParams.get('action') === 'part') {
      const part = u.searchParams.get('part')!; uploaded.push(part);
      if (part === '2' && !interrupted) { interrupted = true; throw Error('connection lost'); }
      confirmed += (init.body as Blob).size; return Response.json(receipt());
    }
    const body = JSON.parse(init.body as string);
    if (body.action === 'start') { starts.push(body.hashes); return Response.json(receipt()); }
    return Response.json({ ...receipt(), status: 'processing' });
  }));
  const progress = vi.fn();
  await expect(resumableVideoUpload(file, '/uploads?shell=client', new AbortController().signal, progress)).rejects.toThrow('connection lost');
  expect((await resumableVideoUpload(file, '/uploads?shell=client', new AbortController().signal, progress)).status).toBe('processing');
  expect(uploaded).toEqual(['1', '2', '2']); expect(starts[0]).toEqual(starts[1]);
  expect(starts[0][1]).toBe(createHash('sha256').update(Buffer.alloc(17, 2)).digest('hex'));
});
it('stops before any request when paused and validates 2 GiB manifests without allocating a large file', async () => {
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher); const c = new AbortController(); c.abort();
  await expect(resumableVideoUpload(new File(['hello'], 'video.mp4'), '/uploads', c.signal, vi.fn())).rejects.toThrow(); expect(fetcher).not.toHaveBeenCalled();
  expect(uploadManifest(socialUploadMaxBytes, Array(256).fill('a'.repeat(64))).size).toBe(socialUploadMaxBytes);
  expect(() => uploadManifest(socialUploadMaxBytes + 1, [])).toThrow(); expect(() => uploadManifest(partBytes + 1, ['a'.repeat(64)])).toThrow();
});
