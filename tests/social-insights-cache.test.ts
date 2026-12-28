import { expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as insightsModel from '@/lib/social/insights-model';
import * as syncModel from '@/lib/social/sync-model';
const { emptyInsightValues } = insightsModel;
const grant = { id: 'connection', selected_account_id: 'channel', updated_at: '2026-11-28T12:00:00Z' };
const insight = { network: 'youtube', id: 'abcdefghijk', accountId: 'channel', fetchedAt: new Date().toISOString(), values: { ...emptyInsightValues(), views: 5 }, missingPermissions: [], period: 'lifetime', youtubeAnalyticsVersion: 1 };
function fixture({ cached = true, grants = [grant, grant, grant], code = '', legacy = false } = {}) {
  const live = vi.fn(async () => ({ abcdefghijk: insight })), rpc = vi.fn(async () => ({ data: 'source', error: null }));
  let reads = 0;
  const cache = cached ? [{ id: 'source', external_id: 'abcdefghijk', insight: structuredClone(insight), detailed: true, collected_at: new Date().toISOString(), connection_id: 'connection', integration_id: null }] : [];
  if (legacy && cache[0]) Reflect.deleteProperty(cache[0].insight, 'youtubeAnalyticsVersion');
  const from = (table: string) => {
    const result = () => table === 'social_connections' ? { data: grants[reads++] ?? null, error: null } : { data: table === 'social_insight_cache' ? cache : [], error: code ? { code } : null };
    const q: Record<string, unknown> = {};
    for (const name of ['select', 'eq', 'in', 'gt', 'order', 'limit']) q[name] = () => q;
    q.single = async () => result(); q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result()).then(resolve); return q;
  };
  const mod = serverModuleHarness<typeof import('@/lib/social/insights-storage')>('src/lib/social/insights-storage.ts', { './insights': { readSocialInsights: live }, './insights-model': insightsModel, './sync-model': syncModel });
  return { live, rpc, get: () => mod.cachedSocialInsights({ from, rpc } as never, 'own', 'youtube', ['abcdefghijk'], true) };
}
it('uses a recent cache without another provider request after checking the current account', async () => {
  const f = fixture(); expect((await f.get()).abcdefghijk.values.views).toBe(5); expect(f.live).not.toHaveBeenCalled();
});
it('refreshes a legacy YouTube cache even when recent, preserving authorization checks', async () => {
  const f = fixture({ legacy: true });
  expect((await f.get()).abcdefghijk.youtubeAnalyticsVersion).toBe(1);
  expect(f.live).toHaveBeenCalledOnce(); expect(f.rpc).toHaveBeenCalledOnce();
});
it('does not return cached metrics if authorization disappears during the request', async () => {
  const f = fixture({ grants: [grant] }); await expect(f.get()).rejects.toThrow('Conecte'); expect(f.live).not.toHaveBeenCalled();
});
it('discards an in-flight provider response when the authorization version changes', async () => {
  const f = fixture({ cached: false, grants: [grant, { ...grant, updated_at: '2026-11-28T12:01:00Z' }] });
  await expect(f.get()).rejects.toThrow('conexão mudou'); expect(f.rpc).not.toHaveBeenCalled();
});
it('permits live-only migration fallback but does not hide an unexpected database failure', async () => {
  const missing = fixture({ cached: false, code: '42P01' }); expect((await missing.get()).abcdefghijk.values.views).toBe(5); expect(missing.rpc).not.toHaveBeenCalled();
  const denied = fixture({ cached: false, code: '42501' }); await expect(denied.get()).rejects.toThrow('métricas armazenadas'); expect(denied.live).not.toHaveBeenCalled();
});
