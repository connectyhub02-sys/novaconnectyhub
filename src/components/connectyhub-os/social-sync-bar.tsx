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
 useEffect(()=>{if(!enabled)return;const c=new AbortController();let round=0;
  // An open screen follows what the panel learned meanwhile, without asking any network.
  const t=setInterval(()=>{setNow(Date.now());if(++round%3===0&&!document.hidden)void load(c.signal);},60_000);
  const back=()=>{if(!document.hidden)void load(c.signal);};document.addEventListener('visibilitychange',back);return()=>{clearInterval(t);c.abort();document.removeEventListener('visibilitychange',back);};},[enabled,load]);
 return {status:data?.networks??null,posts:data?.posts??[],settled,busy,message,now,run:n=>void run(n)};
}
export function SocialSyncBar({sync,names}:{sync:SocialSync;names:Partial<Record<SyncNetwork,string>>}){
 if(!sync.status?.length)return null;
 // Networks read at the same moment share one label, so the line stays short on the phone.
 const lines=new Map<string,{tone:string;label:string;of:typeof sync.status}>();
 for(const s of sync.status){
  const failed=s.state==='failed',coming=s.state==='waiting'||(s.state==='reading'&&!s.updatedAt);
  const label=failed?'tentando':coming?`histórico${s.posts?` · ${s.posts}`:''}`:syncAge(s.updatedAt,sync.now),line=lines.get(label);
  if(line)line.of.push(s);else lines.set(label,{label,tone:failed?'font-medium text-amber-800':coming?'font-medium text-blue-700':'text-slate-600',of:[s]});
 }
 return <section aria-label="Sincronização das redes" className="flex w-full min-w-0 items-center gap-3 sm:w-auto sm:flex-1">
  <button type="button" disabled={sync.busy} onClick={()=>sync.run()} title="Buscar agora o que foi publicado nas redes" className="ch-mini ch-mini-success"><RefreshCw size={14} className={sync.busy?'animate-spin':''}/>{sync.busy?'Sincronizando…':'Sincronizar'}</button>
  <ul className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">{[...lines.values()].map(line=><li key={line.label} className="inline-flex items-center gap-1 whitespace-nowrap text-xs">{line.of.map(s=><span key={s.network} title={`${names[s.network]??s.network}: ${s.error??`${line.label} · ${s.posts} publicações guardadas`}`}><SocialBrandMark brand={s.network} size={15}/><span className="sr-only">{names[s.network]} </span></span>)}<span className={`ml-0.5 ${line.tone}`}>{line.label}</span></li>)}{sync.message&&<li role="alert" className="text-xs text-red-700">{sync.message}</li>}</ul>
 </section>;
}
