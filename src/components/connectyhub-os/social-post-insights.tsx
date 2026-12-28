'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { metricsDue } from '@/lib/social/sync-model';
import { LabelIcon } from "@/components/connectyhub-os/panel-tabs";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid } from 'recharts';
import { RefreshCw, ExternalLink, Heart, MessageCircle, Share2, Bookmark, Repeat2 } from 'lucide-react';
import { validSocialId, aggregateInsights, compareObservationSeries, formatInsightValue, metricNames, type InsightKey, type SocialInsight } from '@/lib/social/insights-model';
import type { Target } from '@/lib/social/publishing-policy';
import type { SocialShell } from '@/lib/social/policy';
import type { InboxMedia } from '@/lib/meta/inbox-model';
import { SocialBrandMark } from './social-brand-marks';
import { SocialAdvancedInsights } from './social-advanced-insights';
import { publicationEmbed } from '@/lib/social/publication-preview';
import { SocialPublicationPreview } from './social-publication-preview';
import { SocialInsightComparison } from './social-insight-comparison';

export type InsightDestination = { network: Target; id: string | null; status: string; caption: string; media: InboxMedia[]; permalink: string | null; timestamp: string };
const names: Record<Target, string> = { threads:'Threads', x:'X', linkedin:'LinkedIn', facebook: 'Facebook', facebook_story: 'Facebook Stories', instagram: 'Instagram', instagram_story: 'Instagram Stories', youtube: 'YouTube', tiktok: 'TikTok', whatsapp_status: 'WhatsApp Status', whatsapp_groups: 'WhatsApp Grupos', whatsapp_channel: 'Canal do WhatsApp' };
const statuses: Record<string, string> = { published: 'Publicada', processing: 'Processando na rede', queued: 'Na fila', failed: 'Falhou', cancelled: 'Cancelada', uncertain: 'Conferir na rede', draft: 'Rascunho' };
const readMoment = (at: string) => { const d = new Date(at), time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? `às ${time}` : `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${time}`; };
const detailKeys: InsightKey[] = ['reach','interactions','watchSeconds','averageWatchSeconds','skipRate','subscribers','facebookViews','crosspostedViews'];
const engagementKeys = [{key:'likes',Icon:Heart},{key:'comments',Icon:MessageCircle},{key:'shares',Icon:Share2},{key:'saved',Icon:Bookmark},{key:'reposts',Icon:Repeat2}] as const;
const overviewKeys: InsightKey[] = ['views', 'commonInteractions', 'comments', 'shares'];
const colors: Record<Target, string> = { threads:'#334155',x:'#111827',linkedin:'#0a66c2',instagram: '#a21caf', instagram_story: '#c026d3', facebook: '#2563eb', facebook_story: '#3b82f6', tiktok: '#0f766e', youtube: '#dc2626', whatsapp_status: '#16a34a', whatsapp_groups: '#15803d', whatsapp_channel: '#15803d' };
const insightCapableTargets: readonly Target[] = ['facebook', 'instagram', 'youtube', 'tiktok','threads','x','linkedin'];
const button = 'inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:opacity-50';

