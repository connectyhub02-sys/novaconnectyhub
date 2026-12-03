import { expect, it } from 'vitest';
import { videoCompatibility, videoOrientation } from '@/lib/social/video-capabilities';
import { displayDimensions } from '@/lib/social/video-inspection';
import { parseSocialDraft, destinationMediaId, type VideoCheck } from '@/lib/social/publishing-policy';
const video: VideoCheck = { version: 2, width: 1080, height: 1920, duration: 90, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'fixture', warnings: [], sizeBytes: 1_000_000 };
it('enforces current Threads, X and LinkedIn boundaries independently',()=>{
 for(const [target,duration,sizeBytes] of [['threads',300,1024**3],['x',1200,2*1024**3],['linkedin',1800,500*1024**2]] as const){
  expect(videoCompatibility({...video,duration,sizeBytes},target).blocks).toEqual([]);
  expect(videoCompatibility({...video,duration:duration+0.1,sizeBytes},target).blocks).toHaveLength(1);
  expect(videoCompatibility({...video,duration,sizeBytes:sizeBytes+1},target).blocks).toHaveLength(1);
 }
 expect(videoCompatibility({...video,duration:0.5},'x').blocks).toEqual([]);
 expect(videoCompatibility({...video,duration:1},'threads').blocks).toEqual([]);
 expect(videoCompatibility({...video,duration:2.99},'linkedin').blocks).toHaveLength(1);
 expect(videoCompatibility({...video,sizeBytes:75*1024-1},'linkedin').blocks).toHaveLength(1);
 expect(videoCompatibility({...video,fps:22},'threads').blocks).toHaveLength(1);
});
it('recognizes rotated and anamorphic videos by display geometry', () => {
  const rotated = displayDimensions({ width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] });
  expect(rotated).toMatchObject({ width: 1080, height: 1920, rotation: 270 });
  expect(videoOrientation(rotated)).toBe('Vertical');
  expect(displayDimensions({ width: 720, height: 576, sample_aspect_ratio: '16:15' })).toMatchObject({ width: 768, height: 576 });
  expect(() => displayDimensions({ width: 100, height: 100, tags: { rotate: '45' } })).toThrow();
});
it('enforces Facebook API boundaries without rejecting that file on other networks', () => {
  expect(videoCompatibility(video, 'facebook').blocks).toEqual([]);
  expect(videoCompatibility({ ...video, duration: 90.01 }, 'facebook').blocks).toHaveLength(1);
  expect(videoCompatibility({ ...video, width: 1920, height: 1080 }, 'facebook').blocks).toHaveLength(1);
  expect(videoCompatibility({ ...video, width: 1920, height: 1080, duration: 600 }, 'instagram').blocks).toEqual([]);
});
it('distinguishes Instagram limits from a recommended vertical crop', () => {
  expect(videoCompatibility({ ...video, duration: 900 }, 'instagram').blocks).toEqual([]);
  expect(videoCompatibility({ ...video, duration: 901, sizeBytes: 301 * 1024 ** 2, videoBitrate: 25_000_001 }, 'instagram').blocks).toHaveLength(3);
  expect(videoCompatibility({ ...video, width: 1920, height: 1080 }, 'instagram').recommendations[0]).toContain('não será recortado');
});
it('uses the current TikTok creator duration instead of a global promise', () => {
  const creator = { max_video_post_duration_sec: 60 } as never;
  expect(videoCompatibility(video, 'tiktok', creator).blocks).toHaveLength(1);
  expect(videoCompatibility({ ...video, duration: 60 }, 'tiktok', creator).blocks).toEqual([]);
  expect(videoCompatibility(video, 'tiktok').recommendations).toHaveLength(1);
});
it('labels possible Shorts by duration and aspect ratio without promising provider classification', () => {
  expect(videoCompatibility({ ...video, duration: 180, height: 1080 }, 'youtube').recommendations[0]).toContain('Provável Short');
  expect(videoCompatibility({ ...video, duration: 181 }, 'youtube').recommendations[0]).toContain('convencional');
});
it('preserves independent destination files and titles in the approved draft', () => {
  const main = '11111111-1111-4111-8111-111111111111', cut = '22222222-2222-4222-8222-222222222222';
  const draft = parseSocialDraft({ mediaId: main, title: 'Longo', caption: 'Legenda', targets: ['youtube', 'instagram'], timezone: 'America/Sao_Paulo', youtube: { privacy: 'private', madeForKids: false, synthetic: false }, mediaIds: { instagram: cut }, titles: { youtube: 'Título específico' } });
  expect(destinationMediaId(draft, 'instagram')).toBe(cut);
  expect(destinationMediaId(draft, 'youtube')).toBe(main);
  expect(draft.titles?.youtube).toBe('Título específico');
  expect(() => parseSocialDraft({ ...draft, mediaIds: { instagram: 'foreign-not-uuid' } })).toThrow();
});
