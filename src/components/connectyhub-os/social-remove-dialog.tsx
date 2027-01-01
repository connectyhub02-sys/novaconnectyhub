'use client';
import {useEffect,useState} from 'react';
import {Dialog} from 'radix-ui';
import {CheckCircle2,CircleAlert,ExternalLink,Loader2,Trash2,X} from 'lucide-react';
import type {SocialShell} from '@/lib/social/policy';
import type {Target} from '@/lib/social/publishing-policy';
import {contentReferenceKey as keyOf} from '@/lib/social/content-groups-model';
import type {RepeatedPost} from '@/lib/social/content-repeats';
import {removalNotes,type RemovalAbility,type RemovalResult} from '@/lib/social/content-removal-model';
import {SocialBrandMark} from './social-brand-marks';

/** Deletes on the networks themselves. Nothing starts marked when there is a choice: the person says what goes. */
export function SocialRemoveDialog({posts,companyId,shell,names,onRemoved,onHide,onClose}:{posts:RepeatedPost[];companyId:string;shell:SocialShell;names:Record<Target,string>;onRemoved:(posts:RepeatedPost[])=>void;/** Only out of the list of the panel. */onHide?:()=>void;onClose:()=>void}){
 const [abilities,setAbilities]=useState<RemovalAbility[]|null>(null),[marked,setMarked]=useState<string[]>(()=>posts.length===1?[keyOf(posts[0])]:[]),[sure,setSure]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[results,setResults]=useState<RemovalResult[]>([]);
 const send=async(body:object)=>{const r=await fetch('/api/dashboard/social/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shell,companyId,...body})}),b=await r.json().catch(()=>({}));if(!r.ok)throw Error(b.error??'Não foi possível concluir.');return b;};
 const refs=(list:RepeatedPost[])=>list.map(p=>({network:p.network,id:p.id,accountId:p.accountId}));
 useEffect(()=>{let on=true;void send({action:'check',posts:refs(posts)}).then(b=>{if(on)setAbilities(b.abilities);}).catch(e=>{if(on){setAbilities([]);setError(e.message);}});return()=>{on=false;};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once, when it opens
 },[]);
 const ability=(p:RepeatedPost)=>abilities?.find(a=>a.network===p.network),resultOf=(p:RepeatedPost)=>results.find(r=>r.key===keyOf(p));
 const going=posts.filter(p=>marked.includes(keyOf(p))&&ability(p)?.can&&!resultOf(p)?.removed);
 const erase=async()=>{setBusy(true);setError('');try{const list:RemovalResult[]=(await send({action:'delete',confirmed:true,posts:refs(going)})).results;setResults(old=>[...old.filter(o=>!list.some(l=>l.key===o.key)),...list]);setSure(false);onRemoved(posts.filter(p=>list.some(l=>l.removed&&l.key===keyOf(p))));}catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{setBusy(false);}};
 return <Dialog.Root open onOpenChange={o=>{if(!o&&!busy)onClose();}}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/50"/><Dialog.Content className="fixed left-1/2 top-1/2 z-[60] flex max-h-[90dvh] w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white p-4 text-slate-900 shadow-2xl sm:p-5">
  <Dialog.Title className="pr-10 text-lg font-semibold">Apagar da rede social</Dialog.Title><Dialog.Close aria-label="Fechar" disabled={busy} className="absolute right-3 top-3 rounded-lg p-2 hover:bg-slate-100"><X size={18}/></Dialog.Close>
  <Dialog.Description className="mt-1 text-sm text-slate-600">{posts.length>1?'Marque o que deve sair do ar. ':''}A publicação some da rede, com curtidas e comentários. Não dá para desfazer.</Dialog.Description>
  <ul className="my-3 min-h-0 flex-1 space-y-2 overflow-y-auto">{posts.map(p=>{const key=keyOf(p),a=ability(p),done=resultOf(p),cover=p.media.find(m=>m.thumbnail)?.thumbnail??p.media.find(m=>m.type==='image')?.url;
   return <li key={key}><div className={`flex items-center gap-3 rounded-lg border p-2.5 ${done?.removed?'border-emerald-200 bg-emerald-50':marked.includes(key)&&a?.can?'border-red-300 bg-red-50':'border-slate-200'}`}>
    {!done?.removed&&<input type="checkbox" className="h-5 w-5 shrink-0 accent-red-600 disabled:opacity-30" aria-label={`Apagar do ${names[p.network]}`} checked={marked.includes(key)&&Boolean(a?.can)} disabled={busy||!a?.can} onChange={()=>{setSure(false);setMarked(m=>m.includes(key)?m.filter(k=>k!==key):[...m,key]);}}/>}
    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived covers of the networks */}
    {cover&&<img src={cover} alt="" className="h-11 w-11 shrink-0 rounded-md object-cover"/>}
    <div className="min-w-0 flex-1 text-sm"><p className="flex flex-wrap items-center gap-x-2"><SocialBrandMark brand={p.network} size={16}/><strong>{names[p.network]}</strong><span className="text-xs text-slate-500">{new Date(p.timestamp).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</span></p><p className="truncate text-slate-700">{p.title||p.caption||'Publicação sem legenda'}</p>
     {done?<p className={`flex items-center gap-1 text-xs font-medium ${done.removed?'text-emerald-800':'text-red-700'}`}>{done.removed?<><CheckCircle2 size={13}/>Apagada</>:<><CircleAlert size={13}/>{done.message}</>}</p>:a&&!a.can&&<p className="text-xs text-amber-800">{removalNotes[a.reason??'connection']}</p>}</div>
    {!done?.removed&&p.permalink&&<a href={p.permalink} target="_blank" rel="noreferrer" className="ch-mini shrink-0"><ExternalLink size={13}/>Abrir</a>}
   </div></li>;})}</ul>
  {!abilities&&<p role="status" className="mb-2 flex items-center gap-2 text-sm text-slate-600"><Loader2 size={15} className="animate-spin"/>Conferindo o que cada rede permite…</p>}
  {error&&<p role="alert" className="mb-2 rounded-lg bg-red-50 p-2.5 text-sm text-red-800">{error}</p>}
  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">{onHide&&!results.length&&<button type="button" className="ch-mini mr-auto" disabled={busy} onClick={onHide}>Só tirar desta lista</button>}<button type="button" className="ch-mini" disabled={busy} onClick={onClose}>{results.length?'Concluir':'Cancelar'}</button>
   {going.length>0&&<button type="button" className="ch-mini font-semibold" style={{backgroundColor:sure?'#991b1b':'#dc2626',borderColor:'#dc2626',color:'#FFFFFF'}} disabled={busy} onClick={()=>sure?void erase():setSure(true)}>{busy?<Loader2 size={14} className="animate-spin"/>:<Trash2 size={14}/>}{busy?'Apagando…':sure?'Sim, apagar para sempre':`Apagar ${going.length===1?`do ${names[going[0].network]}`:`${going.length} publicações`}`}</button>}</div>
 </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
