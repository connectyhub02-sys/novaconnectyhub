import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {inboxAsset,loadInboxContext,readInboxPosts} from '@/lib/meta/inbox-content';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {selectedMetaAsset} from '@/lib/meta/ads-leads-context';
import {readProviderContent} from './provider-content';
import {insightAuthorization} from './insights-storage';
import {isSocialProvider} from './policy';
import {socialProviderAvailability} from './provider-availability';
import {validSocialId,type SocialRemotePost} from './insights-model';
import {joinPendingOrigins,recentlyRepublished} from './origin-group';
import {isSyncNetwork,syncNetworks,type SyncNetwork,type SyncStatus} from './sync-model';

/**
 * Keeps in the database what each connected profile has published. A new profile has its whole history read; after that
 * it is read once a day and whenever the person asks. Up to WHOLE posts every reading is complete, so what was deleted in the
 * network leaves the list at once; a bigger profile has a short reading a day and a complete one a week.
 */
const DAY=86_400_000,HOUR=3_600_000,WEEK=7*DAY,PAGES_PER_RUN=12,RUN_MS=100_000,MAX_PAGES=600,X_PAGES=40,LISTED=1000,WHOLE=500;
type Grant=Awaited<ReturnType<typeof insightAuthorization>>;
type State={account_id:string;mode:'full'|'recent';cursor:string;scan_started_at:string|null;pages:number;completed_at:string|null;full_at:string|null;next_at:string;failures:number;error:string|null;lease_until:string|null};
const owner=(org:string,network:SyncNetwork,grant:Grant)=>({organization_id:org,network,account_id:grant.account,connection_id:grant.connection,integration_id:grant.integration});
const clean=(value:string,max:number)=>value.replaceAll('\0','').slice(0,max);

/** Stores what a network just answered. A post that comes back is no longer missing. */
export async function rememberPosts(client:SupabaseClient,org:string,network:SyncNetwork,grant:Grant,posts:SocialRemotePost[]){
  const rows=[...new Map(posts.filter(p=>validSocialId(network,p.id)&&Number.isFinite(Date.parse(p.timestamp))&&(!p.accountId||p.accountId===grant.account)).map(p=>[p.id,p])).values()]
    .map(p=>({...owner(org,network,grant),external_id:p.id,title:clean(p.title??'',500),caption:clean(p.caption,10_000),posted_at:p.timestamp,permalink:p.permalink,
      media:p.media.slice(0,20),comments_count:p.commentsCount,last_seen_at:new Date().toISOString(),missed:0,removed_at:null}));
  if(!rows.length)return;
  const saved=await client.from('social_remote_posts').upsert(rows,{onConflict:'organization_id,network,account_id,external_id'});
  if(saved.error)throw Error('Não foi possível guardar as publicações.');
}
/** After the panel read a page for the screen: the same answer also feeds the copy. Never fails the screen. */
export async function rememberScreen(client:SupabaseClient,org:string,network:SyncNetwork,posts:SocialRemotePost[]){
  try{await rememberPosts(client,org,network,await insightAuthorization(client,org,network),posts)}catch{/* the daily reading fills it */}
}

export async function connectedNetworks(client:SupabaseClient,org:string){
  const [social,meta]=await Promise.all([
    client.from('social_connections').select('provider,selected_account_id').eq('organization_id',org).eq('status','connected'),
    client.from('organization_integrations').select('metadata').eq('organization_id',org).eq('provider_id','meta-ads').eq('status','connected').maybeSingle()]);
  if(social.error||meta.error)throw Error('Não foi possível consultar as contas conectadas.');
  const metadata=(meta.data?.metadata??{}) as Record<string,unknown>;
  const has=new Set<string>((social.data??[]).filter(r=>r.selected_account_id&&isSocialProvider(r.provider)&&socialProviderAvailability(r.provider,org).enabled).map(r=>r.provider));
  if(selectedMetaAsset(metadata,'facebook_page_id'))has.add('facebook');
  if(selectedMetaAsset(metadata,'instagram_business_id'))has.add('instagram');
  return syncNetworks.filter(n=>has.has(n));
}
async function stateOf(client:SupabaseClient,org:string,network:SyncNetwork,grant:Grant){
  const found=await client.from('social_sync_state').select('*').eq('organization_id',org).eq('network',network).eq('account_id',grant.account).maybeSingle();
  if(found.error)throw Error('Não foi possível consultar a sincronização.');
  return found.data as State|null;
}
/** Puts the profiles in line: a profile seen for the first time gets its whole history. */
export async function requestSync(client:SupabaseClient,org:string,wanted?:readonly SyncNetwork[],force=false){
  const networks=(await connectedNetworks(client,org)).filter(n=>!wanted||wanted.includes(n));
  await Promise.all(networks.map(async network=>{
    const grant=await insightAuthorization(client,org,network);
    const created=await client.from('social_sync_state').upsert(owner(org,network,grant),{onConflict:'organization_id,network,account_id',ignoreDuplicates:true});
    if(created.error)throw Error('Não foi possível iniciar a sincronização.');
    if(force)await client.from('social_sync_state').update({next_at:new Date().toISOString()}).eq('organization_id',org).eq('network',network).eq('account_id',grant.account).gt('next_at',new Date().toISOString());
  }));
  return networks;
}

