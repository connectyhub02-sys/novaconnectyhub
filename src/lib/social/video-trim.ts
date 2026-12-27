import 'server-only';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import type { SupabaseClient } from '@supabase/supabase-js';
import { uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { inspectVideoFile, socialMedia } from './media';
import type { Target, VideoCheck } from './publishing-policy';
import { autoAdaptSpec, targetAutoAdaptLimits, type VideoAdaptSpec } from './video-capabilities';
import { isMoment, partCuts, readPauses } from './video-parts';

/** The same cut asked by two places at once is made only once. */
const cutting = new Map<string, Promise<unknown>>();

const execFileAsync = promisify(execFile);

export async function transcodeAdaptedVideoFile(input: {
  inputPath: string;
  outputPath: string;
  startSec: number;
  maxSeconds: number | null;
  maxBytes: number | null;
  sourceDuration: number;
  sourceWidth: number;
  sourceHeight: number;
  audioPresent: boolean;
  bitrateFactor?: number;
}) {
  const {
    inputPath,
    outputPath,
    startSec,
    maxSeconds,
    maxBytes,
    sourceDuration,
    sourceWidth,
    sourceHeight,
    audioPresent,
    bitrateFactor = 0.86,
  } = input;

  const effectiveDuration = Math.max(
    1,
    maxSeconds ? Math.min(maxSeconds, Math.max(1, sourceDuration - startSec)) : Math.max(1, sourceDuration - startSec),
  );

  const args: string[] = ['-v', 'error', '-nostdin', '-y'];
  if (startSec > 0) {
    args.push('-ss', startSec.toFixed(2));
  }
  args.push('-i', inputPath);
  if (maxSeconds !== null) {
    args.push('-t', maxSeconds.toFixed(2));
  }

  args.push('-map', '0:v:0', '-map', '0:a:0?');

  const needsScale = maxBytes !== null && Math.max(sourceWidth, sourceHeight) > 1280;
  if (needsScale) {
    // Preserve exact aspect ratio (including 9:16) with even dimensions for H.264.
    const filter = sourceHeight >= sourceWidth
      ? "scale='trunc(oh*a/2)*2':1280"
      : "scale=1280:'trunc(ow/a/2)*2'";
    args.push('-vf', filter);
  }

  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-threads', '2');

  if (maxBytes !== null) {
    const audioKbps = audioPresent ? 96 : 0;
    const totalBits = Math.floor(maxBytes * 8 * bitrateFactor);
    const totalKbps = Math.floor(totalBits / effectiveDuration / 1000);
    const videoKbps = Math.max(250, Math.min(8000, totalKbps - audioKbps));
    args.push('-b:v', `${videoKbps}k`, '-maxrate', `${Math.round(videoKbps * 1.15)}k`, '-bufsize', `${Math.round(videoKbps * 2)}k`);
  } else {
    args.push('-crf', '22');
  }

  if (audioPresent) {
    args.push('-c:a', 'aac', '-b:a', maxBytes !== null ? '96k' : '128k', '-ac', '2');
  } else {
    args.push('-an');
  }

  args.push('-movflags', '+faststart', outputPath);

  await execFileAsync('ffmpeg', args, { timeout: 300_000, maxBuffer: 2 * 1024 * 1024 });
}

/** Where to cut a long video for a place that takes it in parts. Without a readable sound, the parts are even. */
export async function planVideoCuts(media: Awaited<ReturnType<typeof socialMedia>>, target: Target): Promise<number[]> {
  const limit = targetAutoAdaptLimits(target)?.maxSeconds;
  if (!media.check || !limit) throw new Error('O vídeo exige nova validação técnica.');
  let pauses: number[] = [];
  if (media.check.audioCodec) try {
    const { stderr } = await execFileAsync('ffmpeg', ['-hide_banner', '-nostdin', '-i', media.url, '-vn', '-af', 'silencedetect=noise=-32dB:d=0.25', '-f', 'null', '-'], { timeout: 90_000, maxBuffer: 4 * 1024 * 1024 });
    pauses = readPauses(stderr);
  } catch { /* even parts */ }
  return partCuts(media.check.duration, limit, pauses);
}

export async function ensureAdaptedVideoForDelivery(input: {
  client: SupabaseClient;
  organizationId: string;
  userId: string;
  postId: string;
  target: Target;
  media: Awaited<ReturnType<typeof socialMedia>>;
  facebookFormat?: 'reel' | 'video';
  startSec?: number;
  /** One part of a video that goes whole: from startSec, for these seconds. */
  part?: { number: number; seconds: number };
}): Promise<Awaited<ReturnType<typeof socialMedia>>> {
  const { organizationId, postId, target, media, facebookFormat = 'reel' } = input;
  const base = autoAdaptSpec(media.check, target, facebookFormat);
  if (!base || !media.check) return media;
  // A hair under the limit: the sound of a cut may end some hundredths after the picture.
  const cut = input.part && base.maxSeconds ? { ...base, maxSeconds: Math.min(input.part.seconds, base.maxSeconds - 0.08) } : base;
  // The weight of a short piece, not of the whole file, says whether it has to lose quality.
  const spec = isMoment(target) && cut.needsTrim && cut.maxSeconds && cut.maxBytes ? { ...cut, needsCompress: (media.check.sizeBytes ?? 0) * cut.maxSeconds / media.check.duration > cut.maxBytes } : cut;

  const safeStart = spec.needsTrim
    ? Math.max(0, Math.min(input.part ? input.startSec ?? 0 : Math.round((input.startSec ?? 0) * 10) / 10, Math.max(0, media.check.duration - 3)))
    : 0;
  const adaptKey = createHash('sha256')
    .update(`${media.check.sha256}:${safeStart.toFixed(input.part ? 2 : 1)}:${spec.maxSeconds ?? 'full'}:${spec.needsCompress ? spec.maxBytes : 'any'}`)
    .digest('hex');
  // Whoever asks first makes the file; the others find it ready, or make their own if it failed.
  const turn = `${organizationId}:${postId}:${adaptKey}`;
  while (cutting.has(turn)) await cutting.get(turn)!.catch(() => undefined);
  const making = makeCut({ ...input, facebookFormat }, media.check, spec, safeStart, adaptKey);
  cutting.set(turn, making);
  try { return await making; } finally { cutting.delete(turn); }
}

async function makeCut(input: Parameters<typeof ensureAdaptedVideoForDelivery>[0], check: VideoCheck, spec: VideoAdaptSpec, safeStart: number, adaptKey: string) {
  const { client, organizationId, userId, postId, media } = input;

  // Deduplicate: reuse an identical cut already generated for this post (e.g. WA Status 30s + FB Stories 30s).
  const existing = await client
    .from('content_pipeline_items')
    .select('id, metadata')
    .eq('organization_id', organizationId)
    .eq('scope', 'organization')
    .eq('content_type', 'meta_organic_media')
    .contains('metadata', { social_adapt_key: adaptKey, social_source_post_id: postId })
    .limit(1)
    .maybeSingle();

  if (!existing.error && existing.data?.id && !existing.data.metadata?.storage_removed_at) {
    return socialMedia(client, organizationId, existing.data.id);
  }

  const workDir = await mkdtemp(join(tmpdir(), 'connecty-trim-'));
  const inputPath = join(workDir, 'source.mp4');
  const outputPath = join(workDir, 'adapted.mp4');

  try {
    // Stream source video straight to disk so large (up to 2 GB) videos never spike RAM.
    const response = await fetch(media.url, { redirect: 'error', signal: AbortSignal.timeout(180_000), cache: 'no-store' });
    if (!response.ok || !response.body) {
      throw new Error('Não foi possível ler o vídeo original para gerar o corte automático.');
    }
    await pipeline(
      Readable.fromWeb(response.body as unknown as import('node:stream/web').ReadableStream),
      createWriteStream(inputPath),
    );

    await transcodeAdaptedVideoFile({
      inputPath,
      outputPath,
      startSec: safeStart,
      maxSeconds: spec.needsTrim ? spec.maxSeconds : null,
      maxBytes: spec.needsCompress ? spec.maxBytes : null,
      sourceDuration: check.duration,
      sourceWidth: check.width,
      sourceHeight: check.height,
      audioPresent: Boolean(check.audioCodec),
    });

    let info = await stat(outputPath);
    if (spec.maxBytes && info.size > spec.maxBytes) {
      await transcodeAdaptedVideoFile({
        inputPath,
        outputPath,
        startSec: safeStart,
        maxSeconds: spec.needsTrim ? spec.maxSeconds : null,
        maxBytes: spec.maxBytes,
        sourceDuration: check.duration,
        sourceWidth: check.width,
        sourceHeight: check.height,
        audioPresent: Boolean(check.audioCodec),
        bitrateFactor: 0.65,
      });
      info = await stat(outputPath);
    }

    if (spec.maxBytes && info.size > spec.maxBytes) {
      throw new Error(`Não foi possível reduzir o vídeo abaixo de ${Math.round(spec.maxBytes / 1024 / 1024)} MB para este destino.`);
    }

    const bytes = await readFile(outputPath);
    const outSha256 = createHash('sha256').update(bytes).digest('hex');
    const made = await inspectVideoFile(outputPath, bytes.length, outSha256, 600, true);

    const baseName = media.title.replace(/\.mp4$/i, '').slice(0, 70);
    const suffix = input.part ? `-parte-${input.part.number}` : spec.needsTrim && spec.maxSeconds ? `-${spec.maxSeconds}s` : '-otimizado';
    const uploaded = await uploadClientMetaOrganicMedia({
      client,
      organizationId,
      userId,
      fileName: `${baseName}${suffix}.mp4`,
      contentType: 'video/mp4',
      bytes,
      keepFile: false,
    });

    const row = await client
      .from('content_pipeline_items')
      .select('metadata')
      .eq('organization_id', organizationId)
      .eq('id', uploaded.id)
      .single();
    if (row.error) throw new Error('Corte gerado, mas não foi possível salvar os metadados.');

    const updated = await client
      .from('content_pipeline_items')
      .update({
        metadata: {
          ...row.data.metadata,
          social_video_check: made,
          social_adapt_key: adaptKey,
          social_source_post_id: postId,
          social_adapted_from_media_id: media.id,
          social_hidden_from_library: true,
        },
      })
      .eq('organization_id', organizationId)
      .eq('id', uploaded.id);

    if (updated.error) throw new Error('Não foi possível registrar a versão adaptada do vídeo.');
    return socialMedia(client, organizationId, uploaded.id);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
