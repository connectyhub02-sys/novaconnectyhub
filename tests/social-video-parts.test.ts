import { describe, expect, it } from 'vitest';
import { canSplit, partCuts, partsNeeded, readPauses } from '../src/lib/social/video-parts';
import * as whatsappExtra from '../src/lib/social/whatsapp-extra';
import { parseSocialDraft, type SocialDraft, type VideoCheck } from '../src/lib/social/publishing-policy';
import { republishOptions } from '../src/lib/social/republish-plan';
import { serverModuleHarness } from './helpers/server-module-harness';
const check = (duration: number): VideoCheck => ({ version: 2, duration, width: 1080, height: 1920, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'a'.repeat(64), warnings: [], sizeBytes: 9e6 });

describe('long video in parts', () => {
  it('counts the same parts in the three places, up to three minutes', () => {
    expect([partsNeeded(check(120), 'instagram_story'), partsNeeded(check(120), 'facebook_story'), partsNeeded(check(120), 'whatsapp_status')]).toEqual([4, 4, 4]);
    expect([partsNeeded(check(30), 'facebook_story'), partsNeeded(check(600), 'instagram')]).toEqual([1, 1]);
    expect([canSplit(check(181), 'facebook_story'), canSplit(check(180), 'facebook_story'), canSplit(check(20), 'facebook_story')]).toEqual([false, true, false]);
  });
  it('covers the whole video, never passes the limit and never leaves a crumb', () => {
    for (const limit of [30, 60]) for (let d = limit + 0.5; d < limit * 10; d += 7.3) for (const pauses of [[], Array.from({ length: 400 }, (_, i) => i * 1.7)]) {
      const cuts = partCuts(d, limit, pauses), sizes = cuts.slice(1).map((c, i) => c - cuts[i]);
      expect(cuts[0]).toBe(0); expect(cuts.at(-1)).toBe(d); expect(sizes.length).toBe(Math.ceil(d / limit - 0.005));
      for (const s of sizes) { expect(s).toBeGreaterThanOrEqual(2.98); expect(s).toBeLessThanOrEqual(limit + 0.16); }
    }
  });
  it('cuts at a pause of the speech when there is one', () => {
    expect(readPauses('silence_start: 40.0\nsilence_end: 41.0 | x\nsilence_start: 70\nsilence_end: 71')).toEqual([40.5, 70.5]);
    expect(partCuts(80, 60, [10, 40.5, 70.5])).toEqual([0, 40.5, 80]);
  });
  it('keeps the choice only for Stories and Status of the draft', () => {
    const base = { mediaId: '11111111-1111-4111-8111-111111111111', title: 'Vídeo', caption: '', targets: ['instagram_story', 'instagram'], captions: {}, timezone: 'America/Sao_Paulo' };
    expect(parseSocialDraft({ ...base, parts: ['instagram_story', 'facebook_story'] }).parts).toEqual(['instagram_story']);
    expect(parseSocialDraft(base).parts).toBeUndefined();
    expect(() => parseSocialDraft({ ...base, parts: ['instagram'] })).toThrow('Stories e Status');
  });
  it('offers Stories and Status for videos and photos', () => {
    const networks = ['instagram_story', 'facebook_story', 'whatsapp_status'] as const, ask = (media: Parameters<typeof republishOptions>[0]['media']) => republishOptions({ media, published: ['instagram'], networks, facebookVideo: false });
    expect(ask({ kind: 'video', check: check(120) }).map(o => [o.state, o.parts])).toEqual([['ready', 4], ['ready', 4], ['ready', 4]]);
    expect(ask({ kind: 'video', check: check(400) }).map(o => [o.state, o.parts])).toEqual([['ready', undefined], ['ready', undefined], ['ready', undefined]]);
    expect(ask({ kind: 'video', check: check(400) }).every(o => o.warning && o.note.includes('3 minutos'))).toBe(true);
    const youtube = (duration: number) => republishOptions({ media: { kind: 'video', check: check(duration) }, published: [], networks: ['youtube'], facebookVideo: false })[0];
    expect([youtube(901).warning, youtube(900).warning]).toEqual([true, undefined]);
    expect(ask({ kind: 'image', items: [{ type: 'image' }] }).every(o => o.state === 'ready')).toBe(true);
    expect(ask({ kind: 'carousel', items: [{ type: 'video' }, { type: 'image' }] }).every(o => o.state === 'blocked')).toBe(true);
  });
});

it('sends one part at a time, in order, and stops at the one that failed', async () => {
  const delivery = { id: 'd', organization_id: 'own', post_id: 'post', target: 'facebook_story', progress: {} as Record<string, unknown>, lease_id: 'l', attempts: 1, created_at: new Date().toISOString() };
  const writes: Record<string, unknown>[] = [], cutsAsked: unknown[] = []; let fail = false;
  const client = { rpc: async () => ({ data: [structuredClone(delivery)] }), from: () => { const q = { select: () => q, eq: () => q, update: (v: Record<string, unknown>) => { writes.push(structuredClone(v)); delivery.progress = structuredClone(v.progress) as typeof delivery.progress; return q; }, single: async () => ({ data: { draft: { targets: ['facebook_story'], parts: ['facebook_story'] } as Partial<SocialDraft>, state: 'approved' } }), maybeSingle: async () => ({ data: { id: 'x' } }) }; return q; } };
  class PublishError extends Error {}
  const publishing = serverModuleHarness<typeof import('../src/lib/social/publishing')>('src/lib/social/publishing.ts', {'./post-comments': { keepPostComments: async () => undefined },
    '@/lib/supabase/service': { createServiceClient: () => client }, '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: async () => {} }, '@/lib/billing/publishing-service-access': { assertPublishingContract: async () => {} },
    './publishing-policy': { parseSocialDraft: (x: unknown) => x, videoBlocks: () => [], destinationMediaId: () => 'media' },
    './whatsapp-extra': whatsappExtra, './media': { socialMedia: async () => ({ check: check(75) }), whatsappFiles: async () => [] },
    './video-capabilities': { autoAdaptSpec: () => ({ needsTrim: true }) },
    './video-parts': { canSplit, partsNeeded, maxVideoParts: 10 },
    './video-trim': { planVideoCuts: async () => partCuts(75, 30), ensureAdaptedVideoForDelivery: async (i: { startSec: number; part: { number: number; seconds: number } }) => { cutsAsked.push([i.startSec, i.part.number, i.part.seconds]); return { id: `cut${i.part.number}`, check: check(25) }; } },
    './publishers': { PublishError, advanceSocialDelivery: async () => { if (fail) throw new PublishError('Recusado.'); return { done: true, id: `story${(delivery.progress.parts as { index: number }).index + 1}`, url: null }; } },
  });
  const round = async () => (await publishing.processSocialDeliveries())[0].status;
  expect([await round(), writes.at(-1)?.error_message]).toEqual(['processing', null]);
  fail = true; expect(await round()).toBe('failed');
  expect(writes.at(-1)).toMatchObject({ status: 'failed', error_message: expect.stringContaining('Parte 2 de 3: ') });
  fail = false; expect(await round()).toBe('processing'); expect(await round()).toBe('published');
  // The refused part is taken up again from its own cut; the first one is never sent twice.
  expect(cutsAsked).toEqual([[0, 1, 25], [25, 2, 25], [50, 3, 25]]);
  expect(writes.at(-1)).toMatchObject({ status: 'published', provider_id: 'story1' });
});
