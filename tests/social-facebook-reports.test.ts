import { beforeEach,expect,it,vi } from 'vitest';
vi.mock('server-only',()=>({}));
const graph=vi.fn();
vi.mock('@/lib/meta/inbox-content',()=>({graphId:(v:unknown)=>typeof v==='string'&&/^\d+(?:_\d+)?$/.test(v),inboxGraph:(...args:unknown[])=>graph(...args)}));
vi.mock('@/lib/meta/ads-leads-context',()=>({metaRecord:(v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}}));
import {facebookReport,readFacebookVideoReports} from '../src/lib/social/facebook-video-reports';
const ctx={scopes:['read_insights','pages_manage_engagement']} as never;
const response=(name:string,value:unknown)=>({data:[{name,values:[{value}]}]});
beforeEach(()=>{graph.mockReset();});
it('preserves segment scale, true zero and repeats; rejects malformed values',()=>{
 const report=facebookReport(response('retention',{'10':115,'2':0,'3':-1,'4':'20','5':null}),'retention','retention');
 expect(report.rows).toEqual([{label:'2',value:0},{label:'10',value:115}]);
 expect(report.axis).toBe('provider');expect(report.period).toBe('lifetime');
 expect(facebookReport(response('retention',null),'retention','retention').status).toBe('empty');
});
it('labels Facebook demographic counts as views, not percentages or unique people',()=>{
 const report=facebookReport(response('audience',{'F.25-34':120}),'audience','demographics');
 expect(report.unit).toBe('views');expect(report.rows[0].value).toBe(120);
});
it('does not query reports without permissions or for another page',async()=>{
 expect(await readFacebookVideoReports(ctx,'99_34','12')).toEqual({});
 expect(await readFacebookVideoReports({scopes:[]} as never,'56','12')).toEqual({});
 expect(graph).not.toHaveBeenCalled();
 graph.mockResolvedValue({from:{id:'99'}});
 expect(await readFacebookVideoReports(ctx,'56','12')).toEqual({});expect(graph).toHaveBeenCalledTimes(1);
});
it('keeps successful reports when optional reports fail and supports conventional video fallback',async()=>{
 graph.mockImplementation(async(_c,_n,id,p)=>{
  if(id==='56')return {from:{id:'12'}};
  if(p.metric==='total_video_retention_graph')return response(p.metric,{'0':100,'1':75});
  if(p.metric==='total_video_views_by_country_id')return response(p.metric,{'BR':25});
  throw Error('Metric unavailable');
 });
 const result=await readFacebookVideoReports(ctx,'56','12');
 expect(result.retention?.status).toBe('available');expect(result.countries?.rows).toEqual([{label:'BR',value:25}]);expect(result.demographics?.status).toBe('unavailable');
});
