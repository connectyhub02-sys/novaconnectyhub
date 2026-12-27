'use client';
import {useEffect,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,ChartColumn,Clock,ExternalLink,Eye,Heart,MessageCircle,Minus,CircleDashed,PlayCircle,Radar,Send,Share2,TrendingUp,Trophy,UserPlus,Users,Zap,type LucideIcon,Repeat} from 'lucide-react';
import {Area,CartesianGrid,ComposedChart,Line,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {bestSlots,blocks,compact,performanceChart,performanceLabels,performanceMetrics,performancePeriods,performanceTotal,topPosts,weekdays,type NetworkPerformance,type Performance,type PerformanceMetric,type Share} from '@/lib/social/performance-model';
import {storyNames,type StorySummary} from '@/lib/social/stories-model';
import type {RoutineResult,WhatsappPerformance} from '@/lib/social/whatsapp-posts-model';
import type {MomentTarget} from '@/lib/social/video-parts';
import {socialProviderLabels,type SocialShell} from '@/lib/social/policy';
import {syncAge,type SyncNetwork} from '@/lib/social/sync-model';
import {SocialBrandMark} from './social-brand-marks';

const names:Record<SyncNetwork,string>={...socialProviderLabels,instagram:'Instagram',facebook:'Facebook'};
/** One colored sign per subject, so each number is recognized before it is read. */
const cardIcons:Record<PerformanceMetric|'followers',[LucideIcon,string]>={views:[Eye,'#2563eb'],reach:[Radar,'#7c3aed'],engagement:[Zap,'#d97706'],followers:[UserPlus,'#059669'],likes:[Heart,'#e11d48'],comments:[MessageCircle,'#0891b2'],shares:[Share2,'#c026d3'],published:[Send,'#ea580c']};
const nowColor='#2563eb',beforeColor='#94a3b8',ink='#475569';
const day=(iso:string)=>new Date(`${iso.slice(0,10)}T12:00:00Z`).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',timeZone:'UTC'});
const monthYear=(iso:string)=>`${iso.slice(5,7)}/${iso.slice(2,4)}`;
const longDay=(iso:string)=>`${day(iso)}/${iso.slice(0,4)}`;
const full=(v:number|null)=>v===null?'não informado':v.toLocaleString('pt-BR');
const list=(n:SyncNetwork[])=>n.map(x=>names[x]).join(', ');
const places=(()=>{try{const f=new Intl.DisplayNames('pt-BR',{type:'region'});return (code:string)=>{try{return f.of(code)??code}catch{return code}}}catch{return (code:string)=>code}})();
const genders:Record<string,string>={F:'Mulheres',M:'Homens',U:'Não informado',female:'Mulheres',male:'Homens',userSpecified:'Outro'};

function Change({value,unit='%'}:{value:number|null;unit?:'%'|''}){
  if(value===null)return null;
  const Icon=value>0?ArrowUp:value<0?ArrowDown:Minus,tone=value>0?'#047857':value<0?'#b91c1c':'#64748b';
  return <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold tabular-nums" style={{color:tone}}><Icon size={12} aria-hidden/><span className="sr-only">{value>0?'subiu':value<0?'caiu':'igual'}</span>{unit&&value>=1000?`${(Math.round(value/100)+1).toLocaleString('pt-BR')}×`:`${Math.abs(value).toLocaleString('pt-BR')}${unit}`}</span>;
}
function Panel({title,icon:[Icon,color],hint,children,className=''}:{title:string;icon:[LucideIcon,string];hint?:ReactNode;children:ReactNode;className?:string}){
  return <section aria-label={title} className={`min-w-0 rounded-xl border border-slate-200 bg-white p-3 ${className}`}><div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900"><Icon size={16} strokeWidth={2.25} aria-hidden style={{color}}/>{title}</h2>{hint&&<p className="text-xs text-slate-500">{hint}</p>}</div>{children}</section>;
}
const Empty=({children}:{children:ReactNode})=><p className="py-4 text-center text-sm text-slate-500">{children}</p>;
function Bars({rows,label=(s:string)=>s}:{rows:Share[];label?:(s:string)=>string}){
  const max=Math.max(...rows.map(r=>r.value),1);
  return <ul className="space-y-1">{rows.slice(0,6).map(r=><li key={r.label} className="grid grid-cols-[minmax(0,1fr)_5rem_2.75rem] items-center gap-2 text-xs"><span className="truncate text-slate-700">{label(r.label)}</span><span className="h-2 overflow-hidden rounded-sm" style={{background:'#eef2f7'}}><span className="block h-full rounded-sm" style={{width:`${r.value/max*100}%`,background:nowColor}}/></span><span className="text-right tabular-nums text-slate-600">{Math.round(r.value)}%</span></li>)}</ul>;
}
function Tip({active,payload,names:titles}:{active?:boolean;payload?:readonly {dataKey?:unknown;value?:unknown;color?:string;payload?:{title?:string}}[];names:Record<string,string>}){
  if(!active||!payload?.length)return null;
  return <div className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs shadow-lg" style={{background:'#fff'}}><p className="mb-0.5 text-slate-500">{payload[0].payload?.title}</p>{payload.filter(p=>titles[String(p.dataKey)]).map(p=><p key={String(p.dataKey)} className="flex items-center gap-1.5 text-slate-800"><span className="h-0.5 w-3" style={{background:p.color}}/>{titles[String(p.dataKey)]}: <b className="tabular-nums">{typeof p.value==='number'?p.value.toLocaleString('pt-BR'):'não informado'}</b></p>)}</div>;
}

const momentColors:Record<MomentTarget,string>={instagram_story:'#c026d3',facebook_story:'#2563eb',whatsapp_status:'#059669'};
/** Stories and Status have their own place: they last a day and each part has its own public. */
function StoriesPanel({data,all,wanted}:{data:StorySummary;all:boolean;wanted:SyncNetwork|''}){
  const networks=data.networks.filter(n=>!wanted||n.target===`${wanted}_story`),views=networks.reduce((a,n)=>a+(n.views??0),0),count=networks.reduce((a,n)=>a+n.stories,0),top=Math.max(1,...networks.map(n=>n.views??0));
  const parts=networks.filter(n=>data.parts[n.target].length),best=data.top.filter(t=>networks.some(n=>n.target===t.target)).slice(0,4);
  // Few days, one bar per day; many, one per month.
  const bars=new Map<string,number>(),byMonth=data.days.length>31;
  for(const d of data.days){const key=byMonth?d.date.slice(0,7):d.date,v=networks.reduce((a,n)=>a+(d.views[n.target]??0),0);if(networks.some(n=>d.views[n.target]!==undefined))bars.set(key,(bars.get(key)??0)+v);}
  const highest=Math.max(1,...bars.values());
  return <Panel icon={[CircleDashed,'#c026d3']} title="Stories e Status" hint={data.since?`contando desde ${longDay(data.since)}`:undefined}>{!networks.length?<Empty>Nenhum Story ou Status neste período. Os próximos entram aqui sozinhos.</Empty>:<>
    <p className="mb-2 text-sm text-slate-700">{networks.some(n=>n.views!==null)?<><b className="text-lg font-semibold tabular-nums text-slate-900">{full(views)}</b> {views===1?'visualização':'visualizações'} em </>:'Ainda sem números de '}{count} {count===1?'Story ou Status':'Stories e Status'}{all?'':' no período'}</p>
    <div className="grid gap-x-6 gap-y-4 lg:grid-cols-3">
      <div><h3 className="mb-1 text-xs font-medium text-slate-500">Por rede</h3><ul className="space-y-2">{networks.map(n=><li key={n.target} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2 text-xs"><SocialBrandMark brand={n.target} size={18}/><span className="min-w-0"><span className="block truncate text-slate-700">{storyNames[n.target]}<span className="text-slate-500"> · {n.stories}</span></span><span className="mt-1 block h-1.5 overflow-hidden rounded-sm" style={{background:'#eef2f7'}}><span className="block h-full rounded-sm" style={{width:`${(n.views??0)/top*100}%`,background:momentColors[n.target]}}/></span>{(n.interactions!==null&&n.interactions>0||n.silent>0)&&<span className="mt-0.5 block text-slate-500">{[n.interactions?`${full(n.interactions)} respostas e reações`:'',n.silent?`${n.silent} ainda sem número`:''].filter(Boolean).join(' · ')}</span>}</span><span className="inline-flex items-baseline gap-1"><b className="text-sm font-semibold tabular-nums text-slate-900" title={full(n.views)}>{compact(n.views)}</b>{n.before!==null&&n.before>0&&n.views!==null&&<Change value={Math.round((n.views-n.before)/n.before*100)}/>}</span></li>)}</ul></div>
      <div><h3 className="mb-1 text-xs font-medium text-slate-500">Quem viu cada parte</h3>{parts.length?<div className="space-y-2">{parts.map(n=>{const list=data.parts[n.target],first=Math.max(1,...list.map(p=>p.views));return <div key={n.target} className="flex items-end gap-1.5"><SocialBrandMark brand={n.target} size={16}/>{list.map(p=><span key={p.part} title={`Parte ${p.part}: ${full(p.views)} visualizações`} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-[11px] text-slate-500"><b className="tabular-nums text-slate-800">{compact(p.views)}</b><span className="flex h-9 w-full items-end overflow-hidden rounded-sm" style={{background:'#f1f5f9'}}><span className="block w-full rounded-sm" style={{height:`${Math.max(4,p.views/first*100)}%`,background:momentColors[n.target]}}/></span>{p.part}ª</span>)}</div>;})}</div>:<p className="text-xs text-slate-500">Aparece quando um vídeo dividido em partes tiver números.</p>}</div>
      <div><h3 className="mb-1 text-xs font-medium text-slate-500">{byMonth?'Por mês':'Por dia'}</h3>{bars.size?<div className="flex h-20 items-end gap-1">{[...bars].map(([key,v])=><span key={key} title={`${byMonth?monthYear(key):day(key)}: ${full(v)} visualizações`} className="flex h-full min-w-0 max-w-12 flex-1 flex-col items-center justify-end gap-0.5 text-[10px] text-slate-500">{bars.size<=8&&<b className="tabular-nums text-slate-800">{compact(v)}</b>}<span className="block w-full rounded-sm" style={{height:`${Math.max(3,v/highest*100)}%`,background:nowColor}}/>{bars.size<=8&&<span>{byMonth?monthYear(key):day(key)}</span>}</span>)}</div>:<p className="text-xs text-slate-500">Os primeiros números chegam em até uma hora.</p>}
        {best.length>0&&<><h3 className="mb-1 mt-3 text-xs font-medium text-slate-500">Mais vistos</h3><ol className="space-y-1">{best.map(t=><li key={`${t.target}:${t.date}`} className="flex items-center gap-2 text-xs"><SocialBrandMark brand={t.target} size={14}/><span className="min-w-0 flex-1 truncate text-slate-700">{t.title}</span><span className="text-slate-500">{day(t.date)}</span><b className="tabular-nums text-slate-900">{compact(t.views)}</b></li>)}</ol></>}</div>
    </div>
    <p className="mt-2 text-xs text-slate-500">O Instagram só informa a partir de 5 pessoas. No Status, o WhatsApp só conta quem deixa a confirmação de leitura ligada.</p></>}</Panel>;
}

/** Posts in WhatsApp groups and channels, one-off and from the routines. */
function WhatsappPanel({data:whole,all}:{data:WhatsappPerformance;all:boolean}){
  const [origin,setOrigin]=useState<'all'|'publication'|'routine'>('all'),data=origin==='all'?whole:whole.byOrigin[origin];
  const totals=([['Postagens',data.posts],['Viram',data.seen],['Cliques',data.clicks],['Pessoas que clicaram',data.clickers],['Voltaram depois',data.returned],['Já são contatos',data.identified],['Responderam',data.answers],['Reações',data.reactions]] as const),top=Math.max(1,...data.places.map(p=>p.seen??0));
  const [page,setPage]=useState(0),pages=Math.ceil(data.places.length/10),shown=data.places.slice(page*10,page*10+10);
  const facts=(p:{seen:number|null;clicks:number|null;answers:number|null})=>[p.seen!==null&&`${compact(p.seen)} viram`,p.clicks!==null&&`${compact(p.clicks)} ${p.clicks===1?'clique':'cliques'}`,p.answers!==null&&`${compact(p.answers)} ${p.answers===1?'resposta':'respostas'}`].filter(Boolean).join(' · ');
  return <Panel icon={[Users,'#059669']} title="Grupos e canais do WhatsApp" hint={whole.since?`contando desde ${longDay(whole.since)}`:undefined}>{whole.publications>0&&whole.routines>0&&<div role="group" aria-label="Origem das postagens" className="mb-3 flex flex-wrap gap-1.5">{([['all','Tudo'],['publication','Publicações'],['routine','Rotinas']] as const).map(([v,name])=><button key={v} type="button" aria-pressed={origin===v} className="ch-mini" onClick={()=>{setOrigin(v);setPage(0);}}>{name}</button>)}</div>}{!data.posts?<Empty>Nenhuma postagem em grupos ou canais{all?'':' neste período'}. As próximas entram aqui sozinhas.</Empty>:<>
    <dl className="mb-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-8">{totals.map(([name,v])=><div key={name} className="min-w-0"><dt className="truncate text-xs text-slate-500" title={name}>{name}</dt><dd className="text-lg font-semibold tabular-nums text-slate-900">{compact(v)}</dd></div>)}</dl>
    <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2">
      <div><h3 className="mb-1 text-xs font-medium text-slate-500">Por grupo e canal</h3><ul className="space-y-2">{shown.map(p=><li key={p.id} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-2 text-xs"><SocialBrandMark brand={p.kind==='channel'?'whatsapp_channel':'whatsapp_groups'} size={18}/><span className="min-w-0"><span className="block truncate text-slate-700">{p.name}<span className="text-slate-500"> · {p.posts} {p.posts===1?'postagem':'postagens'}{p.audience?` · ${full(p.audience)} pessoas`:''}</span></span><span className="mt-1 block h-1.5 overflow-hidden rounded-sm" style={{background:'#eef2f7'}}><span className="block h-full rounded-sm" style={{width:`${(p.seen??0)/top*100}%`,background:'#059669'}}/></span></span><span className="text-right tabular-nums text-slate-800">{facts(p)||'—'}</span></li>)}</ul>
        {pages>1&&<div className="mt-2 flex items-center gap-2 text-xs text-slate-600"><button type="button" className="ch-mini" disabled={!page} onClick={()=>setPage(page-1)}>Anterior</button>{page+1} de {pages}<button type="button" className="ch-mini" disabled={page>=pages-1} onClick={()=>setPage(page+1)}>Próxima</button></div>}</div>
      <div><h3 className="mb-1 text-xs font-medium text-slate-500">Melhores postagens</h3>{data.top.length?<ol className="space-y-1.5">{data.top.map(t=><li key={t.key} className="flex items-center gap-2 text-xs"><span className="min-w-0 flex-1"><span className="block truncate text-slate-700">{t.title}</span><span className="text-slate-500">{day(t.date.slice(0,10))} · {t.places} {t.places===1?'lugar':'lugares'}</span></span><span className="text-right tabular-nums text-slate-900">{facts(t)}</span></li>)}</ol>:<p className="text-xs text-slate-500">Ainda sem cliques, respostas ou leituras.</p>}
        <p className="mt-2 text-xs text-slate-500">{data.publications} {data.publications===1?'publicação avulsa':'publicações avulsas'} e {data.routines} de rotinas.</p></div>
    </div><p className="mt-2 text-xs text-slate-500">O traço quer dizer que o WhatsApp não informou. Só conta quem deixa a confirmação de leitura ligada. Voltaram depois: quem clicou e apareceu de novo quatro horas ou mais depois.</p></>}</Panel>;
}
/** What each automation brings back, so the owner knows which ones to keep. */
function RoutinesPanel({rows,all}:{rows:RoutineResult[];all:boolean}){
  const [page,setPage]=useState(0),pages=Math.ceil(rows.length/10),top=Math.max(1,...rows.map(r=>(r.clicks??0)+(r.answers??0)));
  const cells=(r:RoutineResult)=>[['Viram',r.seen],['Cliques',r.clicks],['Clicaram',r.clickers],['Voltaram',r.returned],['Respostas',r.answers],['Stories',r.storyViews]] as const;
  return <Panel icon={[Repeat,'#7c3aed']} title="Rotinas" hint="o que cada automação trouxe">{!rows.length?<Empty>Nenhuma rotina postou{all?' ainda':' neste período'}.</Empty>:<>
    <ul className="divide-y divide-slate-100">{rows.slice(page*10,page*10+10).map(r=><li key={r.id} className="grid gap-x-4 gap-y-1.5 py-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center">
      <div className="min-w-0"><p className="flex items-center gap-2 text-sm"><span className="truncate font-medium text-slate-900">{r.name}</span><span className={`shrink-0 rounded px-1.5 text-[11px] font-medium ${r.active?'bg-emerald-50 text-emerald-800':'bg-slate-100 text-slate-600'}`}>{r.active?'Ativa':'Parada'}</span></p>
        <p className="truncate text-xs text-slate-500">{[r.posts>0&&`${r.posts} ${r.posts===1?'postagem':'postagens'}`,r.stories>0&&`${r.stories} em Stories e Status`,r.bestPlace&&`melhor lugar: ${r.bestPlace}`].filter(Boolean).join(' · ')}</p>
        <span className="mt-1 block h-1.5 overflow-hidden rounded-sm" style={{background:'#eef2f7'}}><span className="block h-full rounded-sm" style={{width:`${((r.clicks??0)+(r.answers??0))/top*100}%`,background:'#7c3aed'}}/></span></div>
      <div><dl className="grid grid-cols-6 gap-1">{cells(r).map(([name,v])=><div key={name} className="min-w-0"><dt className="truncate text-[11px] text-slate-500" title={name}>{name}</dt><dd className="text-sm font-semibold tabular-nums text-slate-900">{compact(v)}</dd></div>)}</dl>
        {r.options.length>0&&<p className="mt-0.5 truncate text-xs text-slate-600">Mais escolhidas: {r.options.slice(0,3).map(o=>`${o.label} (${o.count})`).join(', ')}</p>}</div></li>)}</ul>
    {pages>1&&<div className="mt-2 flex items-center gap-2 text-xs text-slate-600"><button type="button" className="ch-mini" disabled={!page} onClick={()=>setPage(page-1)}>Anterior</button>{page+1} de {pages}<button type="button" className="ch-mini" disabled={page>=pages-1} onClick={()=>setPage(page+1)}>Próxima</button></div>}
    <p className="mt-2 text-xs text-slate-500">Clicaram é o número de pessoas que chegaram ao destino do botão ou do link.</p></>}</Panel>;
}

export function SocialPerformanceView({data,busy=false,onPeriod,now}:{data:Performance;busy?:boolean;onPeriod:(days:number)=>void;now:number}){
  const [wanted,setWanted]=useState<SyncNetwork|''>(''),[metric,setMetric]=useState<PerformanceMetric>('views');
  const network=data.networks.some(n=>n.network===wanted)?wanted:'',shown=network?data.networks.filter(n=>n.network===network):data.networks;
  const totals=Object.fromEntries(performanceMetrics.map(m=>[m,performanceTotal(shown,m)])) as Record<PerformanceMetric,ReturnType<typeof performanceTotal>>;
  const chart=performanceChart(shown,metric,data.from,data.all).map((p,i,all)=>data.days>400?{...p,label:monthYear(p.date),title:monthYear(p.date)}:{...p,label:day(p.date),title:all.length!==data.days?`Semana de ${day(p.date)}`:day(p.date)});
  const counted=shown.filter(n=>n.followers!==null),followers=counted.length?counted.reduce((a,n)=>a+n.followers!,0):null,moved=counted.filter(n=>n.followersChange!==null);
  const best=topPosts(shown),slots=bestSlots(shown),reading=shown.filter(n=>n.state==='reading').map(n=>n.network),failed=shown.filter(n=>n.state==='failed').map(n=>n.network);
  const updated=shown.map(n=>n.updatedAt).filter((v):v is string=>Boolean(v)).sort()[0]??null,t=totals[metric],atPost=shown.filter(n=>n.perPost.includes(metric)).map(n=>n.network);
  const ranking=data.networks.map(n=>({n,t:performanceTotal([n],metric)})).sort((a,b)=>(b.t.value??-1)-(a.t.value??-1)),top=Math.max(...ranking.map(r=>r.t.value??0),1);
  const retention=shown.filter(n=>n.retention.length),watched=shown.filter(n=>n.averageWatchSeconds!==null),audience=shown.filter(n=>n.audience.age?.length||n.audience.gender?.length||n.audience.country?.length);
  const cards:{key:PerformanceMetric|'followers';label:string;value:number|null;change:number|null;unit?:''}[]=[
    ...(['views','reach','engagement'] as const).map(key=>({key,label:performanceLabels[key],...totals[key]})),
    {key:'followers',label:'Seguidores',value:followers,change:moved.length?moved.reduce((a,n)=>a+n.followersChange!,0):null,unit:''},
    ...(['likes','comments','shares','published'] as const).map(key=>({key,label:performanceLabels[key],...totals[key]}))];
  return <div className={`space-y-3 ${busy?'opacity-60':''}`} aria-busy={busy}>
    <h1 className="sr-only">Desempenho das redes sociais</h1>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div role="group" aria-label="Rede" className="flex flex-wrap gap-1.5"><button type="button" aria-pressed={!network} onClick={()=>setWanted('')} className="ch-mini">Todas</button>{data.networks.map(n=><button key={n.network} type="button" aria-label={names[n.network]} title={names[n.network]} aria-pressed={network===n.network} onClick={()=>setWanted(n.network)} className="ch-mini ch-mini-icon"><SocialBrandMark brand={n.network} size={18}/></button>)}</div>
      <div role="group" aria-label="Período" className="flex flex-wrap gap-1 sm:ml-auto sm:gap-1.5">{performancePeriods.map(p=><button key={p.days} type="button" aria-pressed={(data.all?0:data.days)===p.days} onClick={()=>onPeriod(p.days)} aria-label={p.label} className="ch-mini max-sm:!px-2.5">{p.days?p.label:<><span className="sm:hidden">Tudo</span><span className="max-sm:hidden">{p.label}</span></>}</button>)}</div>
    </div>
    <p className="text-xs text-slate-500">{network?names[network]:'Todas as redes'} · {data.all?`todo o período, de ${longDay(data.from)} a ${longDay(data.to)}`:<>{day(data.from)} a {day(data.to)}, comparado aos {data.days===365?'12 meses':`${data.days} dias`} anteriores</>}{updated&&` · atualizado ${syncAge(updated,now)}`}{reading.length>0&&<b className="font-medium text-blue-700"> · buscando histórico: {list(reading)}</b>}{failed.length>0&&<b className="font-medium text-amber-800"> · tentando de novo: {list(failed)}</b>}</p>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{cards.map(c=>{
      const [Icon,color]=cardIcons[c.key],inner=<><span className="flex items-center gap-1.5 text-xs text-slate-600"><Icon size={14} strokeWidth={2.25} aria-hidden className="shrink-0" style={{color}}/><span className="truncate">{c.label}</span></span><span className="mt-0.5 flex items-baseline justify-between gap-1"><b className="text-lg font-semibold leading-6 tabular-nums text-slate-900" title={full(c.value)}>{compact(c.value)}</b><Change value={c.change} unit={c.unit??'%'}/></span></>;
      const shape='ch-tight min-w-0 rounded-lg border px-3 py-2 text-left';
      return c.key==='followers'?<div key={c.key} className={`${shape} border-slate-200 bg-white`}>{inner}</div>
        :<button key={c.key} type="button" aria-pressed={metric===c.key} onClick={()=>setMetric(c.key as PerformanceMetric)} className={shape} style={metric===c.key?{borderColor:nowColor,background:'#eff6ff'}:{borderColor:'#e2e8f0',background:'#fff'}}>{inner}</button>;})}</div>
    <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel icon={[TrendingUp,'#2563eb']} title={`Evolução · ${performanceLabels[metric]}`} hint={<span className="inline-flex gap-3"><span className="inline-flex items-center gap-1"><span className="h-0.5 w-3" style={{background:nowColor}}/>{data.all?'Por mês':'Agora'}</span>{!data.all&&<span className="inline-flex items-center gap-1"><span className="w-3 border-t-2 border-dashed" style={{borderColor:beforeColor}}/>Antes</span>}</span>}>
        {t.value===null?<Empty>{network?names[network]:'Nenhuma rede'} não informa {performanceLabels[metric].toLowerCase()}.</Empty>:
        <div className="h-52" role="img" aria-label={`${performanceLabels[metric]}: ${full(t.value)} no período`}><ResponsiveContainer width="100%" height="100%"><ComposedChart data={chart} margin={{top:6,right:6,left:0,bottom:0}}>
          <CartesianGrid vertical={false} stroke="#eef2f7"/><XAxis dataKey="label" tick={{fontSize:11,fill:ink}} tickLine={false} axisLine={false} minTickGap={28}/><YAxis width={42} tick={{fontSize:11,fill:ink}} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v:number)=>compact(v)}/>
          <Tooltip content={<Tip names={data.all?{now:performanceLabels[metric]}:{now:'Agora',before:'Período anterior'}}/>} cursor={{stroke:'#cbd5e1'}}/>
          {!data.all&&<Line dataKey="before" stroke={beforeColor} strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false}/>}<Area dataKey="now" stroke={nowColor} strokeWidth={2} fill={nowColor} fillOpacity={.1} dot={false} activeDot={{r:4}} isAnimationActive={false}/>
        </ComposedChart></ResponsiveContainer></div>}
        <p className="mt-1 text-xs text-slate-500">{[metric==='reach'&&t.value!==null&&'Alcance somado: a mesma pessoa pode contar em mais de um dia ou rede.',t.value!==null&&t.missing.length>0&&`Não informado por: ${list(t.missing)}.`,!data.all&&t.partial.length>0&&`Só parte do período: ${list(t.partial)}.`,atPost.length>0&&metric!=='published'&&`${list(atPost)}: contado no dia da publicação.`].filter(Boolean).join(' ')}</p>
      </Panel>
      <Panel icon={[ChartColumn,'#7c3aed']} title="Redes lado a lado" hint={performanceLabels[metric]}><ul className="space-y-0.5">{ranking.map(({n,t})=><li key={n.network}><button type="button" onClick={()=>setWanted(network===n.network?'':n.network)} aria-pressed={network===n.network} title={`${names[n.network]}: ${full(t.value)}`} className="ch-tight grid w-full grid-cols-[1.25rem_minmax(0,1fr)_3.75rem_3.25rem] items-center gap-2 rounded-md px-1 py-1.5 text-left hover:bg-slate-50" style={network&&network!==n.network?{opacity:.45}:undefined}>
        <SocialBrandMark brand={n.network} size={18}/><span className="min-w-0"><span className="block truncate text-xs text-slate-700">{names[n.network]}{n.followers!==null&&<span className="text-slate-500"> · {compact(n.followers)} seg.</span>}</span><span className="mt-1 block h-1.5 overflow-hidden rounded-sm" style={{background:'#eef2f7'}}><span className="block h-full rounded-sm" style={{width:`${(t.value??0)/top*100}%`,background:nowColor}}/></span></span><b className="text-right text-sm font-semibold tabular-nums text-slate-900">{compact(t.value)}</b><span className="flex justify-end"><Change value={t.change}/></span></button></li>)}</ul></Panel>
      {data.stories&&(!network||data.stories.networks.some(n=>n.target===`${network}_story`))&&<div className="min-w-0 lg:col-span-2"><StoriesPanel data={data.stories} all={Boolean(data.all)} wanted={network}/></div>}
      {data.whatsapp&&!network&&<div className="min-w-0 lg:col-span-2"><WhatsappPanel data={data.whatsapp} all={Boolean(data.all)}/></div>}
      {data.whatsapp&&!network&&<div id="rotinas" className="min-w-0 scroll-mt-4 lg:col-span-2"><RoutinesPanel rows={data.whatsapp.byRoutine} all={Boolean(data.all)}/></div>}
      <Panel icon={[Trophy,'#d97706']} title="Melhores publicações" hint="por visualizações">{best.length?<ol className="divide-y divide-slate-100">{best.map(p=><li key={`${p.network}:${p.id}`} className="flex items-center gap-2 py-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- addresses of the networks, already checked when stored */}
        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md" style={{background:'#eef2f7'}}>{p.thumb&&<img src={p.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" onError={e=>{e.currentTarget.style.display='none'}}/>}</span>
        <SocialBrandMark brand={p.network} size={16}/><span className="min-w-0 flex-1"><span className="block truncate text-sm text-slate-800">{p.title}</span><span className="block text-xs text-slate-500">{data.all?longDay(p.date):day(p.date)}{p.engagement!==null&&` · ${compact(p.engagement)} interações`}</span></span><b className="text-sm font-semibold tabular-nums text-slate-900">{compact(p.views)}</b>
        {p.permalink&&<a href={p.permalink} target="_blank" rel="noreferrer" aria-label={`Abrir no ${names[p.network]}: ${p.title}`} className="ch-mini ch-mini-icon"><ExternalLink size={14}/></a>}</li>)}</ol>:<Empty>Nenhuma publicação com números neste período.</Empty>}</Panel>
      <Panel icon={[Clock,'#0891b2']} title="Melhores dias e horários" hint={`${data.all?'todo o período':'últimos 12 meses'} · mais forte é melhor`}>{slots.cells.length?<><p className="mb-2 text-xs text-slate-600">{slots.best?<>Melhor: <b className="text-slate-900">{weekdays[slots.best.weekday]}, {blocks[slots.best.block]}</b> · média de {compact(slots.best.average)} visualizações por post</>:'Ainda há poucas publicações para apontar o melhor horário.'}</p>
        <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] gap-0.5 text-center text-[11px] text-slate-500"><span/>{weekdays.map(w=><span key={w}>{w}</span>)}{blocks.map((b,i)=><div key={b} className="contents"><span className="self-center text-left tabular-nums">{b}</span>{weekdays.map((w,d)=>{const c=slots.cells.find(x=>x.weekday===d&&x.block===i),text=`${w}, ${b}: ${c?`média de ${compact(c.average)} em ${c.posts} post${c.posts>1?'s':''}`:'sem publicações'}`;return <span key={w} title={text} className="h-5 rounded-sm" style={{background:c?nowColor:'#f1f5f9',opacity:c?.15+(slots.best&&c.posts<2?0:.85*(slots.max?Math.min(1,c.average/slots.max):0)):1}}><span className="sr-only">{text}</span></span>;})}</div>)}</div></>:<Empty>Os horários aparecem depois das primeiras publicações.</Empty>}</Panel>
      <Panel icon={[PlayCircle,'#e11d48']} title="Retenção dos vídeos" hint={retention.length?`${list(retention.map(n=>n.network))} · 5 vídeos mais vistos`:undefined}>{retention.length?<div className="h-40" role="img" aria-label="Quanto do público continua em cada parte do vídeo"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={retention[0].retention.map(r=>({x:Number(r.label),value:r.value,title:`${r.label}% do vídeo`}))} margin={{top:6,right:10,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="#eef2f7"/><XAxis dataKey="x" type="number" domain={[0,100]} ticks={[0,25,50,75,100]} tickFormatter={(v:number)=>`${v}%`} tick={{fontSize:11,fill:ink}} tickLine={false} axisLine={false}/><YAxis width={42} tickFormatter={(v:number)=>`${v}%`} tick={{fontSize:11,fill:ink}} tickLine={false} axisLine={false}/><Tooltip content={<Tip names={{value:'Ainda assistindo (%)'}}/>} cursor={{stroke:'#cbd5e1'}}/><Area dataKey="value" stroke={nowColor} strokeWidth={2} fill={nowColor} fillOpacity={.1} isAnimationActive={false}/></ComposedChart></ResponsiveContainer></div>:!watched.length&&<Empty>{network?names[network]:'Suas redes'} ainda não informou retenção neste período.</Empty>}
        {watched.length>0&&<p className="mt-1 text-xs text-slate-600">Tempo médio assistido: {watched.map(n=>`${names[n.network]} ${n.averageWatchSeconds!.toLocaleString('pt-BR')} s`).join(' · ')}</p>}</Panel>
      <Panel icon={[Users,'#059669']} title="Público" hint={audience.length?list(audience.map(n=>n.network)):undefined}>{audience.length?<div className="space-y-3">{audience.map((n:NetworkPerformance)=><div key={n.network} className="grid gap-3 sm:grid-cols-2">{audience.length>1&&<p className="text-xs font-semibold text-slate-700 sm:col-span-2">{names[n.network]}</p>}{n.audience.age?.length?<div><p className="mb-1 text-xs text-slate-500">Idade</p><Bars rows={n.audience.age}/></div>:null}{n.audience.gender?.length?<div><p className="mb-1 text-xs text-slate-500">Gênero</p><Bars rows={n.audience.gender} label={s=>genders[s]??s}/></div>:null}{n.audience.country?.length?<div><p className="mb-1 text-xs text-slate-500">País</p><Bars rows={n.audience.country} label={places}/></div>:null}</div>)}</div>:<Empty>As redes só mostram idade e gênero com mais público. No Instagram, a partir de 100 seguidores.</Empty>}</Panel>
    </div>
  </div>;
}

export function SocialPerformance({companyId,shell}:{companyId:string;shell:SocialShell}){
  const [days,setDays]=useState(0),[data,setData]=useState<Performance|null>(null),[error,setError]=useState(''),[now,setNow]=useState(()=>Date.now()),[round,setRound]=useState(0);
  useEffect(()=>{
    const c=new AbortController();
    void (async()=>{try{
      const r=await fetch(`/api/dashboard/social/performance?shell=${shell}&days=${days}&companyId=${encodeURIComponent(companyId)}`,{cache:'no-store',signal:c.signal}),b=await r.json();
      if(!r.ok)throw Error(b.error||'Não foi possível abrir o desempenho.');
      if(!c.signal.aborted){setData(b);setError('');setNow(Date.now());}
    }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'Não foi possível abrir o desempenho.');}})();
    return()=>c.abort();
  },[companyId,shell,days,round]);
  const reading=Boolean(data?.networks.some(n=>n.state==='reading'));
  useEffect(()=>{if(!reading)return;const t=setInterval(()=>setRound(r=>r+1),20_000);return()=>clearInterval(t);},[reading]);
  if(error&&!data)return <div role="alert" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><span className="flex-1">{error}</span><button type="button" onClick={()=>setRound(r=>r+1)} className="ch-mini">Tentar de novo</button></div>;
  if(!data)return <p role="status" className="py-10 text-center text-sm text-slate-500">Abrindo o desempenho…</p>;
  if(!data.networks.length)return <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600"><p>Conecte uma rede para ver seus resultados aqui.</p><a href={shell==='admin'?'/admin/conexoes':'/dashboard/integracoes#redes-sociais'} className="ch-mini ch-mini-primary mt-3">Conectar rede</a></div>;
  return <SocialPerformanceView data={data} now={now} busy={(data.all?0:data.days)!==days} onPeriod={setDays}/>;
}