export function SocialPostInsights({ companyId, shell, destinations }: { companyId: string; shell: SocialShell; destinations: InsightDestination[] }) {
  const [section,setSection]=useState<'overview'|'engagement'|'audience'>('overview');
  const [tab, setTab] = useState<Target | 'total'>('total');
  const [data, setData] = useState<Record<string, SocialInsight>>({}), [errors, setErrors] = useState<Record<string, string>>({}), [loading, setLoading] = useState(false);
  const panelId = useId();
  const refs = destinations.filter(d => d.id && validSocialId(d.network, d.id) && d.status === 'published' && insightCapableTargets.includes(d.network)).map(d => `${d.network}:${d.id}`).join(',');
  const dates = useRef(new Map<string, string>()), asked = useRef(new Map<string, number>()), ask = useRef<(fresh: boolean, only?: string[]) => void>(() => undefined);
  useEffect(() => { dates.current = new Map(destinations.map(d => [`${d.network}:${d.id}`, d.timestamp])); }, [destinations]);
  useEffect(() => {
    const controller = new AbortController();
    setErrors({}); setData({});
    const read = (fresh: boolean, only = refs.split(',').filter(Boolean)) => {
      if (!only.length) return;
      only.forEach(ref => asked.current.set(ref, Date.now()));
      setLoading(true);
      void Promise.all(only.map(async ref => {
      const split = ref.indexOf(':'), network = ref.slice(0, split), id = ref.slice(split + 1);
      try {
        const response = await fetch(`/api/dashboard/social/insights?shell=${shell}&companyId=${encodeURIComponent(companyId)}&network=${network}&ids=${encodeURIComponent(id)}&detail=1${fresh ? '&fresh=1' : ''}`, { cache: 'no-store', signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw Error(result.error || 'Não foi possível consultar esta rede.');
        if (!controller.signal.aborted) { setErrors(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== ref))); setData(current => ({ ...current, ...Object.fromEntries(Object.entries(result.insights as Record<string, SocialInsight>).map(([key, value]) => [`${network}:${key}`, value])) })); }
      } catch (error) { if (!controller.signal.aborted) setErrors(current => ({ ...current, [ref]: error instanceof Error ? error.message : 'Consulta indisponível.' })); }
    })).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    };
    ask.current = read; read(false);
    // While it is open the numbers renew by themselves; hidden, nothing is asked.
    const due = () => { if (!document.hidden) read(false, refs.split(',').filter(Boolean).filter(ref => metricsDue(ref.slice(0, ref.indexOf(':')) as Target, dates.current.get(ref), asked.current.get(ref), Date.now()))); };
    const timer = setInterval(due, 60_000);
    document.addEventListener('visibilitychange', due);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', due); };
  }, [companyId, shell, refs]);
  const selected = destinations.filter(d => tab === 'total' || tab === d.network);
  const values = selected.flatMap(d => { const v = data[`${d.network}:${d.id}`]; return v ? [v] : []; });
  const [previewNetwork,setPreviewNetwork]=useState<Target|null>(null);
  const preview = selected.find(d=>d.network===previewNetwork) ?? selected.find(d=>d.media.length>1) ?? selected.find(d=>d.media.some(m=>m.type==='video'&&m.url)) ?? selected.find(d=>publicationEmbed(d.network,d.id)) ?? selected.find(d=>d.media.length) ?? destinations.find(d=>d.media.some(m=>m.type==='video'&&m.url)) ?? selected[0];
  const comparison = compareObservationSeries(values);
  return <div className="mt-4 min-w-0 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="tablist" aria-label="Resultados por rede" className="flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
        {(['total', ...new Set(destinations.map(d => d.network))] as const).map(network => <button key={network} type="button" role="tab" aria-selected={tab === network} aria-controls={panelId} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm ${tab === network ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`} onClick={() => setTab(network)}>{network !== 'total' && <SocialBrandMark brand={network} size={16}/>} {network === 'total' ? 'Todas as redes' : names[network]}</button>)}
      </div>
      <button type="button" className={button} disabled={loading} title="Busca números novos na rede. Lidos há menos de 5 minutos (no X, 1 hora) não são pedidos de novo." onClick={() => ask.current(true)}><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/>{loading ? 'Consultando' : 'Recarregar'}</button>
    </div>
    <nav aria-label="Tipo de análise" className="flex gap-2 border-b">{([{id:'overview',label:'Visão geral'},{id:'engagement',label:'Engajamento'},{id:'audience',label:'Público'}] as const).map(item=><button key={item.id} aria-current={section===item.id?'page':undefined} className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium ${section===item.id?'border-blue-600 text-blue-700':'border-transparent text-slate-500'}`} onClick={()=>setSection(item.id)}><LabelIcon label={item.label} />{item.label}</button>)}</nav>
    <div role="tabpanel" id={panelId} className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        <div><h3 className="font-semibold">{tab === 'total' ? 'Desempenho das redes selecionadas' : `Desempenho no ${names[tab]}`}</h3><p className="mt-1 text-xs text-slate-500">Contadores desde a publicação e relatórios com o período indicado em cada rede. As visualizações não representam pessoas únicas entre plataformas.</p></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {overviewKeys.map(key => {
            const summary = aggregateInsights(values, selected.length, key);
            const value = tab !== 'total' ? values[0]?.values[key] ?? null : summary.value;
            return <div key={key} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3"><p className="text-xs text-slate-600">{metricNames[key]}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{loading && !values.length ? '…' : tab === 'total' && summary.individualOnly ? 'Por rede' : formatInsightValue(key, value)}</p><p className="mt-2 text-xs text-slate-500">{tab === 'total' ? summary.label : value === null ? 'Não informado pela rede' : 'Informado pela rede'}</p></div>;
          })}
        </div>
        {tab === 'total' && <p className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">Curtidas + comentários usa a mesma soma nas redes com dados disponíveis. Alcance, médias e interações próprias de cada plataforma ficam por rede. Totais parciais incluem somente os dados disponíveis; ausência de informação não significa zero.</p>}
        {section==='engagement'&&<div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{engagementKeys.map(({key,Icon})=>{const summary=aggregateInsights(values,selected.length,key);return <div key={key} className="rounded-xl bg-slate-50 p-3"><Icon size={19} className="mb-2 text-blue-600"/><p className="text-xl font-semibold">{formatInsightValue(key,tab==='total'?summary.value:values[0]?.values[key]??null)}</p><p className="mt-1 text-xs text-slate-500">{metricNames[key]}</p><p className="mt-1 text-xs text-slate-500">{summary.label}</p></div>;})}</div>}
        {section==='engagement'&&selected.length===1&&values[0]&&<section className="space-y-3 rounded-xl border p-4"><h4 className="font-semibold">Interações deste conteúdo</h4>{engagementKeys.map(({key})=>{const value=values[0].values[key],max=Math.max(1,...engagementKeys.map(k=>values[0].values[k.key]??0));return <div key={key} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-xs"><span>{metricNames[key]}</span><div className="h-3 overflow-hidden rounded bg-slate-100">{value!=null&&<div className="h-full rounded bg-blue-600" style={{width:`${value/max*100}%`}}/>}</div><strong className="text-right">{formatInsightValue(key,value)}</strong></div>;})}<p className="text-xs text-slate-500">Contagens informadas pela rede. Não representa retenção por trecho do vídeo.</p></section>}
        {section!=='audience'&&selected.length>1&&<SocialInsightComparison insights={values} expected={selected.length} loading={loading}/>}
        {section==='audience'&&<p className="text-sm text-slate-600">Público deste conteúdo, separado por rede. Percentuais de redes diferentes não são somados. Algumas redes limitam os relatórios por privacidade ou volume de dados.</p>}
        {section==='overview' && tab === 'total' && comparison.points.length > 1 && <section className="rounded-xl border border-slate-200 p-4"><h4 className="font-semibold">Evolução das visualizações</h4><p className="mt-1 text-xs text-slate-500">Coletas da ConnectyHub · {comparison.networks.length} de {selected.length} redes. A soma usa apenas coletas no mesmo horário; intervalos sem dados ficam em branco.</p><div className="mt-4 h-60 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 500, height: 240 }}><LineChart data={comparison.points}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{ fontSize: 11 }}/><YAxis width={45} tick={{ fontSize: 11 }}/><Tooltip/><Legend/><Line type="linear" dataKey="total" name={comparison.networks.length < selected.length ? 'Total parcial' : 'Total'} stroke="#64748b" strokeWidth={2} dot={false} connectNulls={false}/>{comparison.networks.map(network => <Line key={network} type="linear" dataKey={network} name={names[network]} stroke={colors[network]} dot={false} connectNulls={false}/>)}</LineChart></ResponsiveContainer></div></section>}
        {selected.map(destination => {
          const key = `${destination.network}:${destination.id}`, insight = data[key];
          return <section key={destination.network} className="space-y-3 rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="flex items-center gap-2 font-semibold"><SocialBrandMark brand={destination.network} size={20}/>{names[destination.network]}</h4><span className="text-xs text-slate-500">{statuses[destination.status] ?? destination.status}{insight && ` · lido ${readMoment(insight.fetchedAt)}`}</span></div>
            {errors[key] && <p role="status" className="text-sm text-amber-800">{errors[key]}</p>}
            {insight?.refreshError && <p role="status" className="text-sm text-amber-800">{insight.refreshError}</p>}
            {insight?.unavailableReason && <p className="text-sm text-amber-800">{insight.unavailableReason}</p>}
            {!!insight?.missingPermissions.length && <p className="text-sm text-amber-800">Algumas estatísticas dependem de autorização adicional da rede. A permissão de publicar permanece separada. Confira em Contas conectadas.</p>}
            {destination.status === 'published' && destination.network === 'tiktok' && (!destination.id || !validSocialId('tiktok', destination.id)) && <p className="text-sm text-slate-600">Publicação confirmada. O TikTok não disponibilizou um identificador público para consultar as métricas deste vídeo privado.</p>}
            {destination.status !== 'published' && <p className="text-sm text-slate-500">As métricas serão consultadas quando a publicação for confirmada nesta rede.</p>}
            {insight && section!=='audience' && <>
              <div className="flex flex-wrap gap-x-5 gap-y-3 border-y border-slate-100 py-3">{engagementKeys.map(({key,Icon})=><div key={key} title={metricNames[key]} className="flex items-center gap-1.5 text-sm"><Icon size={16} className="text-slate-500"/><span className="sr-only">{metricNames[key]}: </span><strong>{formatInsightValue(key,insight.values[key])}</strong></div>)}</div>
              <dl className="grid grid-cols-2 gap-3">{detailKeys.filter(k=>typeof insight.values[k]==='number').map(k=><div key={k}><dt className="text-xs text-slate-500">{metricNames[k]}</dt><dd className="mt-1 font-semibold">{formatInsightValue(k,insight.values[k])}</dd></div>)}</dl>
              {insight.values.crosspostedViews!=null&&<p className="text-xs text-slate-500">As visualizações cruzadas já incluem Instagram e Facebook. São exibidas para contexto e não são somadas novamente ao total.</p>}
            </>}
            {insight&&<div className="text-xs text-slate-500"><div className="cursor-pointer">Sobre estes dados</div><p className="mt-2">Consultado em {new Date(insight.fetchedAt).toLocaleString('pt-BR')}. Com esta tela aberta, publicações dos últimos 2 dias são lidas de novo a cada 15 minutos e as outras a cada hora; o X, só quando você abre ou recarrega. A rede pode demorar mais para contar.</p>{insight.rangeMetrics?.length?<p className="mt-2">Analytics de {insight.since} até {insight.until}: {insight.rangeMetrics.map(k=>metricNames[k]).join(', ')}. Calendário do Pacífico; últimos dias podem estar incompletos.</p>:null}</div>}
            {section==='overview'&&(insight?.series && insight.series.length > 1 ? <div><h5 className="text-sm font-medium">{insight.seriesKind === 'daily' ? 'Visualizações por dia (até 12 meses)' : 'Evolução observada das visualizações'}</h5><div className="mt-3 h-52 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 500, height: 208 }}><LineChart data={insight.series}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tick={{ fontSize: 11 }}/><YAxis width={45} tick={{ fontSize: 11 }}/><Tooltip/><Line type="linear" dataKey="views" name="Visualizações" stroke="#2F5BEA" dot={false} connectNulls={false}/></LineChart></ResponsiveContainer></div></div> : <p className="text-xs text-slate-500">Ainda não há série histórica disponível para desenhar a evolução deste conteúdo.</p>)}
            {insight&&section!=='engagement'&&<SocialAdvancedInsights insight={insight} reports={section==='audience'?['countries','demographics']:['retention','traffic']}/>}
          </section>;
        })}
      </div>
      <aside className="order-first min-w-0 space-y-4 self-start rounded-xl bg-slate-50 p-4 lg:sticky lg:top-0 lg:order-last">
        <h3 className="text-sm font-semibold">Prévia da publicação</h3>
        {selected.length>1&&<label className="block text-xs text-slate-600">Assistir nesta rede<select aria-label="Rede da prévia" className="mt-1 w-full rounded-lg border bg-white p-2 text-sm" value={preview?.network} onChange={e=>setPreviewNetwork(e.target.value as Target)}>{selected.map(d=><option key={d.network} value={d.network}>{names[d.network]}</option>)}</select></label>}
        {preview&&tab!=='total'&&preview.network!==tab&&<p className="text-xs text-slate-500">Prévia do mesmo grupo via {names[preview.network]}. As métricas selecionadas continuam sendo do {names[tab]}.</p>}
        {preview && <><div className="mx-auto max-w-48 lg:max-w-none"><SocialPublicationPreview key={`${preview.network}:${preview.id}`} destination={preview}/></div><div className="flex flex-wrap justify-between gap-2">{engagementKeys.map(({key,Icon})=><span key={key} title={metricNames[key]} className="flex items-center gap-1 text-xs"><Icon size={15}/><span className="sr-only">{metricNames[key]}: </span>{formatInsightValue(key,(tab==='total'?data[`${preview.network}:${preview.id}`]:values[0])?.values[key]??null)}</span>)}</div><div><div className="text-sm font-medium">Legenda</div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{preview.caption}</p></div></>}
        {selected.map(d => <div key={d.network} className="border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">{names[d.network]} · {d.timestamp ? new Date(d.timestamp).toLocaleString('pt-BR') : statuses[d.status]}</p>{d.permalink && <a className={`${button} mt-2 bg-white`} href={d.permalink} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Ver publicação</a>}</div>)}
      </aside>
    </div>
  </div>;
}
