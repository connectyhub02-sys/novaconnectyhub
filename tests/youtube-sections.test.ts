import { expect, it, vi } from 'vitest';
import { inKindFilter, inNetworkFilter, lengthLabel, withLiveCopy, youtubeSection } from '../src/lib/social/content-view';
import { isoSeconds, youtubeShape } from '../src/lib/social/provider-content';
import { republishOptions } from '../src/lib/social/republish-plan';

vi.mock('server-only', () => ({}));
const post = (duration?: number, ratio?: number, timestamp = '2026-01-10T00:00:00Z') => ({ timestamp, media: [{ type: 'video' as const, url: null, thumbnail: null, duration, ratio }] });
it('tells Shorts from the other videos by the rule of YouTube, and says nothing without the data', () => {
  expect(youtubeSection(post(45, 0.563))).toBe('short'); expect(youtubeSection(post(180, 1))).toBe('short');
  expect(youtubeSection(post(181, 0.563))).toBe('video'); expect(youtubeSection(post(45, 1.778))).toBe('video');
  expect(youtubeSection(post(90, 0.563, '2024-10-14T00:00:00Z'))).toBe('video'); expect(youtubeSection(post(50, 0.563, '2024-10-14T00:00:00Z'))).toBe('short');
  expect(youtubeSection(post())).toBeNull(); expect(youtubeSection(post(45))).toBeNull(); expect(youtubeSection({ timestamp: '', media: [] })).toBeNull();
});
it('filters by the side of YouTube and by length', () => {
  expect([null, 'short', 'video'].map(s => inNetworkFilter('youtube:short', ['youtube', 'x'], s as never))).toEqual([false, true, false]);
  expect(inNetworkFilter('youtube', ['youtube'], null)).toBe(true); expect(inNetworkFilter('youtube:video', ['tiktok'], null)).toBe(false); expect(inNetworkFilter('', [], null)).toBe(true);
  expect(inKindFilter('video:long', 'video', 600)).toBe(true); expect(inKindFilter('video:long', 'video', 180)).toBe(false); expect(inKindFilter('video:short', 'video', 180)).toBe(true);
  expect(inKindFilter('video:short', 'video', null)).toBe(false); expect(inKindFilter('video', 'video', null)).toBe(true); expect(inKindFilter('video:long', 'image', 600)).toBe(false);
});
it('reads the length of YouTube and writes it as a clock', () => {
  expect(['PT45S', 'PT3M', 'PT1H2M3S', 'P1DT1S', 'P0D', '', null].map(isoSeconds)).toEqual([45, 180, 3723, 86401, null, null, null]);
  expect([45, 180, 3723].map(lengthLabel)).toEqual(['0:45', '3:00', '1:02:03']);
});
it('keeps the length of the network in a content sent by the panel', () => {
  expect(withLiveCopy({ permalink: null, commentsCount: null, media: [{ type: 'video', url: 'https://a/v.mp4', thumbnail: null }] }, { ...post(45, 0.563), permalink: null, commentsCount: 1 }).media)
    .toEqual([{ type: 'video', url: 'https://a/v.mp4', thumbnail: null, duration: 45, ratio: 0.563 }]);
});
it('says which side of YouTube receives a republished video', () => {
  const place = (width: number, height: number, duration: number) => republishOptions({ media: { kind: 'video', check: { version: 2, duration, width, height, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'a', warnings: [], sizeBytes: 5e6 } as never }, published: [], networks: ['youtube'], facebookVideo: true })[0].place;
  expect(place(1080, 1920, 60)).toBe('YouTube Shorts'); expect(place(1920, 1080, 60)).toBe('YouTube Vídeos'); expect(place(1080, 1920, 200)).toBe('YouTube Vídeos');
});
it('prefers the file the owner sent, and the player answers without it', () => {
  const item = { contentDetails: { duration: 'PT45S' }, player: { embedWidth: '1778', embedHeight: '1000' } }, file = (rotation?: string) => ({ fileDetails: { videoStreams: [{ widthPixels: 1920, heightPixels: 1080, rotation }] } });
  expect(youtubeShape(item)).toEqual({ duration: 45, ratio: 1.778 }); expect(youtubeShape({ contentDetails: item.contentDetails })).toEqual({ duration: 45 }); expect(youtubeShape(item, file())).toEqual({ duration: 45, ratio: 1.778 }); expect(youtubeShape(item, file('clockwise'))).toEqual({ duration: 45, ratio: 0.563 });
  expect(youtubeShape({ ...item, player: { embedWidth: '563', embedHeight: '1000' } })).toEqual({ duration: 45, ratio: 0.563 }); expect(youtubeShape({})).toEqual({});
});
