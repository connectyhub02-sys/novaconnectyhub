import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {insightAuthorization} from './insights-storage';
import {readSocialInsights} from './insights';
import {connectedNetworks} from './content-sync';
import {networkDay,openCollector,shiftDay,type DayRow} from './performance-collect';
import {perPostNetworks} from './performance-model';
import {isSyncNetwork,type SyncNetwork} from './sync-model';

/**
 * Keeps the daily numbers of each profile and the totals of its publications. The past arrives in small pieces;
 * after that the recent days are read again once a day, because the networks still correct them.
 */
const DAY=86_400_000,HOUR=3_600_000,PIECE=30,RUN_MS=100_000;
type Grant=Awaited<ReturnType<typeof insightAuthorization>>;
type State={history_from:string|null;history_done:boolean;days_at:string|null;extras_at:string|null;failures:number};
const owner=(org:string,network:SyncNetwork,grant:Grant)=>({organization_id:org,network,account_id:grant.account,connection_id:grant.connection,integration_id:grant.integration});
/** Reading post by post costs many questions in the Meta networks and money in X. */
const batch:Record<SyncNetwork,number>={instagram:8,facebook:8,threads:20,linkedin:20,x:25,youtube:25,tiktok:20};

export async function requestStats(client:SupabaseClient,org:string,wanted?:readonly SyncNetwork[],force=false){
  const networks=(await connectedNetworks(client,org)).filter(n=>!wanted||wanted.includes(n));
  await Promise.all(networks.map(async network=>{
    const grant=await insightAuthorization(client,org,network);
    const made=await client.from('social_stats_state').upsert(owner(org,network,grant),{onConflict:'organization_id,network,account_id',ignoreDuplicates:true});
    if(made.error)throw Error('Não foi possível iniciar a leitura dos resultados.');
    if(force)await client.from('social_stats_state').update({next_at:new Date().toISOString()}).eq('organization_id',org).eq('network',network).eq('account_id',grant.account).gt('next_at',new Date().toISOString());
  }));
  return networks;
}

/** Publications whose totals are missing or old. X is asked only for recent posts and once a day, because each answer is charged. */
async function duePosts(client:SupabaseClient,org:string,network:SyncNetwork,account:string,force:boolean){
  const now=Date.now(),at=(ago:number)=>new Date(now-ago).toISOString(),recent=30*DAY,fresh=force&&network!=='x'?HOUR:20*HOUR;
  const base=()=>client.from('social_remote_posts').select('external_id').eq('organization_id',org).eq('network',network).eq('account_id',account).is('removed_at',null).order('posted_at',{ascending:false}).limit(batch[network]*4);
  const found=await Promise.all([
    base().is('stats_at',null).gte('posted_at',network==='x'?at(90*DAY):'2000-01-01'),
    base().gte('posted_at',at(recent)).lt('stats_at',at(fresh)),
    // What was posted now is what the person is looking at when asking.
    ...(force&&network!=='x'?[base().gte('posted_at',at(2*DAY)).lt('stats_at',at(HOUR/12))]:[]),
    ...(network==='x'?[]:[base().gte('posted_at',at(365*DAY)).lt('stats_at',at(7*DAY)),base().lt('posted_at',at(365*DAY)).lt('stats_at',at(30*DAY))])]);
  if(found.some(f=>f.error))throw Error('Não foi possível consultar as publicações.');
  return [...new Set(found.flatMap(f=>(f.data??[]).map(r=>r.external_id as string)))];
}
async function readPosts(client:SupabaseClient,org:string,network:SyncNetwork,grant:Grant,ids:string[]){
  const found=await readSocialInsights(client,org,network,ids,network==='instagram'||network==='facebook'),at=new Date().toISOString();
  const saved=await Promise.all(ids.map(id=>{
    const v=found[id],values=v&&v.accountId===grant.account?Object.fromEntries(Object.entries(v.values).filter(([,x])=>x!==null)):{};
    // An empty answer keeps what was known and is asked again another day.
    return client.from('social_remote_posts').update(Object.keys(values).length?{stats:{...values,readAt:Date.parse(at)},stats_at:at}:{stats_at:at}).eq('organization_id',org).eq('network',network).eq('account_id',grant.account).eq('external_id',id);
  }));
  if(saved.some(s=>s.error))throw Error('Não foi possível guardar os totais.');
}

