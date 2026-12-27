import { beforeEach, expect, it, vi } from 'vitest';
const calls = vi.hoisted(() => ({ created: [] as { surfaces: string[]; format: string; scheduledFor: string }[], approved: [] as string[], refuse: '' }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/client-os/companies', () => ({ managedMetaCompany: async () => ({}) }));
vi.mock('@/lib/social/story-image', () => ({ storyImage: async () => new Uint8Array([1]) }));
vi.mock('@/lib/meta/organic-publishing', () => ({
  loadMetaOrganicCredentials: async () => ({ accessToken: 't', pageId: 'p', instagramBusinessId: null }),
  uploadClientMetaOrganicMedia: async () => ({ storageUrl: 'https://x/story.jpg' }),
  createClientMetaOrganicDraft: async (i: { surfaces: string[]; format: string; scheduledFor: string }) => { if (i.surfaces[0] === calls.refuse) throw Error('Recusado.'); calls.created.push(i); return { id: i.surfaces[0] }; },
  approveClientMetaOrganicPost: async (i: { itemId: string }) => { calls.approved.push(i.itemId); },
}));
import { assertStoryAccounts, parseStoryWords, plainStoryWords, productPhoto, scheduleProductStory } from '@/lib/social/routine-stories';
const product = { id: '1', title: 'Whey', metadata: { price: '99,90', description: 'Ajuda no treino. Mais texto.', media: [{ kind: 'video', storageUrl: 'https://x/v.mp4' }, { kind: 'image', storageUrl: 'https://x/a.jpg' }] } };
const send = (ids: string[]) => scheduleProductStory({} as never, { organizationId: 'o', userId: 'u', product, words: { title: 'Whey', text: '' }, when: '2027-01-01T12:00:00.000Z', places: { instagram: true, facebook: true } }, ids);
beforeEach(() => { calls.created = []; calls.approved = []; calls.refuse = ''; vi.stubGlobal('fetch', async () => new Response(new Uint8Array([1]))); });

it('schedules one Story per place at the chosen time', async () => {
  const ids: string[] = []; await send(ids);
  expect(ids).toEqual(['instagram_feed', 'facebook_page']); expect(calls.approved).toEqual(ids);
  expect(calls.created.every(c => c.format === 'story' && c.scheduledFor === '2027-01-01T12:00:00.000Z')).toBe(true);
});
it.each([['facebook_page', 'instagram_feed'], ['instagram_feed', 'facebook_page']])('keeps the other place, and its id, when %s refuses', async (refuse, kept) => {
  calls.refuse = refuse; const ids: string[] = [];
  await expect(send(ids)).rejects.toThrow('Recusado.'); expect(ids).toEqual([kept]);
});
it('says which account is missing', async () => {
  await expect(assertStoryAccounts({} as never, 'o', { instagram: true, facebook: false })).rejects.toThrow('Instagram');
  await expect(assertStoryAccounts({} as never, 'o', { instagram: false, facebook: true })).resolves.toBeUndefined();
});
it('uses the photo and the own words of the product when the AI does not answer', () => {
  expect(productPhoto(product)).toBe('https://x/a.jpg');
  expect(plainStoryWords(product)).toEqual({ title: 'Whey por R$ 99,90', text: 'Ajuda no treino. Chama no direct!' });
  expect(parseStoryWords('```json\n[{"titulo":"A","frase":"B"}]\n```', 1)).toEqual([{ title: 'A', text: 'B' }]);
  expect(parseStoryWords('nada', 1)).toEqual([]);
});
