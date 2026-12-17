"use client";
import {useEffect,useState} from 'react';
import ui from './development.module.css';
import {Activity,BookOpen,Cpu,KeyRound,Settings2} from 'lucide-react';
import Link from 'next/link';
import {AiOperations} from './ai-operations';
type Project={id:string;name:string;status:string;organization_id:string;organizations:{name:string}|null;ai_api_keys:{id:string;name:string;key_prefix:string;status:string;model_id:string|null}[]};
export function AdminAiConsole(){
 const [tab,setTab]=useState('operations'),[search,setSearch]=useState(''),[data,setData]=useState<{projects:Project[];truncated:boolean}|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();fetch('/api/admin/ai-projects',{signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error?.message??'Falha ao consultar os projetos.');if(!controller.signal.aborted){setData(d);setError('');}}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});return()=>controller.abort();},[revision]);
 const projects=data?.projects.filter(p=>`${p.name} ${p.organizations?.name??''} ${p.id}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))??[];
 return <div className={ui.page}>
  <header className={ui.header}><div><h1><Cpu size={24}/>API de IA</h1>
   <p>Solicitações, projetos e consumo da plataforma</p></div>
   <div className={ui.links}><Link href="/admin/documentacao#ia" className={ui.action}><BookOpen size={16}/>Documentação</Link>
    <Link href="/admin/desenvolvedores" className={ui.primary}><KeyRound size={16}/>Gerenciar chaves</Link></div>
  </header>
  <nav aria-label="Administração da API de IA" className={ui.tabs}>
   {([['operations','Operações e pendências',Activity],['projects','Clientes, projetos e chaves',KeyRound],['settings','Configuração comercial',Settings2]] as const)
     .map(([id,label,Icon])=><button key={id} type="button" aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}><Icon size={16}/>{label}</button>)}
  </nav>
  {tab==='operations'&&<AiOperations embedded/>}
  {tab==='projects'&&<section className="max-h-[65dvh] space-y-3 overflow-auto"><div className="flex flex-wrap gap-3"><input aria-label="Buscar cliente ou projeto" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar cliente ou projeto" className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3"/><button className="min-h-11 rounded-xl border border-slate-300 px-4 text-sm" onClick={()=>{setData(null);setRevision(n=>n+1);}}>Atualizar</button></div>{error?<p role="alert">{error}</p>:!data?<p role="status">Carregando projetos…</p>:<>{data.truncated&&<p className="text-sm text-amber-800">Exibindo os 1.000 projetos mais recentes. A busca se aplica a essa lista.</p>}{!projects.length&&<p>Nenhum projeto encontrado.</p>}{projects.map(p=><details key={p.id} className={ui.card}><summary className="cursor-pointer font-semibold">{p.organizations?.name&&!p.name.startsWith(p.organizations.name)?p.organizations.name+' · ':''}{p.name} · {p.id.slice(0,8)}</summary><p className="mt-2 text-sm text-slate-600">{p.status==='active'?'Ativo':'Pausado'}</p><p className="mt-1 break-all text-xs text-slate-500">Projeto: {p.id}</p><details className="mt-3"><summary className="cursor-pointer py-2 text-sm font-semibold text-blue-800">Chaves e modelos vinculados ({p.ai_api_keys.length})</summary>{p.ai_api_keys.map(k=><div key={k.id} className="mt-2 break-words rounded-xl bg-slate-50 p-3 text-sm"><p>{k.name} · {k.status==='active'?'Ativa':'Revogada'}</p><code className="break-all">{k.key_prefix}…</code><p className="mt-1 text-xs text-slate-600">Modelo: {k.model_id??'Seleção automática'}</p></div>)}<p className="mt-3 text-xs text-slate-500">Somente identificadores e prefixos. O segredo não é recuperável por esta tela.</p></details></details>)}</>}</section>}
  {tab==='settings'&&<section className="grid gap-4 sm:grid-cols-2">{[['/admin/financeiro','Tarifas, modelos e disponibilidade','Use o catálogo financeiro existente para preços, unidades, disponibilidade e custos.'],['/admin/clientes','Gestão de clientes','Acesse os controles administrativos das organizações.'],['/admin/maintenance','Configuração do serviço','Acesse a manutenção protegida dos provedores.'],['/admin/voz','Estúdio de Voz e Áudio','Acompanhe a operação de voz e áudio da plataforma.']].map(([href,title,copy])=><Link key={href} href={href} className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-400"><h2 className="font-bold text-blue-800">{title}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p></Link>)}</section>}
 </div>;
}
