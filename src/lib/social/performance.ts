import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {insightAuthorization} from './insights-storage';
import {connectedNetworks} from './content-sync';
import {networkDay,shiftDay} from './performance-collect';
import {blockOf,perPostNetworks,performanceMetrics,type NetworkPerformance,type Performance,type PerformanceMetric,type Slot,type TopPost} from './performance-model';
import type {SyncNetwork} from './sync-model';
import {storyPerformance} from './stories';
import {commentPerformance} from './comment-performance';
import {whatsappPostPerformance} from './whatsapp-posts';

type PostRow={external_id:string;title:string;caption:string;posted_at:string;permalink:string|null;media:{thumbnail:string|null;url:string|null;type:string}[];comments_count:number|null;stats:Record<string,number>|null;stats_at:string|null};
type Values=(number|null)[];
const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',weekday:'short',hour:'2-digit',hourCycle:'h23'});
const localDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
const postEngagement=(p:PostRow)=>{const s=p.stats??{};if(count(s.interactions)!==null)return s.interactions;const parts=[s.likes,s.comments,s.shares].map(count);return parts.some(v=>v!==null)?parts.reduce<number>((a,v)=>a+(v??0),0):null};
const postValue:Record<Exclude<PerformanceMetric,'published'>,(p:PostRow)=>number|null>={views:p=>count(p.stats?.views),reach:p=>count(p.stats?.reach),engagement:postEngagement,likes:p=>count(p.stats?.likes),comments:p=>count(p.stats?.comments)??p.comments_count,shares:p=>count(p.stats?.shares)};

async function everyPost(client:SupabaseClient,org:string,network:SyncNetwork,account:string,since:string){
  const all:PostRow[]=[];
  for(let page=0;page<5;page++){
    const found=await client.from('social_remote_posts').select('external_id,title,caption,posted_at,permalink,media,comments_count,stats,stats_at').eq('organization_id',org).eq('network',network).eq('account_id',account).gte('posted_at',since).order('posted_at',{ascending:false}).range(page*1000,page*1000+999);
    if(found.error)throw Error('Não foi possível consultar as publicações.');
    all.push(...(found.data as PostRow[]));if(found.data.length<1000)break;
  }
  return all;
}

/** The first day with anything kept: a publication or a daily number. */
async function firstDay(client:SupabaseClient,org:string,networks:SyncNetwork[]){
  const found=await Promise.all(networks.map(async network=>{
    const {account}=await insightAuthorization(client,org,network),own=(table:string,column:string)=>client.from(table).select(column).eq('organization_id',org).eq('network',network).eq('account_id',account).order(column,{ascending:true}).limit(1).maybeSingle();
    const [post,number]=await Promise.all([own('social_remote_posts','posted_at'),own('social_account_days','day')]);
    if(post.error||number.error)throw Error('Não foi possível consultar os resultados.');
    const posted=(post.data as {posted_at?:string}|null)?.posted_at,day=(number.data as {day?:string}|null)?.day;
    return [posted&&localDay.format(new Date(posted)),day].filter((v):v is string=>Boolean(v));
  }));
  return found.flat().sort()[0]??null;
}
async function everyDay(client:SupabaseClient,org:string,network:SyncNetwork,account:string,start:string,end:string){
  const all:{day:string;metrics:unknown;followers:number|null}[]=[];
  for(;;){
    const found=await client.from('social_account_days').select('day,metrics,followers').eq('organization_id',org).eq('network',network).eq('account_id',account).gte('day',start).lte('day',end).order('day').range(all.length,all.length+999);
    if(found.error)throw Error('Não foi possível consultar os resultados.');
    all.push(...(found.data as typeof all));if(found.data.length<1000)return all;
  }
}