async function readPage(client:SupabaseClient,org:string,network:SyncNetwork,account:string,after:string,since:string){
  if(isSocialProvider(network)){
    const page=await readProviderContent(client,org,network,after,network==='youtube'||network==='threads',since);
    if('error' in page&&page.error)throw Error(page.error);
    return {posts:page.posts as SocialRemotePost[],after:page.after};
  }
  const ctx=await loadInboxContext(client,org);
  if(inboxAsset(ctx,network as 'facebook'|'instagram')!==account)throw Error('A conta mudou.');
  const page=await readInboxPosts(ctx,network as 'facebook'|'instagram',after,50);
  return {posts:page.posts as SocialRemotePost[],after:page.after};
}
/** Reads one profile for a bounded time. What is left continues in the next run, from the page where it stopped. */
export async function syncAccount(client:SupabaseClient,org:string,network:SyncNetwork){
  const grant=await insightAuthorization(client,org,network),lease=randomUUID();
  const claimed=await client.rpc('claim_social_sync',{p_org:org,p_network:network,p_account:grant.account,p_lease:lease});
  if(claimed.error)throw Error('Não foi possível iniciar a leitura.');
  const state=(claimed.data as State[]|null)?.[0];if(!state)return 'busy' as const;
  const save=(values:Record<string,unknown>)=>client.from('social_sync_state').update({...values,lease_id:null,lease_until:null})
    .eq('organization_id',org).eq('network',network).eq('account_id',grant.account).eq('lease_id',lease);
  const now=Date.now(),resumes=Boolean(state.scan_started_at&&state.cursor);
  // X charges for every post it returns: after the first time it is only asked for what is newer than the last one.
  const kept=resumes||network==='x'?null:await client.from('social_remote_posts').select('external_id',{count:'exact',head:true}).eq('organization_id',org).eq('network',network).eq('account_id',grant.account);
  const small=Boolean(kept&&!kept.error&&(kept.count??0)<=WHOLE);
  const mode=resumes?state.mode:!state.full_at||(network!=='x'&&(small||now-Date.parse(state.full_at)>=WEEK))?'full':'recent';
  let checked=false,started=resumes?state.scan_started_at!:new Date(now).toISOString();
  let cursor=resumes?state.cursor:'',pages=resumes?state.pages:0;
  const limit=network==='x'?X_PAGES:MAX_PAGES;
  try{
    await assertOrganicPublishingAccess(client,org);
    let since='';
    if(network==='x'&&mode==='recent'){
      const last=await client.from('social_remote_posts').select('external_id').eq('organization_id',org).eq('network','x').eq('account_id',grant.account).lt('first_seen_at',started).order('posted_at',{ascending:false}).limit(1).maybeSingle();
      since=last.data?.external_id??'';
    }
    for(let read=0;;read++){
      if(read>=PAGES_PER_RUN||Date.now()-now>RUN_MS){await save({mode,cursor,scan_started_at:started,pages,failures:0,error:null,next_at:new Date().toISOString()});return 'reading' as const;}
      const page=await readPage(client,org,network,grant.account,cursor,since);
      let known=false;
      if(mode==='recent'&&network!=='x'&&page.posts.length){
        const before=await client.from('social_remote_posts').select('external_id',{count:'exact',head:true}).eq('organization_id',org).eq('network',network).eq('account_id',grant.account).in('external_id',page.posts.map(p=>p.id));
        known=!before.error&&(before.count??0)>=new Set(page.posts.map(p=>p.id)).size;
      }
      const current=await insightAuthorization(client,org,network);
      if(current.account!==grant.account||current.connection!==grant.connection||current.integration!==grant.integration)throw Error('A conta mudou durante a leitura.');
      await rememberPosts(client,org,network,grant,page.posts);
      pages++;
      const repeated=page.after!==null&&page.after===cursor;
      if(!page.after||known||repeated||pages>=limit){
        // Only a reading that really reached the end can say that something left the network. Facebook stops listing at some hundreds.
        const whole=mode==='full'&&!page.after&&pages<limit&&!(network==='facebook'&&pages>=10);
        let missing=0;
        if(whole){const closed=await client.rpc('close_social_sync_scan',{p_org:org,p_network:network,p_account:grant.account,p_started:started});missing=closed.error?0:Number(closed.data)||0;}
        // Something did not come back: a second complete reading right away confirms it.
        if(missing&&!checked&&small&&Date.now()-now<RUN_MS/2){checked=true;cursor='';pages=0;started=new Date().toISOString();continue;}
        const done=new Date().toISOString();
        await save({mode,cursor:'',scan_started_at:null,pages:0,failures:0,error:null,completed_at:done,
          // Without the second reading now, it waits for tomorrow's.
          ...(mode==='full'?{full_at:missing&&!checked?new Date(Date.now()-WEEK).toISOString():done}:{}),next_at:new Date(Date.now()+DAY).toISOString()});
        return 'done' as const;
      }
      cursor=page.after;
    }
  }catch{
    const failures=state.failures+1;
    // A page address that expired must not block the reading for good: after three failures it starts over.
    const keep=failures<3?{mode,cursor,scan_started_at:cursor?started:null,pages}:{cursor:'',scan_started_at:null,pages:0};
    await save({...keep,failures,error:'A última leitura não terminou. O painel tenta de novo sozinho.',next_at:new Date(Date.now()+Math.min(DAY,HOUR/4*2**Math.min(failures-1,7))).toISOString()});
    return 'failed' as const;
  }
}

