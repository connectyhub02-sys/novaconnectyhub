import {it,expect,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as model from '@/lib/social/insights-model';
function fixture(owner='own'){
 const graph=vi.fn(async(_ctx:unknown,_network:string,_id:string,params:Record<string,string>)=>{
  if(params.fields)return {owner:{id:owner},like_count:4,media_product_type:'REELS'};
  if(params.metric==='reposts')throw Error('Unavailable optional metric');
  const values:Record<string,number>={shares:3,saved:2,ig_reels_video_view_total_time:100000,ig_reels_avg_watch_time:12000,reels_skip_rate:87,facebook_views:60,crossposted_views:160};
  return {data:[{name:params.metric,values:[{value:values[params.metric]}]}]};
 });
 const mod=serverModuleHarness<typeof import('@/lib/social/insights')>('src/lib/social/insights.ts',{
  './insights-model':model,
  '@/lib/meta/inbox-content':{loadInboxContext:async()=>({scopes:[]}),inboxAsset:()=> 'own',readInboxPost:async()=>({commentsCount:2}),inboxGraph:graph},
  '@/lib/meta/content-metrics':{readContentMetrics:async()=>({'123':{views:100,reach:70,interactions:6}}),missingInsightPermissions:()=>[],readInsightValues:(r:{data:{name:string;values:{value:number}[]}[]})=>Object.fromEntries(r.data.map(v=>[v.name,v.values[0].value]))},
  '@/lib/meta/ads-leads-context':{metaRecord:(v:unknown)=>v??{}}
 });return {graph,mod};
}
it('reads Reel skip/crosspost metrics independently, keeps milliseconds correct and missing reposts null',async()=>{
 const f=fixture();const v=(await f.mod.readSocialInsights({} as never,'org','instagram',['123'],true))['123'];
 expect(v.values).toMatchObject({views:100,facebookViews:60,crosspostedViews:160,skipRate:87,reposts:null,watchSeconds:100,averageWatchSeconds:12,commonInteractions:6});
 expect(v.metaAnalyticsVersion).toBe(2);
});
it('does not request optional metrics for a foreign media owner',async()=>{
 const f=fixture('other');const v=(await f.mod.readSocialInsights({} as never,'org','instagram',['123'],true))['123'];
 expect(f.graph).toHaveBeenCalledOnce();expect(v.values.skipRate).toBeNull();expect(v.unavailableReason).toBeTruthy();
});
