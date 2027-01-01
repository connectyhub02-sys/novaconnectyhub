import { expect, it } from 'vitest';
import { legacyContent } from '../src/lib/social/content-view';
import { liveMoments } from '../src/lib/social/stories-model';
import { comingFrom, ridersByRow } from '../src/lib/social/republish-riders';

const now = Date.parse('2026-12-27T12:00:00Z'), ig = { network: 'instagram', id: '1', accountId: 'a' };
const post = (id: string, over = {}) => ({ id, revision: 1, state: 'approved', scheduled_for: null, created_at: '2026-12-27T11:55:00Z', draft: { origin: [ig], targets: [] }, ...over }) as never;
const sent = (post_id: string, target: string, status: string) => ({ id: `${post_id}-d`, post_id, target, status }) as never;
const host = { key: 'host', post: null, refs: [{ key: 'instagram:a:1' }] }, own = (p: never) => ({ key: (p as { id: string }).id, post: p, refs: [] });
const run = (posts: never[], deliveries: never[], rows: object[] = [host]) => ridersByRow([...posts.map(own), ...rows] as never, deliveries, now);

it('keeps what is on its way inside the content it came from', () => {
  const r = run([post('p1'), post('p2'), post('p3', { scheduled_for: '2026-12-28T12:00:00Z' })], [sent('p1', 'threads', 'processing'), sent('p2', 'linkedin', 'queued'), sent('p3', 'x', 'queued')]);
  expect([...r.hidden]).toEqual(['p1', 'p2', 'p3']);
  expect(r.riders.get('host')!.map(x => [x.target, x.state])).toEqual([['threads', 'publishing'], ['linkedin', 'publishing'], ['x', 'scheduled']]);
});
it('never hides a failure, a doubt, a draft, or a content whose origin is not on screen', () => {
  for (const status of ['failed', 'uncertain']) expect(run([post('p1')], [sent('p1', 'threads', status)]).hidden.size).toBe(0);
  expect(run([post('p1', { state: 'draft' })], []).hidden.size).toBe(0);
  expect(run([post('p1')], [sent('p1', 'threads', 'processing')], []).hidden.size).toBe(0);
});
it('waits for the group for a while and then respects one undone by hand, except in the channel', () => {
  const old = { created_at: '2026-12-20T12:00:00Z' };
  expect(run([post('p1')], [sent('p1', 'threads', 'published')]).hidden.size).toBe(1);
  expect(run([post('p1', old)], [sent('p1', 'threads', 'published')]).hidden.size).toBe(0);
  expect(run([post('p1', old)], [sent('p1', 'whatsapp_channel', 'published')]).riders.get('host')![0].state).toBe('published');
});
it('tells the window of a content what is on its way, with its time', () => {
  const when = '2026-12-28T12:00:00Z', draft = { state: 'draft', draft: { origin: [ig], targets: ['x'] } };
  const list = comingFrom([ig] as never, ['youtube'], [post('p1', { scheduled_for: when }), post('p2', draft), post('p3'), post('p4'), post('p5')], [sent('p1', 'threads', 'queued'), sent('p3', 'linkedin', 'failed'), sent('p4', 'linkedin', 'processing'), sent('p5', 'youtube', 'failed')], now);
  expect(list.map(c => [c.target, c.state, c.at])).toEqual([['threads', 'scheduled', when], ['x', 'draft', null], ['linkedin', 'publishing', null]]);
  expect(comingFrom([{ ...ig, id: '2' }] as never, [], [post('p1')], [sent('p1', 'threads', 'queued')], now)).toEqual([]);
});
it('keeps the photo Stories of a republished content inside its row, days later and with their numbers', () => {
  const photo = (id: string, surface: string, story: string) => ({ id, status: 'published', title: 'A IA', caption: 'A IA', format: 'story', surfaces: [surface], media: [], lastError: null, scheduledFor: null,
    publishedAt: '2026-12-26T23:00:00Z', createdAt: '2026-12-26T22:54:00Z', origin: [ig], deliveryStatus: [{ surface, phase: 'published', id: story, accountId: 'a' }] }) as never;
  const { posts, deliveries } = legacyContent([photo('s1', 'instagram_feed', '91'), photo('s2', 'facebook_page', '92')]);
  const shown = posts.map(p => ({ key: p.id, post: null, sourcePost: p, refs: [] })), r = ridersByRow([...shown, host] as never, deliveries, now);
  expect([...r.hidden]).toEqual(['meta:s1', 'meta:s2']); expect(r.into.get('meta:s1')).toBe('host');
  expect(r.riders.get('host')!.map(x => [x.target, x.state])).toEqual([['instagram_story', 'published'], ['facebook_story', 'published']]);
  const read = { target: 'instagram_story', post_id: 's1', part: 1, parts: 1, expires_at: '2026-12-27T23:00:00Z', state: 'ready', metrics: { views: 13 } } as never;
  expect(liveMoments(host as never, posts, deliveries, [read], now).map(m => [m.target, m.views])).toEqual([['instagram_story', 13], ['facebook_story', null]]);
  // Without the original on screen they stay visible, never lost: together, in one line.
  expect([...ridersByRow(shown as never, deliveries, now).into]).toEqual([['meta:s2', 'meta:s1']]);
});
