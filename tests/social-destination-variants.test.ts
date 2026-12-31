import { afterEach, expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as whatsappExtra from '@/lib/social/whatsapp-extra';
import * as policy from '@/lib/social/publishing-policy';
const original = '11111111-1111-4111-8111-111111111111', cut = '22222222-2222-4222-8222-222222222222';
const draft = { mediaId: original, title: 'Original longo', caption: 'Legenda', targets: ['youtube', 'facebook'], captions: {}, mediaIds: { facebook: cut }, timezone: 'America/Sao_Paulo', youtube: { privacy: 'private', madeForKids: false, synthetic: false } };
const check = { version: 2, width: 1920, height: 1080, duration: 600, fps: 30, videoCodec: 'h264', audioCodec: 'aac', sha256: 'fixture', warnings: [] };
function fixture(raw: unknown = draft) {
  const rpc = vi.fn(async () => ({ error: null }));
  const from = (table: string) => {
    const data = table === 'social_posts' ? { draft: raw, state: 'draft', revision: 1 } : { id: 'connection', status: 'connected', accounts: [{ id: 'channel', name: 'Canal' }], selected_account_id: 'channel' };
    const q = { select: () => q, eq: () => q, single: async () => ({ data, error: null }) }; return q;
  };
  const inspect = vi.fn(async (_client, _org, id) => id === cut ? { ...check, width: 1080, height: 1920, duration: 30 } : check);
  const media = vi.fn(async (_client, org, id) => { if (org !== 'own' || ![original, cut].includes(id)) throw Error('Arquivo de outra empresa'); return {}; });
  const client = { from, rpc };
  const mod = serverModuleHarness<typeof import('@/lib/social/publishing')>('src/lib/social/publishing.ts', {'./post-comments': { keepPostComments: async () => undefined },
    '@/lib/billing/publishing-service-access': {assertPublishingContract:async()=>{}},
    './publishing-policy': policy, './whatsapp-extra': whatsappExtra, './media': { checkStoredVideo: inspect, socialMedia: media, whatsappFiles: vi.fn() },
    './publishers': { socialToken: async () => ({ accountId: 'channel', connectionId: 'connection' }) },
    '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: async () => {} }, '@/lib/billing/contract-access': { assertContractAccess: async () => {} },
    '@/lib/meta/organic-publishing': { loadMetaOrganicCredentials: async () => ({ pageId: 'page' }) }, '@/lib/meta/launch-status': { metaFeatureLaunchPaused: false },
  });
  return { mod, client: client as never, rpc, inspect, media };
}
const reviewed = [{ target: 'youtube', accountId: 'channel', connectionId: 'connection' }, { target: 'facebook', accountId: 'page', connectionId: null }];
afterEach(()=>vi.unstubAllEnvs());
it('blocks X drafts and approval in the customer shell before media access or queue insertion',async()=>{
  vi.stubEnv('X_ADMIN_ORGANIZATION_ID','own');vi.stubEnv('X_OAUTH_ENABLED','true');vi.stubEnv('X_API_CONSUMPTION_ENABLED','true');
  const raw={...draft,targets:['x'],mediaIds:{},caption:'Teste'};
  const f=fixture(raw);
  await expect(f.mod.saveSocialDraft(f.client,'own','actor',raw)).rejects.toThrow('exclusivo');
  await expect(f.mod.approveSocialPost(f.client,'own','actor','post',1,null,[],'client')).rejects.toThrow('exclusivo');
  expect(f.media).not.toHaveBeenCalled();expect(f.rpc).not.toHaveBeenCalled();
  expect(await f.mod.reviewSocialDestinations(f.client,'own','post','admin')).toMatchObject([{target:'x',accountId:'channel'}]);
  await expect(f.mod.reviewSocialDestinations(f.client,'customer','post','admin')).rejects.toThrow('exclusivo');
});
it('approves the horizontal original for YouTube and the vertical cut for Facebook', async () => {
  const f = fixture();
  await f.mod.approveSocialPost(f.client, 'own', 'actor', 'post', 1, null, reviewed);
  expect(f.inspect.mock.calls.map(call => call[2])).toEqual([original, cut]); expect(f.rpc).toHaveBeenCalledOnce();
});
it('does not queue any delivery when a destination receives the incompatible original', async () => {
  const f = fixture({ ...draft, mediaIds: { facebook: original } });
  await expect(f.mod.approveSocialPost(f.client, 'own', 'actor', 'post', 1, null, reviewed)).rejects.toThrow('90 segundos'); expect(f.rpc).not.toHaveBeenCalled();
});
it('validates ownership of every file before saving the draft', async () => {
  const f = fixture();
  await expect(f.mod.saveSocialDraft(f.client, 'own', 'actor', { ...draft, mediaIds: { facebook: '33333333-3333-4333-8333-333333333333' } })).rejects.toThrow('outra empresa');
  expect(f.media.mock.calls.map(call => call[2])).toEqual([original, '33333333-3333-4333-8333-333333333333']); expect(f.rpc).not.toHaveBeenCalled();
});
