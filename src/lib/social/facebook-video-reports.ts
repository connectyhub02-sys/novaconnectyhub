import { inboxGraph, type InboxContext } from '@/lib/meta/inbox-content';
import { ownedFacebookVideo } from '@/lib/meta/video-watch-metrics';
import { metaRecord } from '@/lib/meta/ads-leads-context';
import type { AdvancedReport, AdvancedReportKey } from './insights-model';

/** Preserve provider segment labels: Reels timestamps and video intervals differ. */
export function facebookReport(data: unknown, metric: string, key: AdvancedReportKey): AdvancedReport {
  const base: AdvancedReport = {status:'empty',since:'',until:'',period:'lifetime',rows:[],...(key==='retention'?{axis:'provider'}:{unit:'views'})};
  const items = metaRecord(data).data;
  const item = Array.isArray(items) ? items.map(metaRecord).find(v=>v.name===metric) : undefined;
  const values = item && Array.isArray(item.values) ? item.values.map(metaRecord) : [];
  const raw = values.length ? values[values.length-1].value : undefined;
  if (!raw || typeof raw!=='object' || Array.isArray(raw)) return base;
  base.rows=Object.entries(raw).filter((entry):entry is [string,number]=>typeof entry[1]==='number'&&Number.isFinite(entry[1])&&entry[1]>=0).map(([label,value])=>({label,value}));
  if(key==='retention')base.rows.sort((a,b)=>a.label.localeCompare(b.label,undefined,{numeric:true}));
  base.status=base.rows.length?'available':'empty';
  return base;
}

export async function readFacebookVideoReports(ctx: InboxContext, postId: string, pageId: string) {
  const reports: Partial<Record<AdvancedReportKey,AdvancedReport>> = {};
  try {
    const videoId=await ownedFacebookVideo(ctx,postId,pageId);
    if(!videoId)return reports;
    const metrics={retention:['post_video_retention_graph','total_video_retention_graph'],demographics:['total_video_views_by_age_bucket_and_gender'],countries:['total_video_views_by_country_id']} as const;
    await Promise.all(Object.entries(metrics).map(async ([name,candidates])=>{
      const key=name as AdvancedReportKey;
      reports[key]={status:'unavailable',since:'',until:'',period:'lifetime',rows:[]};
      for(const metric of candidates){
        try{
          const report=facebookReport(await inboxGraph(ctx,'facebook',`${videoId}/video_insights`,{metric,period:'lifetime'}),metric,key);
          reports[key]=report;
          if(report.status==='available')break;
        }catch{ /* Optional report; preserve counters and other reports. */ }
      }
    }));
  }catch{ /* Ownership or unsupported media: no advanced data. */ }
  return reports;
}
