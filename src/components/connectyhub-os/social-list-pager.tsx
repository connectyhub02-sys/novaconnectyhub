'use client';
import {ChevronLeft,ChevronRight} from 'lucide-react';

/** First, last and the neighbours of the current one; null is the gap between them. */
export function pagesShown(current:number,count:number):(number|null)[] {
 const keep=[...new Set([0,current-1,current,current+1,count-1])].filter(p=>p>=0&&p<count).sort((a,b)=>a-b);
 return keep.flatMap((p,i)=>i&&p-keep[i-1]>2?[null,p]:i&&p-keep[i-1]===2?[p-1,p]:[p]);
}
/** The same line above and below the list. */
export function ListPager({page,size,total,noun,onPage,where}:{page:number;size:number;total:number;noun:[string,string];onPage:(page:number)=>void;where:'acima'|'abaixo'}){
 const count=Math.max(1,Math.ceil(total/size));
 return <nav aria-label={`Páginas, ${where} da lista`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 text-xs text-slate-600 sm:px-4">
  <p>{total?<><strong className="font-semibold text-slate-900">{page*size+1}–{Math.min(total,(page+1)*size)}</strong> de {total} {noun[total===1?0:1]}</>:`Nenhum ${noun[0]}`}</p>
  {count>1&&<div className="flex items-center gap-1">
   <button type="button" className="ch-mini ch-mini-icon" disabled={page===0} onClick={()=>onPage(page-1)} aria-label="Página anterior"><ChevronLeft size={16}/></button>
   {pagesShown(page,count).map((p,i)=>p===null?<span key={`gap-${i}`} aria-hidden className="px-0.5">…</span>:<button key={p} type="button" className={`ch-mini ch-mini-icon tabular-nums ${p===page?'ch-mini-primary':''}`} aria-current={p===page?'page':undefined} aria-label={`Página ${p+1}`} onClick={()=>onPage(p)}>{p+1}</button>)}
   <button type="button" className="ch-mini ch-mini-icon" disabled={page>=count-1} onClick={()=>onPage(page+1)} aria-label="Próxima página"><ChevronRight size={16}/></button>
  </div>}
 </nav>;
}
