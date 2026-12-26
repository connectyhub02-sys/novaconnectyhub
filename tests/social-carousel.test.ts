import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const m = vi.hoisted(() => ({ json: vi.fn() }));
vi.mock('../src/lib/social/publishers', () => ({ socialToken: async (_c: unknown, _o: string, provider: string) => ({ token: 't', accountId: provider === 'linkedin' ? 'urn:li:organization:9' : '9', scopes: [] }) }));
vi.mock('../src/lib/social/extended-providers', () => ({ extendedJson: m.json, linkedinHeaders: () => ({}) }));
import { extendedContent, readThreadsPost } from '../src/lib/social/extended-content';
import { legacyContent, remoteKind, withLiveCopy } from '../src/lib/social/content-view';
import { groupedPublicationHistory } from '../src/lib/social/content-groups-model';
const client = { from: () => { const q: Record<string, unknown> = {}; for (const k of ['select', 'eq', 'maybeSingle', 'single']) q[k] = () => q; q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: { scopes: [], selected_account_id: '9' }, error: null }).then(ok); return q; } } as never;
beforeEach(() => vi.resetAllMocks());

it('reads every item of a Threads carousel, in order', async () => {
  const post = { id: '5', owner: { id: '9' }, media_type: 'CAROUSEL_ALBUM', children: { data: [{ media_type: 'IMAGE', media_url: 'https://a.cdninstagram.com/1' }, { media_type: 'VIDEO', media_url: 'https://a.cdninstagram.com/2', thumbnail_url: 'https://a.cdninstagram.com/2t' }] } };
  m.json.mockResolvedValue(post);
  expect((await readThreadsPost(client, 'o', '5')).media.map(i => i.type)).toEqual(['image', 'video']);
  m.json.mockResolvedValue({ ...post, owner: { id: '8' } });
  await expect(readThreadsPost(client, 'o', '5')).rejects.toThrow('outra conta');
});
it('puts the X files back in the order of the post and picks the best mp4', async () => {
  m.json.mockResolvedValue({ data: [{ id: '1', text: 'a', author_id: '9', created_at: '2026-12-01T00:00:00Z', attachments: { media_keys: ['b', 'a'] } }, { id: '2', text: 'só texto', author_id: '9', created_at: '2026-12-01T00:00:00Z' }],
    includes: { media: [{ media_key: 'a', type: 'photo', url: 'https://pbs.twimg.com/a.jpg' }, { media_key: 'b', type: 'video', preview_image_url: 'https://pbs.twimg.com/b.jpg', variants: [{ content_type: 'video/mp4', bit_rate: 1, url: 'https://v/low' }, { content_type: 'video/mp4', bit_rate: 9, url: 'https://v/high' }] }] } });
  const { posts } = await extendedContent(client, 'o', 'x');
  expect(posts[0].media).toEqual([{ type: 'video', url: 'https://v/high', thumbnail: 'https://pbs.twimg.com/b.jpg' }, { type: 'image', url: 'https://pbs.twimg.com/a.jpg', thumbnail: null }]);
  expect(posts.map(remoteKind)).toEqual(['carousel', 'text']);
});
it('counts the LinkedIn items even when the pictures cannot be read', async () => {
  const elements = [{ id: 'urn:li:share:1', author: 'urn:li:organization:9', commentary: 'a', createdAt: 1, publishedAt: 1, lifecycleState: 'PUBLISHED', content: { multiImage: { images: [{ id: 'urn:li:image:A' }, { id: 'urn:li:image:B' }] } } }];
  m.json.mockImplementation(async (url: string | URL) => { if (String(url).includes('/images')) return { results: { 'urn:li:image:A': { downloadUrl: 'https://media.licdn.com/A' } } }; return { elements }; });
  expect((await extendedContent(client, 'o', 'linkedin')).posts[0].media).toEqual([{ type: 'image', url: 'https://media.licdn.com/A', thumbnail: null }, { type: 'image', url: null, thumbnail: null }]);
  m.json.mockImplementation(async (url: string | URL) => { if (String(url).includes('/images')) throw Error('403'); return { elements }; });
  expect(remoteKind((await extendedContent(client, 'o', 'linkedin')).posts[0])).toBe('carousel');
});
const meta = (patch: Record<string, unknown> = {}) => ({ id: 'm1', title: 't', caption: 'c', surfaces: ['facebook_page'], status: 'published', scheduledFor: null, publishedAt: '2026-12-01T00:00:00Z', createdAt: null, lastError: null,
  media: [{ type: 'image', url: 'https://s/1' }, { type: 'image', url: 'https://s/2' }], deliveryStatus: [{ surface: 'facebook_page', phase: 'published', id: '7_1', accountId: '7' }], ...patch }) as never;
it('shows a carousel published here inside its group, with the files, link and comments', () => {
  const { posts, deliveries } = legacyContent([meta()]), fb = { network: 'facebook' as const, id: '7_1', accountId: '7' }, ig = { network: 'instagram' as const, id: '1', accountId: '2' };
  const remote = { ...ig, caption: 'c', timestamp: '2026-12-01T00:00:00Z', permalink: null, media: [], commentsCount: 0 };
  const h = groupedPublicationHistory([remote], [{ id: 'g', members: [ig, fb] }], posts, deliveries, [], { selectableReceipts: true });
  expect(h.groups).toHaveLength(1); expect(h.groups[0].groupId).toBe('g'); expect(h.groups[0].posts[1].media).toHaveLength(2);
  expect([...h.hiddenPostIds]).toEqual(['meta:m1']);
  expect(withLiveCopy(h.groups[0].posts[1], { permalink: 'https://f/1', commentsCount: 3, media: [] })).toMatchObject({ permalink: 'https://f/1', commentsCount: 3, media: [{}, {}] });
});
it('hides removed Meta drafts but keeps what was published before being archived', () => {
  expect(legacyContent([meta({ status: 'archived', deliveryStatus: [] })]).posts).toHaveLength(0);
  expect(legacyContent([meta({ status: 'archived' })]).posts).toHaveLength(1);
});
