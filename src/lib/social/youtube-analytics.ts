import type { AdvancedReport, AdvancedReportKey } from './insights-model';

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