/** After a reading, the republished posts that stayed alone join their group. Never fails the reading. */
export async function joinCopies(client:SupabaseClient,org:string){
  try{if((await joinPendingOrigins(client,org)).waiting)await requestSync(client,org,['facebook'],true)}
  catch{console.warn('Republished posts were not checked against their groups.')}
}

/** Runs in the background: profiles just connected first in line, then the ones whose day has come. */
export async function runDueSync(client:SupabaseClient,limit=6){
  const [social,meta,states]=await Promise.all([
    client.from('social_connections').select('organization_id,provider,selected_account_id').eq('status','connected').not('selected_account_id','is',null).limit(1000),
    client.from('organization_integrations').select('organization_id,metadata').eq('provider_id','meta-ads').eq('status','connected').limit(1000),
    client.from('social_sync_state').select('organization_id,network,account_id').limit(5000)]);
  if(social.error||meta.error||states.error)throw Error('Não foi possível consultar as contas a sincronizar.');
  const have=new Set((states.data??[]).map(s=>`${s.organization_id}:${s.network}:${s.account_id}`)),fresh=new Set<string>();
  for(const r of social.data??[])if(!have.has(`${r.organization_id}:${r.provider}:${r.selected_account_id}`))fresh.add(r.organization_id);
  for(const r of meta.data??[])for(const [network,key] of [['facebook','facebook_page_id'],['instagram','instagram_business_id']] as const){
    const id=selectedMetaAsset(r.metadata??{},key);if(id&&!have.has(`${r.organization_id}:${network}:${id}`))fresh.add(r.organization_id);}
  for(const org of [...fresh].slice(0,20))await requestSync(client,org).catch(()=>undefined);
  await client.from('social_remote_posts').delete().in('network',['youtube','tiktok']).lt('last_seen_at',new Date(Date.now()-29*DAY).toISOString());
  const due=await client.from('social_sync_state').select('organization_id,network').lte('next_at',new Date().toISOString()).or(`lease_until.is.null,lease_until.lt.${new Date().toISOString()}`).order('next_at').limit(limit);
  if(due.error)throw Error('Não foi possível consultar a fila de sincronização.');
  const results=await Promise.all((due.data??[]).map(async r=>{
    if(!isSyncNetwork(r.network))return 'failed';
    try{return await syncAccount(client,r.organization_id,r.network)}
    catch{
      // Disconnected or another profile chosen: this line waits a day instead of holding the queue.
      await client.from('social_sync_state').update({next_at:new Date(Date.now()+DAY).toISOString()}).eq('organization_id',r.organization_id).eq('network',r.network).lte('next_at',new Date().toISOString());
      return 'failed';
    }}));
  const orgs=new Set([...(due.data??[]).filter((_,i)=>results[i]==='done').map(r=>r.organization_id as string),...await recentlyRepublished(client)]);
  for(const org of orgs)await joinCopies(client,org);
  return {read:results.length,done:results.filter(r=>r==='done').length,reading:results.filter(r=>r==='reading').length,failed:results.filter(r=>r==='failed').length};
}

/** What the panel shows before asking any network. */
export async function storedContent(client:SupabaseClient,org:string,visible:(network:SyncNetwork)=>boolean){
  const networks=(await connectedNetworks(client,org)).filter(visible);
  const found=await Promise.all(networks.map(async network=>{
    const grant=await insightAuthorization(client,org,network);
    const [state,rows]=await Promise.all([stateOf(client,org,network,grant),
      client.from('social_remote_posts').select('external_id,title,caption,posted_at,permalink,media,comments_count,removed_at',{count:'exact'})
        .eq('organization_id',org).eq('network',network).eq('account_id',grant.account).order('posted_at',{ascending:false}).limit(LISTED)]);
    if(rows.error)throw Error('Não foi possível consultar as publicações guardadas.');
    const status:SyncStatus={network,posts:rows.count??rows.data.length,updatedAt:state?.completed_at??null,
      state:!state?'waiting':state.error?'failed':!state.completed_at||state.scan_started_at?'reading':'ready',...(state?.error?{error:state.error}:{})};
    return {status,posts:rows.data.map(r=>({network,accountId:grant.account,id:r.external_id,title:r.title,caption:r.caption,timestamp:r.posted_at,permalink:r.permalink,media:r.media,commentsCount:r.comments_count,...(r.removed_at?{removed:true}:{})}))};
  }));
  return {networks:found.map(f=>f.status),posts:found.flatMap(f=>f.posts)};
}
