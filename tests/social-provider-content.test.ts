import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/social/publishers', () => ({ socialToken: vi.fn() }));
import { socialToken } from '@/lib/social/publishers';
import { readProviderContent, readProviderInsights, youtubeAnalyticsScope } from '@/lib/social/provider-content';
const fetcher = vi.fn();
beforeEach(() => { fetcher.mockReset(); vi.stubGlobal('fetch', fetcher); vi.mocked(socialToken).mockResolvedValue({ token: 'fixture', accountId: 'own', connectionId: 'connection', scopes: [] }); });
afterEach(() => vi.unstubAllGlobals());
const response = (body: unknown) => new Response(JSON.stringify(body));
it('isolates advanced report failures and scopes every query to the owned video',async()=>{
 vi.mocked(socialToken).mockResolvedValue({token:'fixture',accountId:'own',connectionId:'connection',scopes:[youtubeAnalyticsScope]});
 fetcher.mockImplementation(async(raw)=>{
  const url=new URL(raw);
  if(url.hostname==='www.googleapis.com')return response({items:[{id:'abcdefghijk',snippet:{channelId:'own',publishedAt:'2026-01-01'},statistics:{viewCount:'100'}}]});
  expect(url.searchParams.get('ids')).toBe('channel==own');expect(url.searchParams.get('filters')).toBe('video==abcdefghijk');
  const d=url.searchParams.get('dimensions');
  if(d==='country')return response({columnHeaders:[{name:'country'},{name:'views'}],rows:[['BR',7]]});
  if(d==='elapsedVideoTimeRatio')return response({columnHeaders:[{name:'elapsedVideoTimeRatio'},{name:'audienceWatchRatio'}],rows:[[0.5,1.2]]});
  if(d==='ageGroup,gender')return response({columnHeaders:[{name:'ageGroup'},{name:'gender'},{name:'viewerPercentage'}],rows:[]});
  return new Response('{}',{status:403});
 });
 const v=(await readProviderInsights({} as never,'org','youtube',['abcdefghijk'],true)).abcdefghijk;
 expect(v.values.views).toBe(100);expect(v.advanced?.countries?.rows).toEqual([{label:'BR',value:7}]);
 expect(v.advanced?.retention?.rows[0].value).toBe(120);expect(v.advanced?.traffic?.status).toBe('unavailable');expect(v.advanced?.demographics?.status).toBe('empty');
});
it('preserves basic counters when the provider omits a usable publication date',async()=>{
 vi.mocked(socialToken).mockResolvedValue({token:'fixture',accountId:'own',connectionId:'connection',scopes:[youtubeAnalyticsScope]});
 fetcher.mockResolvedValue(response({items:[{id:'abcdefghijk',snippet:{channelId:'own'},statistics:{viewCount:'7'}}]}));
 const v=(await readProviderInsights({} as never,'org','youtube',['abcdefghijk'],true)).abcdefghijk;
 expect(v.values.views).toBe(7);expect(fetcher).toHaveBeenCalledOnce();
});
it('never queries TikTok videos without video.list and preserves null counts', async () => {
  expect(await readProviderContent({} as never, 'org', 'tiktok')).toMatchObject({ posts: [], missingPermissions: ['video.list'] });
  const data = await readProviderInsights({} as never, 'org', 'tiktok', ['1']);
  expect(data['1'].values.views).toBeNull(); expect(fetcher).not.toHaveBeenCalled();
});
it('reads all 25 TikTok rows in legal batches and accepts only requested IDs', async () => {
  vi.mocked(socialToken).mockResolvedValue({ token: 'fixture', accountId: 'own', connectionId: 'connection', scopes: ['video.list'] });
  fetcher.mockImplementation(async (_url, init) => {
    const ids = JSON.parse(init.body).filters.video_ids;
    expect(ids.length).toBeLessThanOrEqual(20);
    return response({ error: { code: 'ok' }, data: { videos: [...ids.map((id: string) => ({ id, view_count: 0, like_count: 2, comment_count: 3, share_count: 1 })), { id: '9999', view_count: 9999 }] } });
  });
  const result = await readProviderInsights({} as never, 'org', 'tiktok', Array.from({ length: 25 }, (_, i) => String(i + 1)));
  expect(fetcher).toHaveBeenCalledTimes(2); expect(Object.keys(result)).toHaveLength(25);
  expect(result['25'].values).toMatchObject({ views: 0, interactions: 6, commonInteractions: 5 });
});
it('rejects YouTube statistics for a different channel and does not call Analytics without a grant', async () => {
  fetcher.mockResolvedValue(response({ items: [{ id: 'abcdefghijk', snippet: { channelId: 'other' }, statistics: { viewCount: '100' } }, { id: 'abcdefghijl', snippet: { channelId: 'own' }, statistics: { viewCount: '0', commentCount: '3', likeCount: '2' } }] }));
  const result = await readProviderInsights({} as never, 'org', 'youtube', ['abcdefghijk', 'abcdefghijl'], true);
  expect(result.abcdefghijk.values.views).toBeNull(); expect(result.abcdefghijl.values).toMatchObject({ views: 0, commonInteractions: 5 });
  expect(result.abcdefghijl.missingPermissions).toEqual([youtubeAnalyticsScope]); expect(fetcher).toHaveBeenCalledTimes(1);
});
it('keeps lifetime Data API counts separate from Analytics reporting and converts minutes to seconds', async () => {
  vi.mocked(socialToken).mockResolvedValue({ token: 'fixture', accountId: 'own', connectionId: 'connection', scopes: [youtubeAnalyticsScope] });
  fetcher.mockResolvedValueOnce(response({ items: [{ id: 'abcdefghijk', snippet: { channelId: 'own', publishedAt: '2026-01-01T00:00:00Z' }, statistics: { viewCount: '100' } }] }))
    .mockResolvedValueOnce(response({ columnHeaders: ['views','estimatedMinutesWatched','averageViewDuration','subscribersGained','shares'].map(name => ({name})), rows: [[90, 10, 6, 2, 4]] })).mockResolvedValueOnce(response({ columnHeaders: ['day','views','estimatedMinutesWatched'].map(name => ({name})), rows: [['2026-01-01', 90, 10]] }));
  const value = (await readProviderInsights({} as never, 'org', 'youtube', ['abcdefghijk'], true)).abcdefghijk;
  expect(value.values).toMatchObject({ views: 100, watchSeconds: 600, subscribers: 2 });
  expect(value.rangeMetrics).toContain('shares'); expect(value.series?.[0]).toEqual({ date: '2026-01-01', views: 90, watchSeconds: 600 });
  expect(new URL(fetcher.mock.calls[1][0]).searchParams.get('startDate')).toBe('2025-12-31');
});
it('preserves basic YouTube counts if Analytics is refused', async () => {
  vi.mocked(socialToken).mockResolvedValue({ token: 'fixture', accountId: 'own', connectionId: 'connection', scopes: [youtubeAnalyticsScope] });
  fetcher.mockResolvedValueOnce(response({ items: [{ id: 'abcdefghijk', snippet: { channelId: 'own', publishedAt: '2026-01-01' }, statistics: { viewCount: '100' } }] })).mockResolvedValueOnce(new Response('{}', { status: 403 }));
  const value = (await readProviderInsights({} as never, 'org', 'youtube', ['abcdefghijk'], true)).abcdefghijk;
  expect(value.values.views).toBe(100); expect(value.values.watchSeconds).toBeNull(); expect(value.unavailableReason).toContain('Analytics');
});
it('uses existing youtube.readonly for Analytics, isolates summary failure and still rejects foreign videos', async () => {
  vi.mocked(socialToken).mockResolvedValue({ token: 'fixture', accountId: 'own', connectionId: 'connection', scopes: ['https://www.googleapis.com/auth/youtube.readonly','https://www.googleapis.com/auth/youtube.upload'] });
  fetcher.mockImplementation(async raw => {
    const url = new URL(raw);
    if (url.hostname === 'www.googleapis.com') return response({items: [
      {id:'abcdefghijk',snippet:{channelId:'own',publishedAt:'2026-01-01'},statistics:{viewCount:'7'}},
      {id:'abcdefghijl',snippet:{channelId:'foreign',publishedAt:'2026-01-01'},statistics:{viewCount:'999'}},
    ]});
    expect(url.searchParams.get('ids')).toBe('channel==own');
    expect(url.searchParams.get('filters')).toBe('video==abcdefghijk');
    if (url.searchParams.get('dimensions') === 'day') return response({columnHeaders:[{name:'estimatedMinutesWatched'},{name:'day'},{name:'views'}],rows:[[2,'2026-01-01',7]]});
    return new Response('{}',{status:403});
  });
  const result = await readProviderInsights({} as never,'org','youtube',['abcdefghijk','abcdefghijl'],true);
  expect(result.abcdefghijk.missingPermissions).toEqual([]);
  expect(result.abcdefghijk.youtubeAnalyticsVersion).toBe(1);
  expect(result.abcdefghijk.series).toEqual([{date:'2026-01-01',views:7,watchSeconds:120}]);
  expect(result.abcdefghijk.values.watchSeconds).toBeNull();
  expect(result.abcdefghijl.values.views).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(7);
});
