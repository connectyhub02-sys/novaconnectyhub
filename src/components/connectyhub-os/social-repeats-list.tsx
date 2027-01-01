'use client';
import {useState} from 'react';
import {CheckCircle2,ExternalLink,Film,Group,Link2,Trash2} from 'lucide-react';
import type {Duplicated,RepeatedPost,Scattered} from '@/lib/social/content-repeats';
import {contentReferenceKey as keyOf} from '@/lib/social/content-groups-model';
import {lengthLabel} from '@/lib/social/content-view';
import type {Target} from '@/lib/social/publishing-policy';
import {SocialBrandMark} from './social-brand-marks';

export type RepeatSection='scattered'|'duplicated';
type Common={names:Record<Target,string>;views:(post:RepeatedPost)=>number|null;busy:boolean;onDifferent:(id:string)=>void};
const away=(a:RepeatedPost,b:RepeatedPost)=>Math.abs(Date.parse(a.timestamp)-Date.parse(b.timestamp));
const day=(v:string)=>new Date(v).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});

export function RepeatSections({section,counts,onSection}:{section:RepeatSection;counts:Record<RepeatSection,number>;onSection:(s:RepeatSection)=>void}){
 return <div className="flex flex-wrap gap-2 px-3 pt-3 sm:px-4">{([['scattered','Em redes diferentes'],['duplicated','Na mesma rede']] as const).map(([key,label])=><button key={key} type="button" className="ch-mini" aria-pressed={section===key} onClick={()=>onSection(key)}>{key==='scattered'?<Group size={14}/>:<Film size={14}/>}{label} ({counts[key]})</button>)}</div>;
}
function Copy({post,names,views,action}:{post:RepeatedPost;names:Common['names'];views:number|null;action?:React.ReactNode}){
 const cover=post.media.find(m=>m.thumbnail)?.thumbnail??post.media.find(m=>m.type==='image')?.url,[broken,setBroken]=useState(false),seconds=post.media[0]?.type==='video'?post.media[0].duration:null;
 return <li className="flex min-w-0 items-center gap-2.5 py-1.5"><span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-slate-100 text-slate-400">{cover&&!broken?// eslint-disable-next-line @next/next/no-img-element -- short-lived covers of the networks
  <img src={cover} alt="" loading="lazy" onError={()=>setBroken(true)} className="h-full w-full object-cover"/>:<Film size={17}/>}</span>
  <span className="min-w-0 flex-1"><span className="line-clamp-1 break-words text-sm">{post.title||post.caption||'Sem legenda'}</span><span className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500"><SocialBrandMark brand={post.network} size={14}/><strong className="font-medium text-slate-700">{names[post.network]}</strong>{day(post.timestamp)}{seconds?` · ${lengthLabel(seconds)}`:''}{views!==null?` · ${views.toLocaleString('pt-BR')} ${views===1?'visualização':'visualizações'}`:''}</span></span>
  {post.permalink&&<a href={post.permalink} target="_blank" rel="noreferrer" title={`Abrir no ${names[post.network]}`} aria-label={`Abrir no ${names[post.network]}`} className="ch-mini ch-mini-icon shrink-0"><ExternalLink size={14}/></a>}{action}</li>;
}
/** The same content on several networks, each one alone in the list. */
export function ScatteredList({items,certain,groupPosts,onJoin,onJoinAll,...c}:Common&{items:Scattered[];/** How many can be joined at once, in every page. */certain:number;groupPosts:(groupId:string)=>RepeatedPost[];onJoin:(item:Scattered)=>void;onJoinAll:()=>void}){
 return <><div className="flex flex-wrap items-center justify-between gap-2 border-y border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-950 sm:px-4"><p>Juntar deixa tudo em uma linha só. Nada muda nas redes.</p>{certain>1&&<button type="button" className="ch-mini ch-mini-primary" disabled={c.busy} onClick={onJoinAll}><Link2 size={14}/>{c.busy?'Juntando…':`Juntar os ${certain} certos`}</button>}</div>
  {items.map(i=><article key={i.id} className="grid gap-x-4 gap-y-1 border-b border-slate-100 px-3 py-2.5 sm:px-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"><div className="min-w-0"><p className={`inline-flex items-center gap-1 text-xs font-semibold ${i.certain?'text-emerald-700':'text-amber-700'}`}>{i.certain?<><CheckCircle2 size={13}/>Mesmo conteúdo</>:'Parece o mesmo. Confira antes'}</p><ul>{[...(i.groupId?groupPosts(i.groupId).sort((a,b)=>away(a,i.posts[0])-away(b,i.posts[0])).slice(0,1):[]),...i.posts].map(p=><Copy key={keyOf(p)} post={p} names={c.names} views={c.views(p)}/>)}</ul></div>
   <div className="flex justify-end gap-2"><button type="button" className="ch-mini" disabled={c.busy} onClick={()=>c.onDifferent(i.id)}>Não é o mesmo</button><button type="button" className="ch-mini ch-mini-primary" disabled={c.busy} onClick={()=>onJoin(i)}><Link2 size={14}/>Juntar</button></div></article>)}</>;
}
/** The same content more than once on one network: the person keeps one. */
export function DuplicatedList({items,onErase,...c}:Common&{items:Duplicated[];onErase:(post:RepeatedPost)=>void}){
 return <><p className="border-y border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-950 sm:px-4">O mesmo texto saiu mais de uma vez na mesma rede. Abra, compare e apague a que sobra.</p>
  {items.map(i=>{const best=Math.max(-1,...i.posts.map(p=>c.views(p)??-1));return <article key={i.id} className="border-b border-slate-100 px-3 py-2.5 sm:px-4"><div className="flex items-center justify-between gap-2"><p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800"><SocialBrandMark brand={i.network} size={15}/>{i.posts.length} vezes no {c.names[i.network]}</p><button type="button" className="ch-mini" disabled={c.busy} onClick={()=>c.onDifferent(i.id)}>Não é repetida</button></div>
   <ul className="divide-y divide-slate-100">{i.posts.map(p=><Copy key={keyOf(p)} post={p} names={c.names} views={c.views(p)} action={<>{best>0&&c.views(p)===best&&i.posts.filter(o=>c.views(o)===best).length===1&&<span className="hidden shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 sm:inline">Mais vista</span>}<button type="button" className="ch-mini shrink-0 text-red-700" aria-label={`Apagar a de ${day(p.timestamp)}`} onClick={()=>onErase(p)}><Trash2 size={14}/><span className="hidden sm:inline">Apagar</span></button></>}/>)}</ul></article>;})}</>;
}