export async function syncStats(client:SupabaseClient,org:string,network:SyncNetwork,force=false){
  const grant=await insightAuthorization(client,org,network),lease=randomUUID();
  const claimed=await client.rpc('claim_social_stats',{p_org:org,p_network:network,p_account:grant.account,p_lease:lease});
  if(claimed.error)throw Error('Não foi possível iniciar a leitura.');
  const state=(claimed.data as State[]|null)?.[0];if(!state)return 'busy' as const;
  const save=(values:Record<string,unknown>)=>client.from('social_stats_state').update(values).eq('organization_id',org).eq('network',network).eq('account_id',grant.account).eq('lease_id',lease);
  const started=Date.now(),today=networkDay(started),yesterday=shiftDay(today,-1);
  try{
    await assertOrganicPublishingAccess(client,org);
    const same=async()=>{const g=await insightAuthorization(client,org,network);if(g.account!==grant.account||g.connection!==grant.connection||g.integration!==grant.integration)throw Error('A conta mudou durante a leitura.');};
    const keep=async(rows:DayRow[])=>{
      await same();
      const at=new Date().toISOString(),make=(r:DayRow)=>({...owner(org,network,grant),day:r.day,metrics:r.metrics,collected_at:at});
      const plain=rows.filter(r=>r.followers===undefined).map(make),counted=rows.filter(r=>r.followers!==undefined).map(r=>({...make(r),followers:r.followers}));
      for(const group of [plain,counted])for(let i=0;i<group.length;i+=400){
        const saved=await client.from('social_account_days').upsert(group.slice(i,i+400),{onConflict:'organization_id,network,account_id,day'});
        if(saved.error)throw Error('Não foi possível guardar os números do dia.');
      }
    };
    const source=await openCollector(client,org,network,today);
    if(source.account!==grant.account)throw Error('A conta mudou.');
    let historyDone=state.history_done;
    if(perPostNetworks.includes(network)){historyDone=true;if(!state.history_done)await save({history_done:true});}
    else{
      let floor=source.floor;
      if(source.oneByOne||network==='youtube'){
        // There is nothing to ask before the first publication.
        const first=await client.from('social_remote_posts').select('posted_at').eq('organization_id',org).eq('network',network).eq('account_id',grant.account).order('posted_at',{ascending:true}).limit(1).maybeSingle();
        const from=first.data?shiftDay(networkDay(Date.parse(first.data.posted_at)),-1):shiftDay(today,source.oneByOne?-89:-729);if(from>floor)floor=from;
      }
      const stale=!state.days_at||started-Date.parse(state.days_at)>=(force?HOUR:20*HOUR);
      if(!source.oneByOne){
        // The whole past comes in one reading. YouTube is always read whole: its copy may not get old.
        if(stale||!historyDone){await keep(await source.days(historyDone&&network!=='youtube'?shiftDay(yesterday,-6):floor,yesterday));historyDone=true;await save({history_done:true,history_from:floor,days_at:new Date().toISOString()});}
      }else{
        if(stale){await keep(await source.days(shiftDay(yesterday,-4)>floor?shiftDay(yesterday,-4):floor,yesterday));await save({days_at:new Date().toISOString()});}
        if(!historyDone){
          const to=shiftDay(state.history_from??shiftDay(yesterday,-4),-1),from=shiftDay(to,1-PIECE)>floor?shiftDay(to,1-PIECE):floor;
          if(to>=floor)await keep(await source.days(from,to));
          historyDone=to<floor||from<=floor;
          await save({history_from:to<floor?floor:from,history_done:historyDone});
        }
      }
      if(stale){
        const followers=await source.followers().catch(()=>undefined);
        if(followers!==undefined){
          const saved=await client.from('social_account_days').upsert({...owner(org,network,grant),day:today,followers},{onConflict:'organization_id,network,account_id,day'});
          if(!saved.error)await save({followers});
        }
      }
    }
    let left=await duePosts(client,org,network,grant.account,force);
    while(left.length&&Date.now()-started<RUN_MS*.6){const now=left.slice(0,batch[network]);await readPosts(client,org,network,grant,now);left=left.slice(batch[network]);if(network==='instagram'||network==='facebook')break;}
    if(historyDone&&!left.length&&(!state.extras_at||started-Date.parse(state.extras_at)>=7*DAY)){
      const best=await client.from('social_remote_posts').select('external_id,stats').eq('organization_id',org).eq('network',network).eq('account_id',grant.account).not('stats','is',null).gte('posted_at',new Date(started-365*DAY).toISOString()).limit(1000);
      const ids=(best.data??[]).sort((a,b)=>Number(b.stats?.views??0)-Number(a.stats?.views??0)).slice(0,5).map(r=>r.external_id as string);
      const [audience,retention]=await Promise.all([source.audience().catch(()=>null),source.retention(ids).catch(()=>null)]);
      await save({...(audience?{audience}:{}),...(retention?{retention}:{}),extras_at:new Date().toISOString()});
    }
    const more=!historyDone||left.length>0,done=new Date().toISOString();
    await save({failures:0,error:null,...(more?{}:{completed_at:done}),next_at:more?done:new Date(Date.now()+DAY).toISOString(),lease_id:null,lease_until:null});
    return more?'reading' as const:'done' as const;
  }catch{
    const failures=state.failures+1;
    await save({failures,error:'A última leitura dos resultados não terminou. O painel tenta de novo sozinho.',next_at:new Date(Date.now()+Math.min(DAY,HOUR/4*2**Math.min(failures-1,7))).toISOString(),lease_id:null,lease_until:null});
    return 'failed' as const;
  }
}

