import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {inboxAsset,inboxGraph,loadInboxContext} from '@/lib/meta/inbox-content';
import {metaRecord} from '@/lib/meta/ads-leads-context';
import {socialToken} from './publishers';
import {extendedJson,linkedinHeaders} from './extended-providers';
import {tiktokAudience,tiktokDays,tiktokFirstDay,tiktokFollowers,tiktokNumbersToken} from '@/lib/tiktok-social/numbers';
import {parseYoutubeReport} from './youtube-analytics';
import type {Share} from './performance-model';
import type {SyncNetwork} from './sync-model';

/** Reads the daily numbers of one profile from its network. Only official readings; nothing is written there. */
export type DayMetrics=Partial<Record<'views'|'reach'|'engagement'|'likes'|'comments'|'shares'|'saves'|'watchSeconds'|'gained'|'lost',number>>;
export type DayRow={day:string;metrics:DayMetrics;followers?:number};
const DAY=86_400_000;
const zone=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
const hour=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',hourCycle:'h23'});
/** Meta and YouTube close their days on the Pacific clock. */
export const networkDay=(time:number)=>zone.format(new Date(time));
export const shiftDay=(day:string,by:number)=>new Date(Date.parse(`${day}T00:00:00Z`)+by*DAY).toISOString().slice(0,10);
export const dayStart=(day:string)=>{for(const h of ['07','08']){const t=Date.parse(`${day}T${h}:00:00Z`);if(Number(hour.format(new Date(t)))===0)return t;}return Date.parse(`${day}T08:00:00Z`)};
const list=(v:unknown)=>Array.isArray(v)?v.map(metaRecord):[];
const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:undefined;
const clean=(m:Record<string,number|undefined>)=>Object.fromEntries(Object.entries(m).filter(([,v])=>v!==undefined)) as DayMetrics;
const both=(...v:(number|undefined)[])=>v.some(x=>x!==undefined)?v.reduce<number>((a,x)=>a+(x??0),0):undefined;
const seconds=(ms:number)=>String(Math.floor(ms/1000));
/** One day alone. Meta also returns the day that ends exactly at `since`, which would count every day twice, so it starts one second later. */
const oneDay=(day:string)=>({since:seconds(dayStart(day)+1000),until:seconds(dayStart(shiftDay(day,1)))});

function totals(data:unknown){return Object.fromEntries(list(metaRecord(data).data).map(r=>[String(r.name),number(metaRecord(r.total_value).value)])) as Record<string,number|undefined>}
/** Values with the end of each day: it belongs to the day that has just finished. */
function daily(data:unknown){
  const out=new Map<string,Record<string,number|undefined>>();
  for(const r of list(metaRecord(data).data))for(const v of list(r.values)){
    const end=Date.parse(String(v.end_time));if(!Number.isFinite(end))continue;
    const day=networkDay(end-3_600_000),row=out.get(day)??{};row[String(r.name)]=number(v.value);out.set(day,row);
  }
  return out;
}
const percent=(rows:Share[])=>{const all=rows.reduce((a,r)=>a+r.value,0);return all?rows.map(r=>({label:r.label,value:Math.round(r.value/all*1000)/10})).sort((a,b)=>b.value-a.value).slice(0,12):[]};
function breakdown(data:unknown):Share[]{
  const total=metaRecord(list(metaRecord(data).data)[0]?.total_value);
  return percent(list(list(total.breakdowns)[0]?.results).flatMap(r=>{const label=Array.isArray(r.dimension_values)?String((r.dimension_values as unknown[])[0]):'',value=number(r.value);return label&&value!==undefined?[{label,value}]:[]}));
}

export type Collector={
  account:string;
  /** Networks that answer one day per question read the past little by little. */
  oneByOne:boolean;floor:string;
  /** false: the network has no daily report for this company. */
  daily?:boolean;
  days:(from:string,to:string)=>Promise<DayRow[]>;followers:()=>Promise<number|undefined>;
  audience:()=>Promise<{age?:Share[];gender?:Share[];country?:Share[]}>;retention:(ids:string[])=>Promise<Share[]>;
};
const none=async()=>undefined,noAudience=async()=>({}),noRetention=async()=>[];
const optional=async<T>(run:()=>Promise<T>,fallback:T)=>{try{return await run()}catch{return fallback}};
const eachDay=(from:string,to:string)=>{const out:string[]=[];for(let d=from;d<=to;d=shiftDay(d,1))out.push(d);return out};
async function inTurns<T,R>(items:T[],size:number,run:(item:T)=>Promise<R>){const out:R[]=[];for(let i=0;i<items.length;i+=size)out.push(...await Promise.all(items.slice(i,i+size).map(run)));return out}