/** Everything the performance screen shows, only from what is stored: opening it asks nothing to the networks. */
export async function socialPerformance(client:SupabaseClient,org:string,period:number,visible:(network:SyncNetwork)=>boolean,now=Date.now()):Promise<Performance>{
  // The current day is still open in every network, so the period ends yesterday.
  const all=period===0,networks=(await connectedNetworks(client,org)).filter(visible),to=shiftDay(networkDay(now),-1);
  const first=all?await firstDay(client,org,networks):null,days=all?Math.max(30,first?Math.round((Date.parse(to)-Date.parse(first))/86_400_000)+1:0):period;
  const start=shiftDay(to,1-days*2),from=shiftDay(to,1-days),length=days*2;
  const position=(day:string)=>Math.round((Date.parse(day)-Date.parse(start))/86_400_000);
  const read=async(network:SyncNetwork):Promise<NetworkPerformance>=>{
    const grant=await insightAuthorization(client,org,network),yearAgo=shiftDay(to,-364),oldest=start<yearAgo?start:yearAgo;
    const [state,rows,posts]=await Promise.all([
      client.from('social_stats_state').select('completed_at,days_at,error,followers,audience,retention,history_done,history_from').eq('organization_id',org).eq('network',network).eq('account_id',grant.account).maybeSingle(),
      everyDay(client,org,network,grant.account,start,shiftDay(to,1)),
      everyPost(client,org,network,grant.account,`${oldest}T00:00:00Z`)]);
    if(state.error)throw Error('Não foi possível consultar os resultados.');
    const empty=():Values=>Array<number|null>(length).fill(null),series=Object.fromEntries(performanceMetrics.map(m=>[m,empty()])) as Record<PerformanceMetric,Values>;
    for(const r of rows){const i=position(r.day);if(i<0||i>=length)continue;for(const m of performanceMetrics){const v=count((r.metrics as Record<string,unknown>)[m]);if(v!==null)series[m][i]=v;}}
    // A daily report shorter than the period would hide the rest of it: then the totals of each publication say more.
    if(perPostNetworks.includes(network))for(const m of performanceMetrics)if(series[m].findIndex(v=>v!==null)>days+2)series[m]=empty();
    const inside=posts.map(p=>({p,i:position(localDay.format(new Date(p.posted_at)))})).filter(x=>x.i>=0&&x.i<length);
    const measured=posts.filter(p=>p.stats&&(all||p.posted_at.slice(0,10)>=yearAgo)),perPost:PerformanceMetric[]=[];
    // From this day on every publication has its totals; before it a zero would be a guess.
    const missing=posts.filter(p=>!p.stats_at).map(p=>position(localDay.format(new Date(p.posted_at)))),floor=network==='x'?position(shiftDay(to,-88)):0;
    const covered=Math.max(floor,...missing.map(i=>i+1),0);
    for(const m of performanceMetrics){
      if(m==='published'){series[m]=Array<number>(length).fill(0);for(const x of inside)series[m][x.i]!++;continue;}
      if(series[m].some(v=>v!==null)||(!perPostNetworks.includes(network)&&network!=='facebook')||!measured.some(p=>postValue[m](p)!==null))continue;
      perPost.push(m);
      for(let i=Math.min(covered,length);i<length;i++)series[m][i]=0;
      for(const x of inside){const v=x.p.stats?postValue[m](x.p):null;if(v!==null)series[m][x.i]=(series[m][x.i]??0)+v;}
    }
    const top:TopPost[]=inside.filter(x=>x.i>=days&&postValue.views(x.p)!==null).map(({p})=>({network,id:p.external_id,title:(p.title||p.caption||'Sem texto').replace(/\s+/g,' ').slice(0,120),date:p.posted_at,permalink:p.permalink,thumb:p.media.find(m=>m.thumbnail)?.thumbnail??p.media.find(m=>m.type==='image')?.url??null,views:postValue.views(p)!,engagement:postEngagement(p)})).sort((a,b)=>b.views-a.views).slice(0,5);
    const slots=new Map<string,Slot>();
    for(const p of measured){const views=postValue.views(p);if(views===null)continue;const parts=Object.fromEntries(local.formatToParts(new Date(p.posted_at)).map(x=>[x.type,x.value])),day=weekday.indexOf(parts.weekday),block=blockOf(Number(parts.hour)),key=`${day}:${block}`,s=slots.get(key)??{weekday:day,block,views:0,posts:0};s.views+=views;s.posts++;slots.set(key,s);}
    const watched=inside.filter(x=>x.i>=days).map(x=>count(x.p.stats?.averageWatchSeconds)).filter((v):v is number=>v!==null&&v>0);
    const totals=rows.filter(r=>r.followers!==null&&r.day>=shiftDay(from,-1)),gains=rows.filter(r=>r.day>=from).map(r=>r.metrics as Record<string,unknown>).filter(m=>count(m.gained)!==null);
    const s=state.data,followers=s?.followers??rows.filter(r=>r.followers!==null).at(-1)?.followers??null;
    return {network,state:!s||(!s.completed_at&&!s.error)?'reading':s.error?'failed':'ready',updatedAt:s?.days_at??s?.completed_at??null,followers:followers===null?null:Number(followers),
      followersChange:gains.length?gains.reduce((a,m)=>a+Number(m.gained)-(count(m.lost)??0),0):totals.length>1&&position(totals[0].day)<=days+2?Number(totals.at(-1)!.followers)-Number(totals[0].followers):null,
      series,perPost,top,slots:[...slots.values()],audience:(s?.audience??{}) as NetworkPerformance['audience'],retention:(s?.retention??[]) as NetworkPerformance['retention'],
      averageWatchSeconds:watched.length?Math.round(watched.reduce((a,v)=>a+v,0)/watched.length*10)/10:null};
  };
  // The other results stay on the screen when only these cannot be read.
  const [results,stories,whatsapp,comments]=await Promise.all([Promise.all(networks.map(read)),storyPerformance(client,org,days,all,now,'publication').catch(()=>undefined),whatsappPostPerformance(client,org,days,all,now).catch(()=>undefined),commentPerformance(client,org,days,all,now).catch(()=>undefined)]);
  return {days,...(all?{all}:{}),from,to,networks:results,...(stories?{stories}:{}),...(whatsapp?{whatsapp}:{}),...(comments?{comments}:{})};
}
