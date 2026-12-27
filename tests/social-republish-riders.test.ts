import { expect, it } from 'vitest';
import { ridersByRow } from '../src/lib/social/republish-riders';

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
