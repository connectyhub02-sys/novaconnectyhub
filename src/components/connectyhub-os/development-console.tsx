'use client';
import {useState,useEffect,useCallback,type ComponentProps} from 'react';
import Link from 'next/link';
import {BookOpen,ArrowUpRight,KeyRound,Radio,MessageCircle} from 'lucide-react';
import {AiConsole} from './ai-console';
import {AdminVoiceKeys} from './admin-voice-keys';
import {AdminConsultationKeys} from './admin-consultation-keys';

type Company={id:string;name:string;slug:string};
type Keys={projects:ComponentProps<typeof AdminVoiceKeys>['projects']} | ComponentProps<typeof AdminConsultationKeys>['data'];
const tools=[['IA','ai'],['Voz e MCP','voz'],['Consultas','consultas']] as const;
type Tool=typeof tools[number][1];

function Credentials({org,tool}:{org:string;tool:Exclude<Tool,'ai'>}){
 const endpoint='/api/admin/desenvolvedores/'+tool+'?empresa='+encodeURIComponent(org);
 const [data,setData]=useState<Keys>();
 const [error,setError]=useState('');
 const load=useCallback(async(signal?:AbortSignal)=>{
  try {
   const response=await fetch(endpoint,{cache:'no-store',signal});
   if(!response.ok)throw Error();
   const result=await response.json();
   if(!signal?.aborted){setData(result);setError('')}
  }catch{if(!signal?.aborted)setError('Não foi possível atualizar as credenciais desta empresa.')}
 },[endpoint]);
 useEffect(()=>{const controller=new AbortController();void Promise.resolve().then(()=>load(controller.signal));return ()=>controller.abort()},[load]);
 return <>{error&&<p role="alert">{error} <button className="underline" onClick={()=>void load()}>Atualizar</button></p>}
 {!data&&!error&&<p role="status">Carregando credenciais…</p>}
 {data&&('projects' in data?<AdminVoiceKeys projects={data.projects} endpoint={endpoint} onChanged={load}/>:<AdminConsultationKeys endpoint={endpoint} data={data} load={load}/>)}</>;
}
export function DevelopmentConsole({companies,initial,billing}:{companies:Company[];initial?:string;billing:string|null}){
 const [tool,setTool]=useState<Tool>('ai');
 const [query,setQuery]=useState('');
 const selected=companies.find(c=>c.id===initial);
 const matches=companies.filter(c=>(c.name+' '+c.slug).toLowerCase().includes(query.toLowerCase().trim()));
 return <main className="mx-auto max-w-6xl space-y-6 p-4 text-slate-900 sm:p-7">
  <header><p className="text-sm font-semibold text-blue-700">ConnectyHub · Administração</p>
   <h1 className="mt-1 text-2xl font-semibold">Central de desenvolvimento</h1>
   <p className="mt-1 text-sm text-slate-600">Gerencie integrações privadas. Cada chave completa aparece uma única vez, ao ser criada.</p></header>
  <div className="grid gap-3 sm:grid-cols-3">
   {([['WhatsApp e MCP','/admin/api-whatsapp',MessageCircle],['API oficial Meta','/admin/api-oficial',Radio],['Documentação interna','/admin/documentacao',BookOpen]] as const).map(([title,path,Icon])=>
    <Link key={path} href={path==='/admin/api-whatsapp'&&selected?path+'?empresa='+selected.id:path} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold hover:border-blue-500">
     <Icon size={18} className="text-blue-700"/>{title}<ArrowUpRight size={16} className="ml-auto"/></Link>)}
  </div>
  <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
   <h2 className="flex items-center gap-2 font-semibold"><KeyRound size={18}/>Projetos e chaves por empresa</h2>
   {selected?<div className="flex flex-wrap justify-between gap-3 text-sm"><div><strong>{selected.name}</strong> · {selected.slug}
    {tool==='ai'&&billing!==initial&&<p className="mt-2 text-amber-800">A IA usa os projetos e o saldo do contrato de {companies.find(c=>c.id===billing)?.name||billing}.</p>}</div>
    <Link className="font-semibold text-blue-700 underline" href="/admin/desenvolvedores">Trocar empresa</Link></div>:
    <><input type="search" aria-label="Buscar empresa" placeholder="Buscar por empresa ou identificador" className="w-full rounded-xl border p-3" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">{matches.map(c=><Link href={'/admin/desenvolvedores?empresa='+c.id} prefetch={false} key={c.id} className="flex flex-wrap justify-between gap-2 p-3 text-sm hover:bg-blue-50"><strong>{c.name}</strong><span>{c.slug} ↗</span></Link>)}
    {!matches.length&&<p className="p-3">Nenhuma empresa encontrada.</p>}</div></>}
   {selected&&<div className="flex flex-wrap gap-2"><Link href={'/admin/api-whatsapp?empresa='+selected.id} className="rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-800">WhatsApp · Chaves e webhooks ↗</Link>{tools.map(([label,id])=><button type="button" key={id} onClick={()=>setTool(id)} aria-pressed={tool===id} className={'rounded-full px-4 py-2 text-sm font-semibold '+(tool===id?'bg-blue-700 text-white':'bg-slate-100')}>{label}</button>)}</div>}
  </section>
  {selected&&(tool==='ai'?<AiConsole key={selected.id} organization={selected.id}/>:<Credentials key={selected.id+tool} org={selected.id} tool={tool}/>)}
 </main>
}