/** Background round: profiles already known to the content reading get in line, then the ones whose time has come. */
export async function runDueStats(client:SupabaseClient,limit=6){
  const [known,states]=await Promise.all([client.from('social_sync_state').select('organization_id,network,account_id').limit(5000),client.from('social_stats_state').select('organization_id,network,account_id').limit(5000)]);
  if(known.error||states.error)throw Error('Não foi possível consultar as contas.');
  const have=new Set((states.data??[]).map(s=>`${s.organization_id}:${s.network}:${s.account_id}`));
  const fresh=new Set((known.data??[]).filter(s=>!have.has(`${s.organization_id}:${s.network}:${s.account_id}`)).map(s=>s.organization_id as string));
  for(const org of [...fresh].slice(0,20))await requestStats(client,org).catch(()=>undefined);
  await client.from('social_account_days').delete().in('network',['youtube','tiktok']).lt('collected_at',new Date(Date.now()-29*DAY).toISOString());
  // Totals YouTube and TikTok no longer refresh may not be kept either.
  await client.from('social_remote_posts').update({stats:null,stats_at:null}).in('network',['youtube','tiktok']).lt('stats_at',new Date(Date.now()-29*DAY).toISOString());
  const due=await client.from('social_stats_state').select('organization_id,network').lte('next_at',new Date().toISOString()).or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`).order('next_at').limit(limit);
  if(due.error)throw Error('Não foi possível consultar a fila dos resultados.');
  const results=await Promise.all((due.data??[]).map(async r=>{
    if(!isSyncNetwork(r.network))return 'failed';
    try{return await syncStats(client,r.organization_id,r.network)}
    catch{
      await client.from('social_stats_state').update({next_at:new Date(Date.now()+DAY).toISOString()}).eq('organization_id',r.organization_id).eq('network',r.network).lte('next_at',new Date().toISOString());
      return 'failed';
    }}));
  return {read:results.length,failed:results.filter(r=>r==='failed').length};
}
