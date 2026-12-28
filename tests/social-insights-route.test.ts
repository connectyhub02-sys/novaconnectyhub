import { it, expect, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as model from '@/lib/social/insights-model';
import * as policy from '@/lib/social/publishing-policy';
function fixture(denied = false) {
  const access = vi.fn(async (shell: string, org: string) => { if (denied || org !== 'own') throw Error('Acesso negado'); return { client: {}, organizationId: 'own' }; });
  const read = vi.fn(async () => ({ '1': { values: { views: 0 } } })), entitlement = vi.fn();
  const route = serverModuleHarness<typeof import('@/app/api/dashboard/social/insights/route')>('src/app/api/dashboard/social/insights/route.ts', {
    'next/server': { NextResponse }, '@/lib/social/access': { socialAccess: access }, '@/lib/social/insights-storage': { cachedSocialInsights: read },
    '@/lib/social/oauth': { socialFailure: (e: Error) => NextResponse.json({ error: e.message }, { status: 403 }) },
    '@/lib/meta/organic-publishing-access': { assertOrganicPublishingAccess: entitlement }, '@/lib/social/publishing-policy': policy, '@/lib/social/insights-model': model,
  });
  return { access, read, entitlement, route };
}
it.each(['admin', 'client'])('uses tenant authorization and entitlement before insights for %s', async shell => {
  const f = fixture();
  const r = await f.route.GET(new NextRequest(`https://app.test/api/dashboard/social/insights?shell=${shell}&companyId=own&network=instagram&ids=1&detail=1`));
  expect(r.status).toBe(200); expect(r.headers.get('cache-control')).toBe('private, no-store');
  expect(f.access).toHaveBeenCalledWith(shell, 'own', false, 'instagram'); expect(f.entitlement).toHaveBeenCalledWith({}, 'own'); expect(f.read).toHaveBeenCalledWith({}, 'own', 'instagram', ['1'], true, false);
  await f.route.GET(new NextRequest(`https://app.test/api/dashboard/social/insights?shell=${shell}&companyId=own&network=instagram&ids=1&detail=1&fresh=1`));
  expect(f.read).toHaveBeenLastCalledWith({}, 'own', 'instagram', ['1'], true, true);
});
it('never reads provider data for a denied tenant, invalid identifier or oversized detail request', async () => {
  for (const q of ['companyId=foreign&network=instagram&ids=1', 'companyId=own&network=youtube&ids=invalid', 'companyId=own&network=tiktok&ids=1,2,3,4,5&detail=1']) {
    const f = fixture(); expect((await f.route.GET(new NextRequest(`https://app.test/api/dashboard/social/insights?shell=client&${q}`))).status).toBe(403); expect(f.read).not.toHaveBeenCalled();
  }
  const f = fixture(); f.entitlement.mockRejectedValue(Error('Acesso suspenso'));
  expect((await f.route.GET(new NextRequest('https://app.test/api/dashboard/social/insights?shell=client&companyId=own&network=tiktok&ids=1'))).status).toBe(403); expect(f.read).not.toHaveBeenCalled();
});
