'use client';
import { useState } from 'react';
import { BarChart, Bar, Cell, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { metricNames, formatInsightValue, type InsightKey, type SocialInsight } from '@/lib/social/insights-model';

const networks: Record<string, string> = { facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',tiktok:'TikTok',threads:'Threads',linkedin:'LinkedIn',x:'X' };
const keys: InsightKey[] = ['views','likes','comments','shares','saved','reach','averageWatchSeconds'];
const colors = ['#2563eb','#9333ea','#0d9488','#ea580c','#db2777','#475569','#0284c7'];
export function SocialInsightComparison({ insights, expected, loading }: { insights: SocialInsight[]; expected: number; loading: boolean }) {
  const [metric, setMetric] = useState<InsightKey>('views');
  const rows = insights.filter(i => i.values[metric] !== null).map(i => ({ name: networks[i.network] ?? i.network, value:i.values[metric], period:i.rangeMetrics?.includes(metric)||i.period==='report_range'?`${i.since} a ${i.until}`:'Desde a publicação' }));
  return <section className="min-w-0 rounded-xl border border-slate-200 p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-semibold">Comparativo por rede</h4><label className="text-xs text-slate-600">Métrica<select aria-label="Métrica do comparativo" className="ml-2 rounded-lg border bg-white p-2 text-sm" value={metric} onChange={e=>setMetric(e.target.value as InsightKey)}>{keys.map(k=><option key={k} value={k}>{metricNames[k]}</option>)}</select></label></div>
    <p className="mt-2 text-xs leading-5 text-slate-500">{rows.length} de {expected} redes com dados. Cada barra representa uma rede; definições de visualização e períodos podem variar. Alcance não representa público único entre redes.</p>
    {rows.length ? <><div className="mt-4 h-56 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{width:500,height:224}}><BarChart data={rows} layout="vertical" margin={{right:20}}><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number" tick={{fontSize:11}}/><YAxis type="category" dataKey="name" width={80} tick={{fontSize:11}}/><Tooltip formatter={value=>formatInsightValue(metric,Number(value))}/><Bar dataKey="value" name={metricNames[metric]} radius={[0,5,5,0]}>{rows.map((r,i)=><Cell key={r.name} fill={colors[i%colors.length]}/>)}</Bar></BarChart></ResponsiveContainer></div><ul className="mt-2 space-y-1 text-xs text-slate-600">{rows.map(r=><li key={r.name}>{r.name}: <strong>{formatInsightValue(metric,r.value)}</strong> · {r.period}</li>)}</ul></> : <p role="status" className="mt-4 rounded-lg bg-slate-50 p-5 text-sm text-slate-600">{loading?'Consultando os resultados…':'As redes ainda não forneceram essa métrica para este conteúdo.'}</p>}
  </section>;
}
