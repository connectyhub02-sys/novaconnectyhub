import { it, expect, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/meta/organic-publishing', () => ({}));
vi.mock('@/lib/storage/r2', () => ({}));
import { inspectVideo } from '@/lib/social/media';
it.runIf(process.env.SOCIAL_VIDEO_BINARY_TESTS === 'true')('decodes a real rotated MP4 and rejects a corrupt file before storage', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'connecty-video-test-'));
  try {
    const source = join(directory, 'source.mp4'), rotated = join(directory, 'rotated.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=1920x1080:r=30:d=3', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-shortest', source], { timeout: 30000 });
    execFileSync('ffmpeg', ['-v', 'error', '-display_rotation:v:0', '90', '-i', source, '-c', 'copy', rotated], { timeout: 10000 });
    const bytes = await readFile(rotated), result = await inspectVideo(bytes);
    expect(result).toMatchObject({ version: 2, width: 1080, height: 1920, encodedWidth: 1920, encodedHeight: 1080, videoCodec: 'h264', audioCodec: 'aac', sizeBytes: bytes.length });
    expect(result.duration).toBeGreaterThanOrEqual(3); expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    await expect(inspectVideo(Buffer.from('broken mp4'))).rejects.toThrow();
  } finally { await rm(directory, { recursive: true, force: true }); }
}, 60000);
