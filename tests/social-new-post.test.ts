import { beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ create: vi.fn(), approve: vi.fn(), publish: vi.fn(), wa: vi.fn(), before: vi.fn(), keep: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/meta/organic-publishing', () => ({ createClientMetaOrganicDraft: m.create, approveClientMetaOrganicPost: m.approve, publishClientMetaOrganicPost: m.publish }));
vi.mock('@/lib/social/post-comments', () => ({ keepPostComments: m.keep }));
vi.mock('@/lib/social/republish', () => ({ idFor: (s: string) => s, sameRequest: m.before }));
vi.mock('@/lib/social/whatsapp-post', () => ({ libraryIds: async (_c: unknown, _o: string, urls: string[]) => urls, publishWhatsappPost: m.wa }));
import { newPostIssue, publishNewPost, type NewPost } from '@/lib/social/photo-post';
import { summarizeRoutines, type WhatsappPostRow } from '@/lib/social/whatsapp-posts-model';

const photo = { url: 'https://x.invalid/a.jpg', type: 'image' as const }, base: NewPost = { places: ['instagram', 'facebook', 'instagram_story'], media: [photo, { ...photo, url: 'https://x.invalid/b.jpg' }], text: 'Oferta\nde hoje', when: null, requestId: 'r' };
const send = (p: Partial<NewPost> = {}) => publishNewPost({} as never, 'org', 'user', 'client', { ...base, ...p });
beforeEach(() => { vi.clearAllMocks(); m.before.mockResolvedValue(null); m.create.mockImplementation(async (d: { id: string }) => ({ id: d.id })); m.publish.mockResolvedValue({ status: 'published', lastError: null }); m.wa.mockResolvedValue({ id: 'w' }); });

it('sends one content to every place, each with its own format and result', async () => {
  const r = await send({ whatsapp: { targetIds: ['g'] } });
  expect(m.create.mock.calls.map(c => [c[0].surfaces[0], c[0].format, c[0].media.length])).toEqual([['instagram_feed', 'carousel', 2], ['facebook_page', 'carousel', 2], ['instagram_feed', 'story', 1]]);
  expect(r.map(x => [x.places[0], x.state])).toEqual([['instagram', 'published'], ['facebook', 'published'], ['instagram_story', 'published'], ['whatsapp', 'queued']]);
});
it('one network refusing does not stop the others', async () => {
  m.publish.mockResolvedValueOnce({ status: 'review', lastError: 'Recusada' });
  expect((await send()).map(x => x.state)).toEqual(['failed', 'published', 'published']);
});
it('repeating the same request sends nothing again', async () => {
  m.before.mockResolvedValue('published');
  expect((await send()).every(x => x.state === 'published')).toBe(true); expect(m.create).not.toHaveBeenCalled(); expect(m.publish).not.toHaveBeenCalled();
});
it('scheduling never publishes', async () => {
  expect((await send({ when: '2099-01-01T12:00:00Z' })).map(x => x.state)).toEqual(['scheduled', 'scheduled', 'scheduled']); expect(m.publish).not.toHaveBeenCalled();
});
it('keeps the choice about comments for each network before publishing', async () => {
  await send({ comments: { mode: 'off' } });
  expect(m.keep.mock.calls.some(c => JSON.stringify(c).includes('"mode":"off"'))).toBe(true); expect(m.keep.mock.invocationCallOrder[0]).toBeLessThan(m.publish.mock.invocationCallOrder[0]);
});
it('says what is missing before sending', () => {
  expect(newPostIssue({ places: [], media: [], text: 'a' })).toMatch(/onde publicar/);
  expect(newPostIssue({ places: ['instagram'], media: [], text: 'a' })).toMatch(/foto/);
  expect(newPostIssue({ places: ['facebook'], media: [{ url: 'v', type: 'video' }], text: '' })).toMatch(/aba Vídeo/);
  expect(newPostIssue({ places: ['facebook'], media: [], text: 'a' })).toBeNull();
});
it('tells what each routine brought, stories included, never turning silence into zero', () => {
  const row = (x: Partial<WhatsappPostRow>): WhatsappPostRow => ({ whatsapp_instance_id: 'w', key: 'campaign_1', target_jid: 'g', kind: 'group', origin: 'routine', post_id: null, routine_id: 'a', title: '', place: 'Clientes', published_at: '2026-12-20T10:00:00.000Z', audience: 10, extra: null, options: [], reads: null, views: null, reactions: null, replies: null, clicks: null, clickers: null, answers: null, choices: {}, ...x });
  const r = summarizeRoutines([row({}), row({ key: 'campaign_2', clicks: 4, clickers: 3 }), row({ key: 'poll_3', routine_id: 'b', options: ['Sim', 'Não'], choices: { Sim: 5 }, answers: 5, place: 'VIP', target_jid: 'v' }), row({ key: 'campaign_9', published_at: '2026-01-01T00:00:00.000Z', clicks: 99 })],
    [{ routine_id: 'a', published_at: '2026-12-21T10:00:00.000Z', views: 7 }], { a: { name: 'Ofertas', active: true } }, '2026-12-01T00:00:00.000Z');
  expect(r.map(x => [x.name, x.posts, x.clicks, x.clickers, x.answers, x.seen, x.storyViews, x.bestPlace])).toEqual([['Rotina', 1, null, null, 5, null, null, 'VIP'], ['Ofertas', 2, 4, 3, null, null, 7, 'Clientes']]);
  expect(r[0].options).toEqual([{ label: 'Sim', count: 5 }]);
});
