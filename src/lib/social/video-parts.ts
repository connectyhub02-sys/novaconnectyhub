import type { Target, VideoCheck } from './publishing-policy';
import { maxSplitSeconds, targetAutoAdaptLimits } from './video-capabilities';

/** Places that are gone in 24 hours. They may receive the same content again, and a long video goes there in parts. */
export const momentTargets = ['instagram_story', 'facebook_story', 'whatsapp_status'] as const satisfies readonly Target[];
export type MomentTarget = typeof momentTargets[number];
export const isMoment = (v: unknown): v is MomentTarget => momentTargets.includes(v as MomentTarget);
export const maxVideoParts = 6;

/** How many parts the whole video needs in this place. 1 when it fits. */
export function partsNeeded(check: Pick<VideoCheck, 'duration'> | null | undefined, target: Target): number {
  const limit = isMoment(target) ? targetAutoAdaptLimits(target)?.maxSeconds : null;
  // The last quarter of a second is the tail of the sound, not one more part.
  return check && limit && check.duration > limit + 0.25 ? Math.ceil(check.duration / limit - 0.005) : 1;
}
/** Only videos up to three minutes go whole; a longer one enters with one excerpt or not at all. */
export const tooLongToSplit = (check: Pick<VideoCheck, 'duration'> | null | undefined) => Boolean(check && check.duration > maxSplitSeconds + 0.25);
export const canSplit = (check: Pick<VideoCheck, 'duration'> | null | undefined, target: Target) => { const n = partsNeeded(check, target); return n > 1 && n <= maxVideoParts && !tooLongToSplit(check); };

/** Where each part starts, plus the end. Prefers a pause of the speech, without ever needing one more part. */
export function partCuts(duration: number, limit: number, pauses: readonly number[] = []): number[] {
  const count = Math.max(1, Math.ceil(duration / limit - 0.005)), cuts = [0];
  for (let i = 1; i < count; i++) {
    const start = cuts[i - 1], left = count - i, even = start + (duration - start) / (left + 1);
    const latest = Math.min(start + limit, duration - 3 * left), earliest = Math.max(start + 3, duration - left * limit);
    const near = pauses.filter(p => p >= earliest && p <= latest).sort((a, b) => Math.abs(a - even) - Math.abs(b - even))[0];
    cuts.push(Math.round(Math.max(Math.min(near ?? even, latest), Math.min(earliest, latest)) * 100) / 100);
  }
  return [...cuts, duration];
}
/** Middle of every silence told by ffmpeg. */
export function readPauses(log: string): number[] {
  const starts = [...log.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map(m => Number(m[1])), ends = [...log.matchAll(/silence_end:\s*([\d.]+)/g)].map(m => Number(m[1]));
  return starts.flatMap((s, i) => Number.isFinite(ends[i]) ? [(Math.max(0, s) + ends[i]) / 2] : []);
}
