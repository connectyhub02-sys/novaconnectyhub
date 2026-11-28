'use client';
import { LineChart,Line,XAxis,YAxis,Tooltip,ResponsiveContainer,CartesianGrid } from 'recharts';
import type { AdvancedReportKey,SocialInsight } from '@/lib/social/insights-model';
const names:Record<AdvancedReportKey,string>={retention:'Retenção do público',traffic:'Origem das visualizações',countries:'Países com mais visualizações',demographics:'Faixa etária e gênero'};
const trafficNames:Record<string,string>={YT_SEARCH:'Pesquisa do YouTube',RELATED_VIDEO:'Vídeos relacionados',EXT_URL:'Sites externos',SUBSCRIBER:'Página inicial e inscrições',SHORTS:'Feed de Shorts',PLAYLIST:'Playlists',YT_CHANNEL:'Páginas de canais',NO_LINK_OTHER:'Direto ou desconhecido',ADVERTISING:'Publicidade'};
function label(key:AdvancedReportKey,value:string){
 if(key==='traffic')return trafficNames[value]??value;
 if(key==='countries'){try{return new Intl.DisplayNames(['pt-BR'],{type:'region'}).of(value)??value;}catch{return value;}}
 return value.replace(/age(\d+)-(\d+)/,'$1–$2 anos').replace('age65-','65+ anos').replace('female','Feminino').replace('male','Masculino');
}
export function SocialAdvancedInsights({insight}:{insight:SocialInsight}){
 if(insight.network!=='youtube')return null;
 return <div className="space-y-4"><h5 className="font-semibold">Retenção e público</h5>{(Object.keys(names) as AdvancedReportKey[]).map(key=>{
  const report=insight.advanced?.[key];
  return <section key={key} className="min-w-0 rounded-lg bg-slate-50 p-3"><h6 className="text-sm font-semibold">{names[key]}</h6>
   {!report||report.status==='unavailable'?<p className="mt-2 text-xs text-slate-600">Relatório indisponível. Depende de autorização Analytics, acesso liberado e dados fornecidos pelo YouTube.</p>:report.status==='empty'?<p className="mt-2 text-xs text-slate-600">O YouTube não retornou dados para este período. Dados insuficientes ou limites de privacidade podem impedir o relatório.</p>:key==='retention'?<><p className="mt-1 text-xs text-slate-500">Trecho do vídeo (%) × reproduções relativas (%). Repetições podem ultrapassar 100%.</p><div className="mt-3 h-48 min-w-0"><ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{width:450,height:192}}><LineChart data={report.rows}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="label" tick={{fontSize:10}} unit="%"/><YAxis width={45} tick={{fontSize:10}} unit="%"/><Tooltip/><Line dataKey="value" name="Retenção (%)" stroke="#7c3aed" dot={false} connectNulls={false}/></LineChart></ResponsiveContainer></div></>:<div className="mt-2 max-h-64 overflow-y-auto"><table className="w-full text-sm"><thead><tr><th className="text-left font-normal text-slate-500">{key==='demographics'?'Público':'Origem'}</th><th className="text-right font-normal text-slate-500">{key==='demographics'?'Participação':'Visualizações'}</th></tr></thead><tbody>{[...report.rows].sort((a,b)=>b.value-a.value).map(r=><tr key={r.label}><td className="break-words py-2 pr-3">{label(key,r.label)}</td><td className="text-right tabular-nums">{r.value.toLocaleString('pt-BR',{maximumFractionDigits:2})}{key==='demographics'?'%':''}</td></tr>)}</tbody></table></div>}
   {report&&<p className="mt-2 text-xs text-slate-500">{report.since} a {report.until} · calendário do Pacífico · dados agregados pela rede.</p>}
  </section>;
 })}</div>;
}
