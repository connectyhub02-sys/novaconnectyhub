import { finiteMetric, type AdvancedReport, type AdvancedReportKey, type MetricSeriesPoint } from './insights-model';

function reportRows(raw: Record<string, unknown>, columns: string[]) {
  const headers = Array.isArray(raw.columnHeaders) ? raw.columnHeaders.map(h => h?.name) : [];
  const positions = columns.map(column => headers.indexOf(column));
  if (positions.some(position => position < 0)) throw Error('Invalid Analytics columns');
  return (Array.isArray(raw.rows) ? raw.rows : []).filter(Array.isArray).map(row => positions.map(position => row[position]));
}
const seconds = (value: unknown) => finiteMetric(value) === null ? null : finiteMetric((value as number) * 60);
export function parseYoutubeSummary(raw: Record<string, unknown>) {
  const row = reportRows(raw, ['estimatedMinutesWatched', 'averageViewDuration', 'subscribersGained', 'shares'])[0] ?? [];
  return { watchSeconds: seconds(row[0]), averageWatchSeconds: finiteMetric(row[1]), subscribers: finiteMetric(row[2]), shares: finiteMetric(row[3]) };
}
export function parseYoutubeDaily(raw: Record<string, unknown>): MetricSeriesPoint[] {
  return reportRows(raw, ['day', 'views', 'estimatedMinutesWatched']).flatMap(([date, views, minutes]) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) return [];
    return [{ date, views: finiteMetric(views), watchSeconds: seconds(minutes) }];
  }).slice(0, 366);
}

export const youtubeReportDefinitions: Record<AdvancedReportKey,{dimensions:string;metrics:string;columns:string[]}> = {
  retention:{dimensions:'elapsedVideoTimeRatio',metrics:'audienceWatchRatio',columns:['elapsedVideoTimeRatio','audienceWatchRatio']},
  traffic:{dimensions:'insightTrafficSourceType',metrics:'views',columns:['insightTrafficSourceType','views']},
  countries:{dimensions:'country',metrics:'views',columns:['country','views']},
  demographics:{dimensions:'ageGroup,gender',metrics:'viewerPercentage',columns:['ageGroup','gender','viewerPercentage']},
};
/** Parse column names instead of assuming provider column order. Never turn suppressed data into zero. */
export function parseYoutubeReport(key:AdvancedReportKey,raw:Record<string,unknown>,since:string,until:string):AdvancedReport {
  const definition=youtubeReportDefinitions[key];
  const headers=Array.isArray(raw.columnHeaders)?raw.columnHeaders.map(h=>h?.name):[];
  const positions=definition.columns.map(c=>headers.indexOf(c));
  if(positions.some(p=>p<0))throw Error('Invalid Analytics columns');
  const rows=(Array.isArray(raw.rows)?raw.rows:[]).filter(Array.isArray).flatMap(row=>{
    const values=positions.map(p=>row[p]);
    const rawValue=values.at(-1),value=typeof rawValue==='number'&&Number.isFinite(rawValue)&&rawValue>=0?rawValue:null;
    if(value===null)return [];
    if(key==='retention'){
      const fraction=values[0]; if(typeof fraction!=='number'||!Number.isFinite(fraction)||fraction<0||fraction>1)return [];
      return [{label:String(Math.round(fraction*10000)/100),value:value*100}];
    }
    if(key==='demographics'&&value>100)return [];
    const labels=values.slice(0,-1);if(labels.some(v=>typeof v!=='string'||!v||v.length>100))return [];
    return [{label:labels.join(' · '),value}];
  }).slice(0,200);
  return {status:rows.length?'available':'empty',since,until,rows};
}
