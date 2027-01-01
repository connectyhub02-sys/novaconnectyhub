import { expect, it } from 'vitest';
import { findRepeats, type RepeatedPost } from '../src/lib/social/content-repeats';
import { pagesShown } from '../src/components/connectyhub-os/social-list-pager';
import { contentMatches, plainError } from '../src/lib/social/content-view';
import { ridersByRow } from '../src/lib/social/republish-riders';

const post = (network: string, id: string, day: number, duration: number | null, title = 'Sua marca já aparece nas buscas das IAs', x = {}) => ({ network, id, accountId: 'a', title, caption: '', timestamp: `2026-12-${String(day).padStart(2, '0')}T12:00:00Z`, permalink: null, commentsCount: 0, media: [{ type: 'video', url: null, thumbnail: null, duration }], ...x }) as unknown as RepeatedPost;
const ids = (list: { posts: RepeatedPost[] }[]) => list.map(i => i.posts.map(p => p.id).sort());

it('finds the same video on two networks, sure when the length agrees, and never joins different lengths for sure', () => {
  const r = findRepeats([post('youtube', 'y', 1, 31), post('tiktok', 't', 20, 30)], []);
  expect(ids(r.scattered)).toEqual([['t', 'y']]); expect(r.scattered[0].certain).toBe(true);
  expect(findRepeats([post('youtube', 'y', 1, 31), post('tiktok', 't', 20, 300)], []).scattered.every(s => !s.certain)).toBe(true);
});
it('tells a repetition from another video with the same title', () => {
  expect(ids(findRepeats([post('youtube', 'a', 1, 57), post('youtube', 'b', 7, 57), post('youtube', 'c', 9, 2512)], []).duplicated)).toEqual([['a', 'b']]);
});
it('does not repeat what was refused, grouped or removed', () => {
  const posts = [post('youtube', 'y', 1, 31), post('tiktok', 't', 2, 30)], found = findRepeats(posts, []).scattered[0];
  expect(findRepeats(posts, [], [found.id]).scattered).toEqual([]);
  expect(findRepeats(posts, [{ id: 'g', members: posts.map(p => ({ network: p.network, id: p.id, accountId: 'a' })) }]).scattered).toEqual([]);
  expect(findRepeats([posts[0], { ...posts[1], removed: true }], []).scattered).toEqual([]);
});
it('leaves what did not go out only in its own tab', () => {
  const p = { id: 'p', state: 'approved', scheduled_for: null } as never, d = (...s: string[]) => s.map(status => ({ status })) as never;
  for (const s of [['failed'], ['uncertain'], ['failed', 'cancelled']]) { expect(contentMatches(p, d(...s), 'all', 0)).toBe(false); expect(contentMatches(p, d(...s), 'attention', 0)).toBe(true); }
  expect(contentMatches(p, d('failed', 'published'), 'all', 0)).toBe(true); expect(contentMatches(p, d('cancelled'), 'all', 0)).toBe(true);
  expect(plainError('TikTok: unaudited_client_can_only_post_to_private_accounts.')).toMatch(/ainda não liberou/);
});
it('keeps Stories and Status with the other copies when the original left the screen', () => {
  const gone = { network: 'x', id: '9', accountId: 'a' }, own = (id: string) => ({ id, state: 'approved', scheduled_for: null, created_at: '2026-12-01T00:00:00Z', draft: { origin: [gone] } }), row = (id: string) => ({ key: id, post: own(id), refs: [] });
  const sent = [{ post_id: 's', target: 'instagram_story', status: 'published' }, { post_id: 'w', target: 'whatsapp_status', status: 'published' }] as never, now = Date.parse('2027-01-01');
  expect([...ridersByRow([row('s'), row('w'), { key: 'feed', post: null, refs: [], kin: ['x:a:9'] }] as never, sent, now).into]).toEqual([['s', 'feed'], ['w', 'feed']]);
  expect([...ridersByRow([row('s'), row('w')] as never, sent, now).into]).toEqual([['w', 's']]);
});
it('shows first, last and neighbour pages', () => {
  expect(pagesShown(0, 29)).toEqual([0, 1, null, 28]); expect(pagesShown(14, 29)).toEqual([0, null, 13, 14, 15, null, 28]); expect(pagesShown(2, 4)).toEqual([0, 1, 2, 3]);
});
