'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import type {SocialRemotePost} from '@/lib/social/insights-model';
import type {SocialShell} from '@/lib/social/policy';
import {syncAge,type SyncNetwork,type SyncStatus} from '@/lib/social/sync-model';
import {SocialBrandMark} from './social-brand-marks';

const POLL_MS=5000,WAIT_MS=4*60_000,X_FRESH_MS=15*60_000;
export type SocialSync={status:SyncStatus[]|null;posts:SocialRemotePost[];settled:boolean;busy:boolean;message:string;now:number;run:(network?:SyncNetwork)=>void};
/** What the panel already has saved, and the search for what is new. A failure here never hides the live reading. */
export function useSocialSync(companyId:string,shell:SocialShell,enabled:boolean):SocialSync{
 const [data,setData]=useState<{networks:SyncStatus[];posts:SocialRemotePost[]}|null>(null),[settled,setSettled]=useState(!enabled);
 const [asked,setAsked]=useState<{at:number;networks:SyncNetwork[];quiet:boolean}|null>(null),[message,setMessage]=useState(''),[now,setNow]=useState(()=>Date.now());
 const xAsked=useRef(false);
 const load=useCallback(async(signal?:AbortSignal)=>{
  try{const r=await fetch(`/api/dashboard/social/sync?shell=${shell}&companyId=${encodeURIComponent(companyId)}`,{cache:'no-store',signal}),b=await r.json();if(r.ok&&!signal?.aborted)setData(b);}
  catch{/* the live reading continues */}finally{if(!signal?.aborted){setSettled(true);setNow(Date.now());}}
 },[companyId,shell]);
 const run=useCallback(async(network?:SyncNetwork)=>{
  if(!network)setMessage('');
  const at=Date.now();
  try{
   const r=await fetch('/api/dashboard/social/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,network})}),b=await r.json();
   if(!r.ok)throw Error(b.error||'Não foi possível sincronizar agora.');
   setAsked(current=>network&&current&&!current.quiet?current:{at,networks:b.networks,quiet:Boolean(network)});
  }catch(e){if(!network)setMessage(e instanceof Error?e.message:'Não foi possível sincronizar agora.');}
 },[companyId,shell]);
 useEffect(()=>{if(!enabled)return;const c=new AbortController(),t=setTimeout(()=>void load(c.signal));return()=>{clearTimeout(t);c.abort();};},[enabled,load]);
 // X charges per reading, so it is asked only for what is newer than the last saved post.
 useEffect(()=>{const x=data?.networks.find(s=>s.network==='x');if(!x||xAsked.current||(x.updatedAt&&Date.now()-Date.parse(x.updatedAt)<X_FRESH_MS))return;xAsked.current=true;void run('x');},[data,run]);
 const pending=asked?asked.networks.filter(n=>{const s=data?.networks.find(s=>s.network===n);return !(s&&(s.state==='failed'||(s.state==='ready'&&s.updatedAt&&Date.parse(s.updatedAt)>=asked.at-2000)));}):[];
 // The silent check of X never takes the button away from the person.
 const waiting=Boolean(asked&&pending.length&&now-asked.at<WAIT_MS),busy=waiting&&!asked?.quiet,reading=Boolean(data?.networks.some(s=>s.state==='reading'||s.state==='waiting'));
 useEffect(()=>{if(!enabled||(!waiting&&!reading))return;const c=new AbortController(),t=setInterval(()=>void load(c.signal),POLL_MS);return()=>{clearInterval(t);c.abort();};},[enabled,waiting,reading,load]);
 useEffect(()=>{if(!enabled)return;const t=setInterval(()=>setNow(Date.now()),60_000);return()=>clearInterval(t);},[enabled]);
 return {status:data?.networks??null,posts:data?.posts??[],settled,busy,message,now,run:n=>void run(n)};
}
export function SocialSyncBar({sync,names}:{sync:SocialSync;names:Partial<Record<SyncNetwork,string>>}){
 if(!sync.status?.length)return null;
 const reading=sync.status.filter(s=>s.state==='reading'&&!s.updatedAt||s.state==='waiting');
 return <section aria-label="Sincronização das redes" className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
  <div className="min-w-0"><p className="text-xs font-medium text-slate-600">Última atualização de cada rede</p>
   <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{sync.status.map(s=><li key={s.network} className="inline-flex items-center gap-1.5 text-xs text-slate-600"><SocialBrandMark brand={s.network} size={15}/><span className="sr-only">{names[s.network]}: </span>
    {s.state==='failed'?<span className="font-medium text-amber-800" title={s.error}>tentando de novo</span>:s.state==='waiting'||(s.state==='reading'&&!s.updatedAt)?<span className="font-medium text-blue-700">trazendo histórico{s.posts?` · ${s.posts}`:''}</span>:<span title={`${s.posts} publicações guardadas`}>{syncAge(s.updatedAt,sync.now)}</span>}</li>)}</ul>
   {reading.length>0&&<p role="status" className="mt-2 text-xs text-slate-500">Conta recém-conectada: as publicações antigas vão aparecendo aqui. Você pode continuar usando o painel.</p>}
   {sync.message&&<p role="alert" className="mt-2 text-xs text-red-700">{sync.message}</p>}</div>
  <button type="button" disabled={sync.busy} onClick={()=>sync.run()} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold hover:bg-emerald-800 disabled:opacity-60" style={{color:'#FFFFFF'}}><RefreshCw size={16} className={sync.busy?'animate-spin':''}/>{sync.busy?'Sincronizando…':'Sincronizar agora'}</button>
 </section>;
}
