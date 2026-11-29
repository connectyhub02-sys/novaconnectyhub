"use client";
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { BingOverview, BingDimension } from '@/lib/bing/model';
import { SocialBrandMark } from './social-brand-marks';
import { ClientConnectionCard } from './client-connection-card';

export function BingConnectionStatus({admin=false,companyId,reports=false,compact=false}:{admin?:boolean;companyId?:string;reports?:boolean;compact?:boolean}) {
  return <BingPanel key={`${admin}:${companyId??''}`} admin={admin} companyId={companyId} reports={reports} compact={compact}/>;
}
function BingPanel({admin,companyId,reports,compact}:{admin:boolean;companyId?:string;reports:boolean;compact:boolean}) {
  const [data,setData]=useState<BingOverview|null>(null),[error,setError]=useState(''),[selection,setSelection]=useState('');
  const [busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[days,setDays]=useState('28'),[confirmDisconnect,setConfirmDisconnect]=useState(false);
  const [loadedKey,setLoadedKey]=useState(''),[outcome,setOutcome]=useState('');
  const params=new URLSearchParams({shell:admin?'admin':'client',...(companyId?{companyId}:{}),...(reports?{report:'1',days}:{})});
  const endpoint=`/api/dashboard/integrations/bing?${params}`,key=`${endpoint}:${revision}`,loading=loadedKey!==key;
  useEffect(()=>{
    const controller=new AbortController();
    fetch(endpoint,{cache:'no-store',signal:controller.signal}).then(async response=>{
      const value=await response.json();if(!response.ok) throw new Error(value.error||'Não foi possível consultar o Bing.');
      if(!controller.signal.aborted){setData(value);setSelection(value.site??'');setError('');setLoadedKey(key);if(revision===0)setOutcome(new URLSearchParams(window.location.search).get('bing')??'');}
    }).catch(err=>{if(!controller.signal.aborted){setData(null);setError(err instanceof Error?err.message:'Bing indisponível.');setLoadedKey(key);}});
    return ()=>controller.abort();
  },[endpoint,key,revision]);

  async function mutate(action:'connect'|'select'|'disconnect') {
    setBusy(true);setError('');setOutcome('');
    try {
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(action==='select'?{site:selection}:{})})});
      const result=await response.json();if(!response.ok) throw new Error(result.error||'Não foi possível salvar a conexão Bing.');
      if(action==='connect') {window.location.assign(result.url);return;}
      setConfirmDisconnect(false);setData(null);setRevision(v=>v+1);
    } catch(err){setError(err instanceof Error?err.message:'Não foi possível concluir.');}
    finally {setBusy(false);}
  }
  const report=!loading?data?.report:null;
  const format=(v:number|null|undefined,digits=0)=>v==null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:digits});
  const content = <section id="bing" className={compact?'min-w-0 space-y-3':'mt-4 min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5'} aria-busy={loading||busy}>
    <div className="flex flex-wrap items-start justify-between gap-2">{!compact&&<div className="flex min-w-0 items-center gap-3"><SocialBrandMark brand="bing"/><div><h2 className="font-semibold">Bing Webmaster Tools</h2><p className="mt-1 text-sm text-slate-600">{data?.companyName?`Bing de ${data.companyName}`:'Sites e buscas da sua empresa'}</p></div></div>}
      <button className="ch-btn ch-btn-secondary" disabled={loading||busy} onClick={()=>setRevision(v=>v+1)}>{loading?'Consultando…':'Atualizar'}</button></div>
    {outcome&&<p role="status" className="rounded-xl bg-blue-50 p-3 text-sm">{outcome==='connected'?'Bing conectado. Escolha o site desta empresa.':outcome==='denied'?'Conexão cancelada. A autorização anterior foi preservada.':'Não foi possível concluir a autorização. Inicie a conexão novamente nesta empresa.'}</p>}
    {error&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {data&&!loading&&<>
      <p className={`text-sm ${data.connected?'text-emerald-800':'text-slate-600'}`}>{data.connected?'Conectado':data.configured?'Não conectado':'Aplicativo em configuração'}{data.site&&<span className="mt-1 block break-all text-slate-600">{data.site}</span>}</p>
      {data.reportError&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{data.reportError}</p>}
      {data.canManage&&<div className="flex flex-wrap gap-2"><button className="ch-btn ch-btn-primary" disabled={busy||!data.configured} onClick={()=>void mutate('connect')}>{busy?'Aguarde…':data.connected?'Reconectar Bing':'Conectar Bing'}</button>
        {data.connected&&<button className="ch-btn ch-btn-secondary" disabled={busy} onClick={()=>setConfirmDisconnect(true)}>Desconectar</button>}
        {!reports&&data.connected&&<Link className="ch-btn ch-btn-secondary" href={`${admin?'/admin':'/dashboard'}/seo#bing`}>Ver métricas</Link>}</div>}
      {!data.canManage&&!data.connected&&<p className="text-sm text-slate-600">Um gestor da empresa precisa conectar o Bing e selecionar o site.</p>}
      {confirmDisconnect&&<div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm"><p>Desconectar o Bing desta empresa? Os sites continuam no Bing. Para revogar o aplicativo na conta Bing, use também o portal do provedor.</p><div className="flex flex-wrap gap-2"><button className="ch-btn ch-btn-secondary" disabled={busy} onClick={()=>setConfirmDisconnect(false)}>Cancelar</button><button className="ch-btn ch-btn-primary" disabled={busy} onClick={()=>void mutate('disconnect')}>Confirmar desconexão</button></div></div>}
      {data.connected&&data.canManage&&<form onSubmit={e=>{e.preventDefault();void mutate('select');}} className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-sm">Site desta empresa<select className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3" value={selection} disabled={busy} onChange={e=>setSelection(e.target.value)}><option value="">Escolha um site</option>{data.sites.map(s=><option key={s.url} value={s.url} disabled={!s.verified}>{s.url}{!s.verified?' · verificação pendente':''}</option>)}</select></label><button className="ch-btn ch-btn-primary" disabled={busy||!selection||selection===data.site}>Usar este site</button></form>}
      {data.connected&&data.canManage&&!data.sites.length&&!data.reportError&&<p className="text-sm text-slate-600">Esta conta ainda não tem sites disponíveis. Adicione e verifique seu site no Bing, depois atualize aqui.</p>}
      {reports&&data.site&&<label className="block text-sm">Período<select className="ml-2 min-h-11 rounded-lg border bg-white px-3" value={days} disabled={busy} onChange={e=>setDays(e.target.value)}><option value="7">Últimos 7 dias</option><option value="28">Últimos 28 dias</option><option value="90">Últimos 90 dias</option></select></label>}
    </>}
    {report&&<>
      <div className="grid grid-cols-3 gap-2">{[['Cliques',format(report.clicks)],['Impressões',format(report.impressions)],['CTR',report.ctr==null?'—':`${format(report.ctr,2)}%`]].map(([label,value])=><div key={label} className="min-w-0 rounded-xl border p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold sm:text-2xl">{value}</p></div>)}</div>
      <p className="text-xs text-slate-500">{report.from} a {report.to} · Consultado em {new Date(report.generatedAt).toLocaleString('pt-BR')}. Dados diários; consultas e páginas podem ter atualização semanal. Dias sem dados não são convertidos em zero.</p>
      {report.warnings.map(w=><p key={w} className="text-sm text-amber-800">{w}</p>)}
      {report.daily.length?<div className="h-64 min-w-0" aria-label="Evolução de cliques e impressões do Bing"><ResponsiveContainer width="100%" height="100%"><LineChart data={report.daily}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="date" tickFormatter={v=>String(v).slice(5).split('-').reverse().join('/')}/><YAxis width={40}/><Tooltip/><Legend/><Line dataKey="clicks" name="Cliques" stroke="#2563eb" dot={report.daily.length<3}/><Line dataKey="impressions" name="Impressões" stroke="#059669" dot={report.daily.length<3}/></LineChart></ResponsiveContainer></div>:<p className="text-sm text-slate-600">O Bing não retornou dados diários neste período.</p>}
      <BingTable title="Consultas" rows={report.queries}/><BingTable title="Páginas" rows={report.pages}/>
    </>}
    <details className="text-sm text-slate-600"><summary className="cursor-pointer py-2">Sobre a conexão Bing</summary><p className="mt-2">Autorize somente a leitura e escolha o site desta empresa. A conexão Google é independente. IndexNow e sitemap informam URLs, mas não garantem indexação ou posição nos resultados.</p><a className="ch-link mt-2 inline-flex min-h-11 items-center" href="https://www.bing.com/webmasters/" target="_blank" rel="noreferrer">Acessar meus sites no Bing ↗</a></details>
  </section>;
  if(!compact) return content;
  return <ClientConnectionCard id="bing" name="Bing" brands={["bing"]} status={loading?'Consultando…':error?'Consulta indisponível':data?.connected?'Conectado':data?.configured?'Não conectado':'Em configuração'} account={data?.site??null} tone={error?'attention':data?.connected?'ok':'idle'}>{content}</ClientConnectionCard>;
}
function BingTable({title,rows}:{title:string;rows:BingDimension[]}) {
  return <details className="rounded-xl border p-3" open><summary className="cursor-pointer font-medium">{title}</summary>{!rows.length?<p className="mt-2 text-sm text-slate-500">Sem dados disponibilizados pelo Bing neste período.</p>:<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">{title==='Consultas'?'Consulta':'Página'}</th><th className="p-2">Cliques</th><th className="p-2">Impressões</th><th className="p-2">Posição média</th></tr></thead><tbody>{rows.map(r=><tr key={r.label} className="border-t"><td className="max-w-72 break-words p-2">{r.label}</td><td className="p-2">{r.clicks.toLocaleString('pt-BR')}</td><td className="p-2">{r.impressions.toLocaleString('pt-BR')}</td><td className="p-2">{r.position?.toLocaleString('pt-BR',{maximumFractionDigits:1})??'—'}</td></tr>)}</tbody></table></div>}</details>;
}
