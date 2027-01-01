import 'server-only';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import type { SupabaseClient } from '@supabase/supabase-js';
import { maxVideoBytes, socialMedia, socialVideoBytes } from './media';
import { coverInFrames, jumpingStamp, type Gray } from './frame-analysis';

export type BrandCheck = { version: 1; state: 'marked' | 'not_found'; frames: number };
const run = (args: string[], timeout: number) => new Promise<Buffer>((resolve, reject) => execFile('ffmpeg', ['-v', 'error', '-nostdin', '-protocol_whitelist', 'file,pipe', ...args], { timeout, maxBuffer: 16 * 1024 * 1024, encoding: 'buffer' }, (error, out) => error ? reject(error) : resolve(out)));
async function inFolder<T>(work: (folder: string) => Promise<T>) {
  const folder = await mkdtemp(join(tmpdir(), 'connecty-frames-'));
  try { return await work(folder); } finally { await rm(folder, { recursive: true, force: true }); }
}
const sizeFor = (width: number, height: number) => width >= height ? { width: 256, height: Math.max(2, Math.round(256 * height / width)) } : { width: Math.max(2, Math.round(256 * width / height)), height: 256 };

export async function videoFrames(bytes: Buffer, check: { duration: number; width: number; height: number }): Promise<Gray[]> {
  const size = sizeFor(check.width, check.height), wanted = Math.min(60, Math.max(8, Math.ceil(check.duration * 2)));
  return inFolder(async folder => {
    const file = join(folder, 'video.mp4');
    await writeFile(file, bytes);
    const raw = await run(['-threads', '1', '-i', file, '-map', '0:v:0', '-vf', `fps=${(wanted / check.duration).toFixed(4)},scale=${size.width}:${size.height},format=gray`, '-frames:v', String(wanted), '-f', 'rawvideo', '-'], 90000);
    const length = size.width * size.height;
    return Array.from({ length: Math.floor(raw.length / length) }, (_, i) => ({ ...size, data: raw.subarray(i * length, (i + 1) * length) }));
  });
}
/** A cover cut to the shape of the video: YouTube shows vertical videos inside a horizontal picture. */
async function coverPicture(bytes: Buffer, check: { width: number; height: number }): Promise<Gray> {
  const size = sizeFor(check.width, check.height), ratio = (check.width / check.height).toFixed(5);
  return inFolder(async folder => {
    const file = join(folder, 'cover');
    await writeFile(file, bytes);
    const data = await run(['-i', file, '-vf', `crop='min(iw,ih*${ratio})':'min(ih,iw/${ratio})',scale=${size.width}:${size.height},format=gray`, '-frames:v', '1', '-f', 'rawvideo', '-'], 20000);
    if (data.length !== size.width * size.height) throw Error('Capa ilegível.');
    return { ...size, data };
  });
}
const coverHosts = ['fbcdn.net', 'cdninstagram.com', 'fbsbx.com', 'ytimg.com', 'twimg.com', 'licdn.com', 'tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'ibyteimg.com'];
export function officialHost(value: unknown, hosts: readonly string[]): string | null {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.some(h => url.hostname === h || url.hostname.endsWith(`.${h}`)) ? url.href : null;
  } catch { return null; }
}
async function readCover(cover: string | null): Promise<Buffer | null> {
  const url = officialHost(cover, coverHosts); if (!url) return null;
  const response = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  return !response.ok || !bytes.length || bytes.length > 8 * 1024 * 1024 ? null : bytes;
}
/** The first cover good enough to be sent, in the shape of the video. */
export async function coverBytes(covers: (string | null)[], check?: { width: number; height: number }): Promise<Buffer | null> {
  const { default: sharp } = await import('sharp');
  for (const cover of covers) {
    try {
      const bytes = await readCover(cover); if (!bytes) continue;
      const image = sharp(bytes, { limitInputPixels: 40000000 }).rotate(), { info } = await image.clone().toBuffer({ resolveWithObject: true }), ratio = check ? check.width / check.height : info.width / info.height;
      const width = Math.round(Math.min(info.width, info.height * ratio)), height = Math.round(Math.min(info.height, info.width / ratio));
      // A thumbnail would arrive blurred in the group.
      if (Math.min(width, height) < 360) continue;
      return await image.extract({ left: Math.floor((info.width - width) / 2), top: Math.floor((info.height - height) / 2), width, height }).resize(1080, 1920, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
    } catch { /* another cover may still serve */ }
  }
  return null;
}
/** One scene of the video, past the usual fade at the start. */
export async function videoScene(bytes: Buffer, check: { duration: number }): Promise<Buffer> {
  return inFolder(async folder => {
    const file = join(folder, 'video.mp4'); await writeFile(file, bytes);
    return run(['-threads', '1', '-ss', Math.min(1.5, check.duration / 2).toFixed(2), '-i', file, '-map', '0:v:0', '-frames:v', '1', '-q:v', '3', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'], 30000);
  });
}
/** True when a cover of the original post is a scene of this video. Null: no cover could answer. */
export async function sameScene(covers: (string | null)[], frames: Gray[], check: { width: number; height: number }): Promise<boolean | null> {
  let answer: boolean | null = null;
  for (const cover of covers) {
    try {
      const bytes = await readCover(cover);
      if (!bytes) continue;
      const found = coverInFrames(await coverPicture(bytes, check), frames);
      if (found) return true;
      if (found === false) answer = false;
    } catch { /* another cover may still answer */ }
  }
  return answer;
}
/** Looks for a platform stamp once per file; the answer stays with the file in the library. */
export async function brandCheck(client: SupabaseClient, org: string, id: string, known?: Gray[]): Promise<BrandCheck> {
  const media = await socialMedia(client, org, id), saved = media.metadata.social_brand_check as BrandCheck | undefined;
  if (saved?.version === 1) return saved;
  if (!media.check) throw Error('O vídeo exige validação técnica antes da conferência de marca.');
  // Files over 100 MB are read in blocks and stay without the automatic look; the owner's own look is always required.
  const frames = known ?? (media.size > maxVideoBytes ? [] : await videoFrames(await socialVideoBytes(media), media.check));
  const result: BrandCheck = { version: 1, state: jumpingStamp(frames) ? 'marked' : 'not_found', frames: frames.length };
  const update = await client.from('content_pipeline_items').update({ metadata: { ...media.metadata, social_brand_check: result } }).eq('organization_id', org).eq('id', id);
  if (update.error) throw Error('Não foi possível registrar a conferência do vídeo.');
  return result;
}
