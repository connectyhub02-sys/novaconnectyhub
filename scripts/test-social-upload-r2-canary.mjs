// Explicit opt-in: writes ONLY synthetic data under a unique canary key and deletes it in finally.
// Environment must supply the service configuration; credentials and signed requests are never logged.
import { createServer } from 'vite';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
if (!process.argv.includes('--execute')) throw Error('Use --execute only for an authorized storage canary.');
const root = process.cwd(), directory = path.join(root, 'tmp/social-upload-canary');
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, 'server-only.mjs'), 'export {};');
const server = await createServer({ configFile: false, root, logLevel: 'silent', resolve: { alias: { '@': path.join(root, 'src'), 'server-only': path.join(directory, 'server-only.mjs') } }, server: { middlewareMode: true }, appType: 'custom' });
let config, uploadId, key, stage = 'module-loading';
const receiptPath = path.join(directory, `receipt-${randomUUID()}.json`);
try {
  const storage = await server.ssrLoadModule('/src/lib/storage/r2.ts'), multipart = await server.ssrLoadModule('/src/lib/storage/r2-multipart.ts');
  stage = 'configuration'; const loaded = await storage.loadR2Config(); if (!loaded.ok) throw Error('R2 configuration unavailable.'); config = loaded.config;
  key = `social-upload-canary/${randomUUID()}.bin`;
  await writeFile(receiptPath, JSON.stringify({ key }));
  stage = 'multipart-init'; uploadId = await multipart.beginR2Multipart(config, key);
  await writeFile(receiptPath, JSON.stringify({ key, uploadId }));
  const first = Buffer.alloc(8 * 1024 * 1024, 37), last = Buffer.alloc(1024, 42);
  stage = 'part-1'; const etag1 = await multipart.putR2Part(config, key, uploadId, 1, first);
  stage = 'part-retry'; const repeated = await multipart.putR2Part(config, key, uploadId, 1, first); assert.equal(etag1, repeated);
  stage = 'part-2'; const etag2 = await multipart.putR2Part(config, key, uploadId, 2, last);
  stage = 'complete'; const expected = await multipart.completeR2Multipart(config, key, uploadId, [etag1, etag2], first.length + last.length);
  assert.equal(await multipart.completeR2Multipart(config, key, uploadId, [etag1, etag2], first.length + last.length), expected);
  stage = 'range'; const read = await multipart.r2Request(config, key, 'GET', {}, undefined, { range: `bytes=${first.length}-${first.length + last.length - 1}`, 'if-match': `"${expected}"` });
  assert.equal(read.status, 206); assert.deepEqual(Buffer.from(await read.arrayBuffer()), last);
  stage = 'public-range';
  const publicRead = await fetch(storage.buildPublicObjectUrl(config.publicUrl, key), { headers: { Range: `bytes=${first.length}-${first.length + last.length - 1}`, 'If-Match': `"${expected}"` }, redirect: 'error', signal: AbortSignal.timeout(20000) });
  assert.equal(publicRead.status, 206); assert.equal(publicRead.headers.get('content-range'), `bytes ${first.length}-${first.length + last.length - 1}/${first.length + last.length}`);
  assert.deepEqual(Buffer.from(await publicRead.arrayBuffer()), last);
  console.log(JSON.stringify({ realR2: true, bytes: first.length + last.length, parts: 2, samePartRetry: true, completeReconciled: true, rangedRead: true, publicRangedRead: true }));
} catch (error) {
  // Do not print provider response bodies, configuration, URLs or credential-bearing error objects.
  console.error(`Storage canary failed at ${stage}: ${error instanceof assert.AssertionError ? 'assertion' : 'operation not confirmed'}`); process.exitCode = 1;
} finally {
  try {
    if (config && key) {
      const multipart = await server.ssrLoadModule('/src/lib/storage/r2-multipart.ts');
      await multipart.removeR2Multipart(config, key, uploadId ?? null);
      const head = await multipart.r2Request(config, key, 'HEAD'); assert.equal(head.status, 404);
      console.log(JSON.stringify({ cleanupConfirmed: true }));
      await unlink(receiptPath);
    }
  } catch { console.error('Canary cleanup NOT confirmed. Preserve the local receipt for follow-up.'); process.exitCode = 1; }
  await server.close();
}
