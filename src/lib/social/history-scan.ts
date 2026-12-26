import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {inboxAsset,loadInboxContext,readInboxPosts} from '@/lib/meta/inbox-content';
import {readProviderContent} from './provider-content';
import {insightAuthorization} from './insights-storage';
import {isSocialProvider} from './policy';
import {remoteKind} from './content-view';
import type {HistoryEntry} from './content-match';
import type {Target} from './publishing-policy';
import type {SocialRemotePost} from './insights-model';

/**
 * Reads the whole history a network offers, one page after another, past the end of the request that started it.
 * Kept in this process only (never in the database) and read again after an hour. A failed network continues
 * from the page where it stopped.
 */
export type HistoryState='reading'|'complete'|'partial'|'unavailable';
type Job={posts:Map<string,HistoryEntry>;pages:number;state:HistoryState;reason?:string;after:string;endedAt:number;running:Promise<void>};
const jobs=new Map<string,Job>();
const FRESH_MS=60*60_000,RETRY_MS=60_000,PAGES=600;
const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));

async function read(client:SupabaseClient,org:string,network:Target,account:string,job:Job,waits:number[]){
  const seen=new Set<string>([job.after]);
  try{
    const ctx=isSocialProvider(network)?null:await loadInboxContext(client,org);
    if(ctx&&inboxAsset(ctx,network as 'facebook'|'instagram')!==account)throw Error('changed');
    let idle=0;
    for(;;){
      if(job.pages>=PAGES){job.state='partial';job.reason='Parei por segurança depois de muitas páginas.';return}
      let page:{posts:unknown[];after:string|null;error?:string}|undefined;
      for(let attempt=0;!page;attempt++){
        try{page=isSocialProvider(network)?await readProviderContent(client,org,network,job.after,true)
          :await readInboxPosts(ctx!,network as 'facebook'|'instagram',job.after,50)}
        catch(error){if(attempt>=waits.length)throw error;await pause(waits[attempt])}
      }
      if(!page)return;
      if(page.error){job.state='unavailable';job.reason=page.error;return}
      const before=job.posts.size;
      for(const p of page.posts as SocialRemotePost[]){
        if(!ctx&&p.accountId!==account)continue;
        job.posts.set(p.id,{network,id:p.id,accountId:account,title:p.title||'',caption:p.caption||'',timestamp:p.timestamp,
          kind:network==='x'||network==='linkedin'?'unknown':remoteKind(p)});
      }
      job.pages++;
      if(!page.after){job.state='complete';job.reason=undefined;return}
      idle=job.posts.size===before?idle+1:0;
      if(seen.has(page.after)||idle>=5){
        job.state='partial';job.reason='A rede passou a repetir as mesmas páginas; não há mais histórico disponível por ela.';return;
      }
      seen.add(page.after);job.after=page.after;
    }
  }catch{
    job.state=job.pages?'partial':'unavailable';
    job.reason=job.pages?'A rede interrompeu a leitura. A próxima busca continua desta página.':'A rede não respondeu ou falta permissão de leitura. Confira Contas conectadas.';
  }finally{job.endedAt=Date.now()}
}
async function start(client:SupabaseClient,org:string,network:Target,waits:number[]){
  const {account}=await insightAuthorization(client,org,network),id=`${org}:${network}:${account}`;
  const now=Date.now(),old=jobs.get(id);
  if(old&&(old.state==='reading'||now-old.endedAt<(old.state==='complete'?FRESH_MS:RETRY_MS)))return old;
  const resumes=old&&old.state!=='complete'&&now-old.endedAt<FRESH_MS;
  const job:Job=resumes?{...old,state:'reading'}:{posts:new Map(),pages:0,state:'reading',after:'',endedAt:0,running:Promise.resolve()};
  jobs.set(id,job);
  job.running=read(client,org,network,account,job,waits);
  return job;
}
/** Starts or follows the reading and answers within `waitMs`, saying what each network still lacks. */
export async function readHistory(client:SupabaseClient,org:string,networks:readonly Target[],waitMs=24_000,waits=[2_000,8_000]){
  const found=await Promise.all(networks.map(async network=>({network,job:await start(client,org,network,waits).catch(()=>null)})));
  let timer:ReturnType<typeof setTimeout>|undefined;
  await Promise.race([Promise.all(found.map(f=>f.job?.running)),new Promise<void>(resolve=>{timer=setTimeout(resolve,waitMs)})]);
  clearTimeout(timer);
  const history=found.map(({network,job})=>({network,state:job?.state??'unavailable' as HistoryState,posts:job?.posts.size??0,pages:job?.pages??0,
    reason:job?job.reason:'Conta não conectada.'}));
  return {entries:found.flatMap(f=>f.job?[...f.job.posts.values()]:[]),history,reading:history.some(h=>h.state==='reading')};
}
/** What an earlier reading already knows, without asking any network. */
export function knownHistory(org:string){
  return [...jobs].filter(([id])=>id.startsWith(`${org}:`)).flatMap(([,job])=>[...job.posts.values()]);
}