export async function openCollector(client:SupabaseClient,org:string,network:SyncNetwork,today:string):Promise<Collector>{
  const twoYears=shiftDay(today,-729);
  if(network==='instagram'||network==='facebook'){
    const ctx=await loadInboxContext(client,org),account=inboxAsset(ctx,network);
    const read=(path:string,params:Record<string,string>)=>inboxGraph(ctx,network,path,params);
    if(network==='instagram')return {account,oneByOne:true,floor:twoYears,retention:noRetention,
      days:(from,to)=>inTurns(eachDay(from,to),5,async day=>{
        const t=totals(await read(`${account}/insights`,{metric:'views,reach,total_interactions,likes,comments,shares,saves',period:'day',metric_type:'total_value',...oneDay(day)}));
        return {day,metrics:clean({views:t.views,reach:t.reach,engagement:t.total_interactions,likes:t.likes,comments:t.comments,shares:t.shares,saves:t.saves})};
      }),
      followers:async()=>number((await read(account,{fields:'followers_count'})).followers_count),
      // The network only describes the audience of profiles with 100 followers or more.
      audience:async()=>Object.fromEntries(await Promise.all((['age','gender','country'] as const).map(async b=>[b,await optional(async()=>breakdown(await read(`${account}/insights`,{metric:'follower_demographics',period:'lifetime',metric_type:'total_value',breakdown:b})),[] as Share[])])))};
    return {account,oneByOne:false,floor:shiftDay(today,-700),audience:noAudience,retention:noRetention,
      days:async(from,to)=>{
        const rows:DayRow[]=[];
        for(let start=from;start<=to;start=shiftDay(start,89)){
          const end=shiftDay(start,88)<to?shiftDay(start,88):to;
          const found=daily(await read(`${account}/insights`,{metric:'page_media_view,page_total_media_view_unique,page_post_engagements,page_follows',period:'day',since:seconds(dayStart(start)),until:seconds(dayStart(shiftDay(end,1)))}));
          for(const [day,m] of found)if(day>=start&&day<=end)rows.push({day,metrics:clean({views:m.page_media_view,reach:m.page_total_media_view_unique,engagement:m.page_post_engagements}),followers:m.page_follows});
        }
        return rows;
      },
      followers:async()=>number((await read(account,{fields:'followers_count'})).followers_count)};
  }
  const auth=await socialToken(client,org,network),headers={Authorization:`Bearer ${auth.token}`};
  const base={account:auth.accountId,audience:noAudience,retention:noRetention,followers:none};
  if(network==='threads'){
    const root=`https://graph.threads.com/v1.0/${encodeURIComponent(auth.accountId)}/threads_insights`;
    const ask=(q:Record<string,string>)=>extendedJson(`${root}?${new URLSearchParams(q)}`,{headers});
    return {...base,oneByOne:true,floor:twoYears<'2024-06-01'?'2024-06-01':twoYears,
      days:async(from,to)=>{
        const views=daily(await ask({metric:'views',since:seconds(dayStart(from)),until:seconds(dayStart(shiftDay(to,1)))}));
        return inTurns(eachDay(from,to),5,async day=>{
          const t=totals(await ask({metric:'likes,replies,reposts,quotes',...oneDay(day)}));
          const shares=both(t.reposts,t.quotes);
          return {day,metrics:clean({views:views.get(day)?.views,likes:t.likes,comments:t.replies,shares,engagement:both(t.likes,t.replies,shares)})};
        });
      },
      followers:async()=>totals(await ask({metric:'followers_count'})).followers_count};
  }
  if(network==='linkedin'){
    const own={...headers,...linkedinHeaders()},urn=encodeURIComponent(auth.accountId);
    return {...base,oneByOne:false,floor:shiftDay(today,-360),
      days:async(from,to)=>{
        const data=await extendedJson(`https://api.linkedin.com/rest/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${urn}&timeIntervals=(timeRange:(start:${Date.parse(from+'T00:00:00Z')},end:${Date.parse(shiftDay(to,1)+'T00:00:00Z')}),timeGranularityType:DAY)`,{headers:own});
        return list(data.elements).flatMap(e=>{
          const start=number(metaRecord(e.timeRange).start),t=metaRecord(e.totalShareStatistics);if(start===undefined)return [];
          const likes=number(t.likeCount),comments=number(t.commentCount),shares=number(t.shareCount);
          return [{day:new Date(start).toISOString().slice(0,10),metrics:clean({views:number(t.impressionCount),reach:number(t.uniqueImpressionsCount)??number(t.uniqueImpressionsCounts),likes,comments,shares,engagement:both(likes,comments,shares,number(t.clickCount))})}];
        });
      },
      followers:async()=>number((await extendedJson(`https://api.linkedin.com/rest/networkSizes/${urn}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`,{headers:own})).firstDegreeSize)};
  }
  if(network==='youtube'){
    const report=async(params:Record<string,string>)=>extendedJson(`https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ids:`channel==${auth.accountId}`,...params})}`,{headers});
    const year={startDate:shiftDay(today,-365),endDate:today};
    // YouTube keeps the numbers of the channel from the start.
    return {...base,oneByOne:false,floor:'2005-04-23',
      days:async(from,to)=>{
        const names=['day','views','estimatedMinutesWatched','likes','comments','shares','subscribersGained','subscribersLost'];
        const data=await report({startDate:from,endDate:to,dimensions:'day',metrics:names.slice(1).join(','),sort:'day'});
        const order=(Array.isArray(data.columnHeaders)?data.columnHeaders:[]).map((h:{name?:string})=>h?.name),at=names.map(n=>order.indexOf(n));
        if(at.some(i=>i<0))throw Error('Relatório inesperado.');
        const found=new Map<string,number[]>((Array.isArray(data.rows)?data.rows as unknown[]:[]).filter((r):r is unknown[]=>Array.isArray(r)).map(r=>[String(r[at[0]]),at.slice(1).map(i=>number(r[i])??0)]));
        const last=[...found.keys()].sort().at(-1)??'',settled=shiftDay(today,-4);
        // The report leaves out days without movement; the newest ones are only late.
        return eachDay(from,to).filter(d=>found.has(d)||d<=(last>settled?last:settled)).map(day=>{
          const [views,minutes,likes,comments,shares,gained,lost]=found.get(day)??[0,0,0,0,0,0,0];
          return {day,metrics:{views,watchSeconds:minutes*60,likes,comments,shares,gained,lost,engagement:likes+comments+shares}};
        });
      },
      followers:async()=>{const data=await extendedJson('https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true',{headers}),s=metaRecord(list(data.items).find(c=>c.id===auth.accountId)?.statistics);return s.hiddenSubscriberCount===true||s.subscriberCount===undefined?undefined:number(Number(s.subscriberCount))},
      audience:async()=>{
        const people=await optional(async()=>parseYoutubeReport('demographics',await report({...year,dimensions:'ageGroup,gender',metrics:'viewerPercentage'}),year.startDate,year.endDate).rows,[] as Share[]);
        const places=await optional(async()=>parseYoutubeReport('countries',await report({...year,dimensions:'country',metrics:'views',sort:'-views',maxResults:'50'}),year.startDate,year.endDate).rows,[] as Share[]);
        const by=(part:0|1)=>{const m=new Map<string,number>();for(const r of people){const k=r.label.split(' · ')[part];m.set(k,(m.get(k)??0)+r.value)}return percent([...m].map(([label,value])=>({label,value})))};
        return {age:by(0).map(r=>({...r,label:r.label.replace(/^age/,'')})),gender:by(1),country:percent(places)};
      },
      retention:async ids=>{
        const curves=(await Promise.all(ids.slice(0,5).map(id=>optional(async()=>parseYoutubeReport('retention',await report({...year,filters:`video==${id}`,dimensions:'elapsedVideoTimeRatio',metrics:'audienceWatchRatio',sort:'elapsedVideoTimeRatio'}),year.startDate,year.endDate).rows,[] as Share[])))).filter(c=>c.length);
        if(!curves.length)return [];
        return Array.from({length:21},(_,i)=>i*5).map(mark=>({label:String(mark),value:Math.round(curves.reduce((a,c)=>a+c.reduce((x,y)=>Math.abs(Number(y.label)-mark)<Math.abs(Number(x.label)-mark)?y:x).value,0)/curves.length*10)/10}));
      }};
  }
  if(network==='tiktok'){
    const token=await tiktokNumbersToken(client,org,auth.accountId);
    if(token)return {...base,oneByOne:false,floor:tiktokFirstDay(),days:()=>tiktokDays(token),followers:()=>tiktokFollowers(token),audience:()=>tiktokAudience(token)};
  }
  // X, and TikTok without the authorization for numbers, have no daily report: theirs come from the totals of each publication.
  return {...base,daily:false,oneByOne:false,floor:today,days:async()=>[]};
}
