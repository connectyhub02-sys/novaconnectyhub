import { describe, expect, it, vi, beforeAll } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('../src/lib/social/media', () => ({ socialMedia: vi.fn(), socialVideoBytes: vi.fn() }));
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { videoFrames, sameScene, officialHost } from '../src/lib/social/video-frames';
import { jumpingStamp } from '../src/lib/social/frame-analysis';

const dir = mkdtempSync(join(tmpdir(), 'frames-test-')), check = { duration: 12, width: 360, height: 640 };
const make = (name: string, input: string, filter: string) => { const file = join(dir, name); execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', input, '-vf', filter, '-t', '12', '-c:v', 'libx264', '-crf', '28', '-pix_fmt', 'yuv420p', file]); return readFileSync(file); };
const moving = 'mandelbrot=s=360x640:r=12:end_scale=0.02', other = 'testsrc2=s=360x640:r=12';
// A drawing of a few white bars stands for the logo and the user name.
const mark = (x: number, y: number, when: string) => [[0, 0, 10, 26], [14, 4, 6, 22], [24, 0, 20, 5], [24, 10, 34, 5], [24, 20, 12, 6], [62, 2, 5, 24], [72, 8, 18, 4], [72, 18, 26, 5]]
  .map(([dx, dy, w, h]) => `drawbox=x=${x + dx}:y=${y + dy}:w=${w}:h=${h}:color=white@0.85:t=fill:enable='${when}'`).join(',');
let clean: Buffer, marked: Buffer, fixed: Buffer, different: Buffer;
beforeAll(() => {
  clean = make('clean.mp4', moving, 'null'); different = make('other.mp4', other, 'null');
  marked = make('marked.mp4', moving, `${mark(16, 40, 'lt(t,6)')},${mark(240, 540, 'gte(t,6)')}`);
  fixed = make('fixed.mp4', moving, mark(16, 40, 'gte(t,0)'));
}, 120000);

describe('platform stamp', () => {
  it('finds a stamp that jumps from one corner to the other', async () => { expect(jumpingStamp(await videoFrames(marked, check))).toBe(true); }, 60000);
  it('does not accuse a clean video, a fixed logo of the owner or another scene', async () => {
    for (const bytes of [clean, fixed, different]) expect(jumpingStamp(await videoFrames(bytes, check))).toBe(false);
  }, 90000);
});
describe('same scene', () => {
  it('recognises the cover inside the video, even letterboxed, and refuses another video', async () => {
    const jpg = join(dir, 'cover.jpg'), wide = join(dir, 'wide.jpg');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '5', '-i', join(dir, 'clean.mp4'), '-frames:v', '1', '-q:v', '8', jpg]);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', jpg, '-vf', 'scale=-2:180,pad=320:180:(ow-iw)/2:0', wide]);
    for (const file of [jpg, wide]) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(readFileSync(file)))));
      expect(await sameScene(['https://i.ytimg.com/a.jpg'], await videoFrames(clean, check), check)).toBe(true);
      expect(await sameScene(['https://i.ytimg.com/a.jpg'], await videoFrames(different, check), check)).toBe(false);
    }
  }, 90000);
  it('never opens a cover outside the networks', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f);
    expect(await sameScene(['http://127.0.0.1/x', 'https://evil-fbcdn.net/x', null], [], check)).toBeNull();
    expect(f).not.toHaveBeenCalled(); expect(officialHost('https://user@v.licdn.com/a', ['licdn.com'])).toBeNull();
  });
});
