import { expect, it, vi } from 'vitest';
import { serverModuleHarness } from './helpers/server-module-harness';
import * as insightsModel from '@/lib/social/insights-model';
import * as syncModel from '@/lib/social/sync-model';
import { facebookAliases, groupedPublicationHistory, listedId, type ContentReference } from '@/lib/social/content-groups-model';
import type { ContentDelivery, ContentPost } from '@/lib/social/content-view';
import type { SocialRemotePost } from '@/lib/social/insights-model';
const MIN = 60_000, ago = (minutes: number) => new Date(Date.now() - minutes * MIN).toISOString();
const values = (views: number | null) => ({ ...insightsModel.emptyInsightValues(), views });
type Setup = { network?: string; read?: number; views?: number; posted?: number; stats?: Record<string, number> | null; live?: () => unknown };
function fixture({ network = 'tiktok', read = 20, views = 0, posted = 60, stats = null, live = () => 2 }: Setup) {
  const grant = { id: 'c', selected_account_id: 'a', updated_at: 'v', metadata: { facebook_page_id: 'a' } }, meta = network === 'facebook', writes: { stats: Record<string, number> }[] = [];
  const answer = vi.fn(async () => { const v = live(); return { '1': { network, id: '1', accountId: 'a', fetchedAt: new Date().toISOString(), values: values(v as number | null), missingPermissions: [], period: 'lifetime', ...(v === null ? { unavailableReason: 'fora' } : {}) } }; });
  const tables: Record<string, unknown> = {
    social_connections: grant, organization_integrations: grant,
    social_insight_cache: [{ id: 's', external_id: '1', detailed: true, collected_at: ago(read), connection_id: meta ? null : 'c', integration_id: meta ? 'c' : null, insight: { network, id: '1', accountId: 'a', fetchedAt: ago(read), values: values(views), missingPermissions: [], period: 'lifetime', metaAnalyticsVersion: 2 } }],
    social_remote_posts: [{ external_id: '1', posted_at: ago(posted), stats }], social_insight_observations: [],
  };
  const from = (table: string) => {
    const result = { data: tables[table], error: null }, q: Record<string, unknown> = { single: async () => result, then: (ok: (v: unknown) => unknown) => Promise.resolve(result).then(ok), update: (v: never) => { writes.push(v); return q; } };
    for (const k of ['select', 'eq', 'in', 'gt', 'order', 'limit', 'match']) q[k] = () => q;
    return q;
  };
  const mod = serverModuleHarness<typeof import('@/lib/social/insights-storage')>('src/lib/social/insights-storage.ts', { './insights': { readSocialInsights: answer }, './insights-model': insightsModel, './sync-model': syncModel, '@/lib/meta/ads-leads-context': { selectedMetaAsset: () => 'a' } });
  return { answer, writes, get: async (asked = false) => (await mod.cachedSocialInsights({ from, rpc: async () => ({ data: 's', error: null }) } as never, 'own', network as never, ['1'], true, asked))['1'] };
}
it('reads a new post again after 15 minutes and an old one after an hour', async () => {
  const fresh = fixture({ read: 10 }); expect((await fresh.get()).values.views).toBe(0); expect(fresh.answer).not.toHaveBeenCalled();
  const due = fixture({ read: 20 }); expect((await due.get()).values.views).toBe(2); expect(due.writes[0].stats).toMatchObject({ views: 2 });
  const old = fixture({ read: 20, posted: 60 * 24 * 9 }); await old.get(); expect(old.answer).not.toHaveBeenCalled();
});
it('Recarregar asks the network, but never twice in five minutes, and never shortens X', async () => {
  const f = fixture({ read: 6 }); expect((await f.get(true)).values.views).toBe(2);
  const soon = fixture({ read: 3 }); await soon.get(true); expect(soon.answer).not.toHaveBeenCalled();
  const x = fixture({ network: 'x', read: 50 }); await x.get(true); expect(x.answer).not.toHaveBeenCalled();
});
it('shows the newest reading, wherever it was made, and ignores an older one or one without its time', async () => {
  const at = Date.now() - 2 * MIN, f = fixture({ read: 10, stats: { views: 8, readAt: at } }), got = await f.get();
  expect([got.values.views, got.fetchedAt]).toEqual([8, new Date(at).toISOString()]); expect(f.answer).not.toHaveBeenCalled();
  expect((await fixture({ read: 10, views: 5, stats: { views: 1, readAt: Date.now() - 30 * MIN } }).get()).values.views).toBe(5);
  expect((await fixture({ read: 10, views: 5, stats: { views: 1 } }).get()).values.views).toBe(5);
});
it('a network that fails or answers nothing keeps the last good number and its time, never a zero', async () => {
  for (const live of [() => { throw Error('fora do ar'); }, () => null]) {
    const got = await fixture({ read: 90, views: 7, live }).get();
    expect(got.values.views).toBe(7); expect(got.refreshError).toContain('últimos números'); expect(Date.now() - Date.parse(got.fetchedAt)).toBeGreaterThan(80 * MIN);
  }
  expect((await fixture({ read: 90, views: 7, live: () => 0 }).get()).values.views).toBe(0);
});
it('an open screen asks again in time and never asks X by itself', () => {
  const now = Date.now(), due = (n: string, posted: number, asked?: number) => syncModel.metricsDue(n as never, ago(posted), asked === undefined ? undefined : now - asked * MIN, now);
  expect([due('tiktok', 60), due('tiktok', 60, 14), due('tiktok', 60, 16), due('tiktok', 9999, 16), due('tiktok', 9999, 61)]).toEqual([true, false, true, false, true]);
  expect([due('x', 60), due('x', 60, 9999)]).toEqual([true, false]);
});

