import { beforeEach, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ text: vi.fn(), poll: vi.fn(), status: vi.fn(), story: vi.fn(), upload: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/client-os/companies', () => ({ managedMetaCompany: vi.fn() }));
vi.mock('@/lib/meta/organic-publishing', () => ({ uploadClientMetaOrganicMedia: m.upload }));
vi.mock('@/lib/social/routine-stories', () => ({ scheduleProductStory: m.story }));
vi.mock('@/lib/whatsapp/channel-operations', () => ({ queueWhatsappTargetTextCampaign: m.text, queueWhatsappTargetPollCampaign: m.poll, queueWhatsappStatusBroadcast: m.status }));
import { keepRoutineMedia, planRoutinePost } from '@/lib/whatsapp/routine-post';
import { parseRoutinePost, routineExtra } from '@/lib/whatsapp/routine-post-model';

const db = (rows: unknown[], one: unknown = null) => { const q: Record<string, unknown> = {}; for (const k of ['select', 'eq', 'contains', 'limit']) q[k] = () => q; q.in = async () => ({ data: rows, error: null }); q.maybeSingle = async () => ({ data: one, error: null }); return { from: () => q } as never; };
const targets = [{ id: 'g', target_type: 'group' }, { id: 'c', target_type: 'newsletter' }], post = { text: 'Oferta\nboa', mediaUrl: 'https://x.invalid/a.jpg', mediaKind: 'image' as const, button: { label: 'Ver', url: 'https://loja.invalid/x' } };
const routine = { name: 'R', organization_id: 'o', post_status: true, target_ids: ['g', 'c'], status_color: 13, instagram_story: true, source_post: post };
beforeEach(() => { vi.clearAllMocks(); let n = 0; for (const f of [m.text, m.poll, m.status]) f.mockImplementation(async () => ({ id: `i${++n}` })); m.story.mockImplementation(async (_c, _i, ids: string[]) => { ids.push('s'); }); });

it('repeats the post as it is in each place, with the button only where it fits', async () => {
  const ids: string[] = [];
  expect(await planRoutinePost(db(targets), {} as never, routine, ['2099-01-01T12:00:00.000Z'], null, ids)).toBeNull();
  expect(m.text.mock.calls[0][2]).toMatchObject({ targetIds: ['g'], text: 'Oferta\nboa', buttonUrl: 'https://loja.invalid/x', interactiveMode: 'button', mediaUrl: post.mediaUrl });
  expect(m.text.mock.calls[1][2]).toMatchObject({ targetIds: ['c'], text: 'Oferta\nboa\n\nhttps://loja.invalid/x' }); expect(m.text.mock.calls[1][2].interactiveMode).toBeUndefined();
  expect(m.status.mock.calls[0][2]).toMatchObject({ statusType: 'image', mediaUrl: post.mediaUrl }); expect(m.story).toHaveBeenCalledTimes(1); expect(ids).toHaveLength(4);
});
it('one place refusing does not lose the others, and nothing at all is an error', async () => {
  m.status.mockRejectedValue(Error('sem Status')); const ids: string[] = [];
  expect(await planRoutinePost(db(targets), {} as never, routine, ['2099-01-01T12:00:00.000Z'], null, ids)).toContain('sem Status'); expect(ids).toHaveLength(3);
  await expect(planRoutinePost(db([targets[1]]), {} as never, { ...routine, post_status: false, instagram_story: false, source_post: { text: '', poll: { question: 'Q', options: ['a', 'b'], many: false } } }, ['2099-01-01T12:00:00.000Z'], null, [])).rejects.toThrow('não cabe');
});
it('sends a poll after its text, at another moment', async () => {
  await planRoutinePost(db([targets[0]]), {} as never, { ...routine, post_status: false, instagram_story: false, source_post: { text: 'Oi', poll: { question: 'Q', options: ['a', 'b'], many: true } } }, ['2099-01-01T12:00:00.000Z'], null, []);
  expect(m.poll.mock.calls[0][2]).toMatchObject({ scheduledFor: '2099-01-01T12:01:00.000Z', selectableCount: 2 });
});
it('only takes files of the own library and keeps the copy already made', async () => {
  await expect(keepRoutineMedia(db([]), 'o', 'u', { text: 'a', mediaUrl: 'https://evil.invalid/a.jpg' })).rejects.toThrow('biblioteca');
  expect(await keepRoutineMedia(db([]), 'o', 'u', { text: 'b', mediaUrl: post.mediaUrl }, post)).toEqual({ text: 'b', mediaUrl: post.mediaUrl, mediaKind: 'image' }); expect(m.upload).not.toHaveBeenCalled();
});
it('reads what came from the page without trusting it', () => {
  expect(() => parseRoutinePost({ text: ' ' })).toThrow('texto');
  expect(parseRoutinePost({ text: 'a', mediaUrl: 'http://x', button: { label: 'Ver', url: 'javascript:1' }, poll: { question: 'q', options: ['um', 'um'] } })).toEqual({ text: 'a', button: { label: 'Ver' } });
  expect(routineExtra({ kind: 'buttons', buttons: [{ type: 'call', label: 'Ligar', value: '1' }, { type: 'link', label: 'Ver', value: 'https://a.co' }] })).toEqual({ button: { label: 'Ver', url: 'https://a.co' } });
});
