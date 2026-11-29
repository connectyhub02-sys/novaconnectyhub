import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const graph = vi.fn();
vi.mock('@/lib/meta/inbox-content', () => ({ graphId: (v: unknown) => typeof v === 'string' && /^\d+(?:_\d+)?$/.test(v), inboxGraph: (...args: unknown[]) => graph(...args) }));
vi.mock('@/lib/meta/ads-leads-context', () => ({ metaRecord: (v: unknown) => v && typeof v === 'object' && !Array.isArray(v) ? v : {} }));
import { readFacebookVideoWatchMetrics } from '@/lib/meta/video-watch-metrics';
const ctx = { scopes: ['read_insights','pages_manage_engagement'] } as never;
const metric = (name: string, value: unknown) => ({data:[{name,values:[{value}]}]});
beforeEach(() => { graph.mockReset(); });
it('resolves the owned video attachment, requests lifetime metrics and converts milliseconds', async () => {
 graph.mockImplementation(async (_c,_n,id,p) => {
  if(id==='12_34')return {from:{id:'12'},attachments:{data:[{media_type:'video',target:{id:'56'}}]}};
  if(id==='56')return {from:{id:'12'}};
  expect(id).toBe('56/video_insights');expect(p.period).toBe('lifetime');
  return metric(p.metric,p.metric==='post_video_view_time'?2003968:8527);
 });
 expect(await readFacebookVideoWatchMetrics(ctx,'12_34','12')).toEqual({watchSeconds:2003.968,averageWatchSeconds:8.527});
 expect(graph).toHaveBeenCalledTimes(4);
});
it('makes no requests for a foreign post or missing permissions', async () => {
 await readFacebookVideoWatchMetrics(ctx,'99_34','12');await readFacebookVideoWatchMetrics({scopes:[]} as never,'12_34','12');expect(graph).not.toHaveBeenCalled();
});
it.each(['photo','foreign','multiple'])('rejects %s attachments before reading metrics',async kind=>{
 graph.mockResolvedValueOnce({from:{id:'12'},attachments:{data:kind==='multiple'?[{},{}]:[{media_type:kind==='photo'?'photo':'video',target:{id:'56'}}]}}).mockResolvedValueOnce({from:{id:'99'}});
 expect(await readFacebookVideoWatchMetrics(ctx,'12_34','12')).toEqual({watchSeconds:null,averageWatchSeconds:null});
 expect(graph.mock.calls.some(c=>String(c[2]).endsWith('/video_insights'))).toBe(false);
});
it('supports bare video IDs and preserves zero while other metrics are refused',async()=>{
 graph.mockImplementation(async (_c,_n,id,p)=>{if(id==='56')return {from:{id:'12'}};if(p.metric==='total_video_view_total_time')return metric(p.metric,0);throw Error('Unavailable');});
 expect(await readFacebookVideoWatchMetrics(ctx,'56','12')).toEqual({watchSeconds:0,averageWatchSeconds:null});
});
it('keeps empty and malformed metric values unavailable',async()=>{
 graph.mockImplementation(async (_c,_n,id,p)=>id==='56'?{from:{id:'12'}}:metric(p.metric,-1));
 expect(await readFacebookVideoWatchMetrics(ctx,'56','12')).toEqual({watchSeconds:null,averageWatchSeconds:null});
});