const page = '293615710491088', reel = '2518399435579512', listed = `${page}_122272240616259000`;
const refs = [['youtube', 'VR75M2gjkZI', 'yt'], ['instagram', '18135232753885673', 'ig'], ['threads', '18115267058182046', 'th'], ['tiktok', '7724435900289109249', 'tt'], ['linkedin', 'urn:li:ugcPost:7543394327830585345', 'li'], ['facebook', listed, page]].map(([network, id, accountId]) => ({ network, id, accountId })) as ContentReference[];
const remote = refs.map(r => ({ ...r, caption: '#chatgpt', timestamp: '2026-12-28T19:00:00Z', permalink: r.network === 'facebook' ? `https://www.facebook.com/reel/${reel}/` : null, media: [], commentsCount: 0 })) as SocialRemotePost[];
/** What the screen does: translate the numbers of Facebook, then put the rows together. */
function rows(member: string, delivery: string, posts = remote) {
  const aliases = facebookAliases(posts), own = [{ id: 'p', created_at: '2026-12-28T18:55:00Z', scheduled_for: null, draft: { targets: ['facebook'], captions: {}, caption: 'c', title: 't', mediaId: 'm' } }] as unknown as ContentPost[];
  const sent = [{ id: 'd', post_id: 'p', target: 'facebook', status: 'published', provider_id: listedId(aliases, 'facebook', page, delivery), account_id: page, result_url: null, api_data_deleted_at: null }] as unknown as ContentDelivery[];
  const members = refs.map(r => ({ ...r, id: r.network === 'facebook' ? listedId(aliases, 'facebook', page, member) : r.id }));
  return groupedPublicationHistory(posts.filter(p => p.id !== sent[0].provider_id), [{ id: 'g', members }], own, sent, [], { selectableReceipts: true });
}
it('the Reel and its post are one publication, whichever number the group or the delivery kept', () => {
  for (const [member, delivery] of [[listed, listed], [reel, listed], [listed, reel], [reel, reel]]) {
    const { groups } = rows(member, delivery); expect(groups).toHaveLength(1); expect(groups[0].posts).toHaveLength(6); expect(groups[0].missing).toBeUndefined();
  }
  expect(listedId(facebookAliases(remote), 'facebook', 'other-page', reel)).toBe(reel);
});
it('a post made in the browser and not read yet does not undo the group', () => {
  const { groups } = rows(listed, listed, remote.filter(p => p.network !== 'tiktok'));
  expect(groups).toHaveLength(1); expect(groups[0].posts).toHaveLength(5); expect(groups[0].missing).toEqual([refs[3]]);
});
it('another post with the same caption stays out of the group', () => {
  const { groups } = rows(listed, listed, [...remote, { ...remote[0], id: 'j854tLV3t9A' }]); expect(groups.map(g => g.posts.length)).toEqual([6, 1]);
});
