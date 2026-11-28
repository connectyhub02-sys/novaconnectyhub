import 'server-only';
import { createHash, createHmac } from 'node:crypto';
import type { R2Config } from './r2';

const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const hash = (s: string | Uint8Array) => createHash('sha256').update(s).digest('hex');
const hmac = (key: string | Buffer, s: string) => createHmac('sha256', key).update(s).digest();
// Queries must be RFC3986 encoded and sorted before signing (URLSearchParams uses '+' for spaces).
export async function r2Request(c: R2Config, key: string, method: string, query: Record<string, string> = {}, body?: Uint8Array, headers: Record<string, string> = {}, timeout = 45000) {
  const endpoint = new URL(c.endpoint);
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password || !key || key.split('/').some(p => p === '..' || p === '.')) throw Error('Destino de armazenamento inválido.');
  const uri = `/${encode(c.bucket)}/${key.split('/').map(encode).join('/')}`;
  const qs = Object.entries(query).map(([k, v]) => [encode(k), encode(v)]).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(p => p.join('=')).join('&');
  const date = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), scope = `${date.slice(0, 8)}/auto/s3/aws4_request`;
  const signed = { ...headers, host: endpoint.host, 'x-amz-content-sha256': hash(body ?? ''), 'x-amz-date': date };
  const names = Object.keys(signed).sort() as (keyof typeof signed)[];
  const canonical = [method, uri, qs, names.map(n => `${n}:${signed[n].trim()}\n`).join(''), names.join(';'), signed['x-amz-content-sha256']].join('\n');
  const signing = hmac(hmac(hmac(hmac(`AWS4${c.secretAccessKey}`, date.slice(0, 8)), 'auto'), 's3'), 'aws4_request');
  const signature = createHmac('sha256', signing).update(['AWS4-HMAC-SHA256', date, scope, hash(canonical)].join('\n')).digest('hex');
  return fetch(`${endpoint.origin}${uri}${qs ? `?${qs}` : ''}`, { method, headers: { ...signed, Authorization: `AWS4-HMAC-SHA256 Credential=${c.accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}` }, body: body ? new Uint8Array(body) : undefined, redirect: 'error', signal: AbortSignal.timeout(timeout), cache: 'no-store' });
}
function xmlValue(xml: string, tag: string) {
  const value = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1];
  return value?.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
export function multipartEtag(parts: string[]) {
  if (!parts.length || parts.some(p => !/^[a-f0-9]{32}$/.test(p))) throw Error('Recibos de upload inválidos.');
  return `${createHash('md5').update(Buffer.concat(parts.map(p => Buffer.from(p, 'hex')))).digest('hex')}-${parts.length}`;
}
export async function beginR2Multipart(c: R2Config, key: string) {
  const r = await r2Request(c, key, 'POST', { uploads: '' }, undefined, { 'content-type': 'video/mp4' });
  const xml = await r.text(), id = xmlValue(xml, 'UploadId');
  if (!r.ok || !id || id.length > 2048) throw Error('Não foi possível iniciar o upload no armazenamento.');
  return id;
}
export async function putR2Part(c: R2Config, key: string, uploadId: string, part: number, bytes: Buffer) {
  const md5 = createHash('md5').update(bytes).digest();
  const r = await r2Request(c, key, 'PUT', { uploadId, partNumber: String(part) }, bytes, { 'content-md5': md5.toString('base64') });
  const etag = r.headers.get('etag')?.replaceAll('"', '');
  await r.body?.cancel();
  if (!r.ok || etag !== md5.toString('hex')) throw Error('Bloco não confirmado pelo armazenamento. Retome o envio.');
  return etag;
}
export async function completeR2Multipart(c: R2Config, key: string, uploadId: string, parts: string[], size: number) {
  const expected = multipartEtag(parts);
  // A lost Complete response must not initiate a second upload or a second library item.
  const head = await r2Request(c, key, 'HEAD');
  if (head.ok) {
    if (Number(head.headers.get('content-length')) !== size || head.headers.get('etag')?.replaceAll('"', '') !== expected) throw Error('O objeto armazenado não corresponde ao upload.');
    return expected;
  }
  if (head.status !== 404) throw Error('Não foi possível reconciliar o upload.');
  const xml = `<CompleteMultipartUpload>${parts.map((etag, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>"${etag}"</ETag></Part>`).join('')}</CompleteMultipartUpload>`;
  const r = await r2Request(c, key, 'POST', { uploadId }, Buffer.from(xml), { 'content-type': 'application/xml' });
  const result = await r.text();
  if (!r.ok || /<Error[>\s]/.test(result) || xmlValue(result, 'ETag')?.replaceAll('"', '') !== expected) throw Error('Finalização não confirmada. Retome para conferir o arquivo.');
  return expected;
}
export async function removeR2Multipart(c: R2Config, key: string, uploadId: string | null) {
  if (uploadId) {
    const r = await r2Request(c, key, 'DELETE', { uploadId }); await r.body?.cancel();
    if (!r.ok && r.status !== 404) throw Error('Limpeza do upload pendente.');
  }
  const r = await r2Request(c, key, 'DELETE'); await r.body?.cancel();
  if (!r.ok && r.status !== 404) throw Error('Limpeza do arquivo pendente.');
}
