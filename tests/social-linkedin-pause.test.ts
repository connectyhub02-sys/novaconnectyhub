import { afterEach, expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as policy from '@/lib/social/publishing-policy';
import * as whatsappExtra from '@/lib/social/whatsapp-extra';
const mediaId = '11111111-1111-4111-8111-111111111111';
const draft = { mediaId, title: 'Vídeo', caption: 'Legenda', targets: ['linkedin'], captions: {}, timezone: 'America/Sao_Paulo' };
function fixture(progress: Record<string, unknown> = {}, state = 'approved') {
  const writes: Record<string, unknown>[] = [], sent = vi.fn(async () => ({ done: true, id: 'urn:li:share:1' })), media = vi.fn(async () => ({ check: { sha256: 'x' } }));
  const delivery = { id: 'd', organization_id: 'own', post_id: 'p', target: 'linkedin', account_id: 'a', progress, lease_id: 'l', attempts: 0, created_at: new Date().toISOString() };
  const from = () => {
    const q = { select: () => q, eq: () => q, update: (v: Record<string, unknown>) => { writes.push(v); return q; }, maybeSingle: async () => ({ data: { id: 'd' }, error: null }),
      single: async () => ({ data: { draft, state, revision: 1, id: 'c', status: 'connected', accounts: [{ id: 'a', name: 'Página' }], selected_account_id: 'a' }, error: null }) }; return q;
  };
  const client = { from, rpc: vi.fn(async () => ({ data: [delivery], error: null })) };
  const mod = serverModuleHarness<typeof import('@/lib/social/publishing')>('src/lib/social/publishing.ts', {'./post-comments': { keepPostComments: async () => undefined },
    '@/lib/supabase/service': { createServiceClient: () => client }, '@/lib/billing/publishing-service-access': { assertPublishingContract: async () => {} },
    './publishing-policy': { ...policy, videoBlocks: () => [], autoAdaptSpec: () => null, canSplit: () => false }, './whatsapp-extra': whatsappExtra,
    './media': { socialMedia: media, checkStoredVideo: vi.fn(), whatsappFiles: vi.fn() },
    './publishers': { PublishError: class extends Error {}, advanceSocialDelivery: sent, socialToken: vi.fn() },
    '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: async () => {} }, '@/lib/billing/contract-access': { assertContractAccess: async () => {} },
    '@/lib/meta/organic-publishing': {}, '@/lib/meta/launch-status': { metaFeatureLaunchPaused: false },
  });
  return { mod, client: client as never, writes, sent, media };
}
afterEach(() => vi.unstubAllEnvs());
it('nothing new goes to LinkedIn before the approval, not even from the pilot company', async () => {
  vi.stubEnv('LINKEDIN_OAUTH_ENABLED', 'false'); vi.stubEnv('LINKEDIN_OAUTH_ORGANIZATIONS', 'own');
  const f = fixture({}, 'draft');
  await expect(f.mod.saveSocialDraft(f.client, 'own', 'u', draft)).rejects.toThrow('fora das postagens');
  await expect(f.mod.reviewSocialDestinations(f.client, 'own', 'p', 'admin')).rejects.toThrow('fora das postagens');
  expect(f.media).not.toHaveBeenCalled();
});
it('what was scheduled leaves the queue without calling the network; what had started goes on', async () => {
  vi.stubEnv('LINKEDIN_OAUTH_ENABLED', 'false');
  const waiting = fixture();
  expect(await waiting.mod.processSocialDeliveries()).toEqual([{ id: 'd', status: 'cancelled' }]);
  expect(waiting.sent).not.toHaveBeenCalled(); expect(waiting.writes.at(-1)).toMatchObject({ status: 'cancelled', lease_id: null });
  const started = fixture({ extended: { phase: 'processing', mediaId: 'urn:li:video:1' } });
  expect(await started.mod.processSocialDeliveries()).toEqual([{ id: 'd', status: 'published' }]);
});
it('TikTok waits for its approval too, while the connection keeps being read', async () => {
  const { socialPostingPause, socialProviderAvailability } = serverModuleHarness<typeof import('@/lib/social/provider-availability')>('src/lib/social/provider-availability.ts');
  vi.stubEnv('TIKTOK_DIRECT_POST_AUDITED', 'false'); vi.stubEnv('TIKTOK_OAUTH_ENABLED', 'true'); vi.stubEnv('TIKTOK_POSTING_ORGANIZATIONS', 'review');
  expect(socialPostingPause('tiktok', 'own')).toContain('TikTok está fora das postagens');
  expect(socialProviderAvailability('tiktok', 'own').enabled).toBe(true);
  expect(socialPostingPause('tiktok', 'review')).toBeNull(); expect(socialPostingPause('instagram', 'own')).toBeNull();
  vi.stubEnv('TIKTOK_DIRECT_POST_AUDITED', 'true'); expect(socialPostingPause('tiktok', 'own')).toBeNull();
});
it('the company of the review still publishes, and the approval opens it to everyone', async () => {
  vi.stubEnv('LINKEDIN_OAUTH_ENABLED', 'false'); vi.stubEnv('LINKEDIN_OAUTH_ORGANIZATIONS', 'own'); vi.stubEnv('LINKEDIN_POSTING_ORGANIZATIONS', 'own');
  expect(await fixture({}, 'draft').mod.reviewSocialDestinations(fixture({}, 'draft').client, 'own', 'p')).toMatchObject([{ target: 'linkedin' }]);
  vi.stubEnv('LINKEDIN_POSTING_ORGANIZATIONS', ''); vi.stubEnv('LINKEDIN_OAUTH_ENABLED', 'true');
  expect(await fixture({}, 'draft').mod.reviewSocialDestinations(fixture({}, 'draft').client, 'customer', 'p')).toMatchObject([{ target: 'linkedin' }]);
});
