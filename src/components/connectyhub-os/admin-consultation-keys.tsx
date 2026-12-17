'use client';
import {consultationMoney} from '@/lib/intelligence/money';
import {useState} from 'react';
const button='rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:opacity-40';
const field='rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900';
type Key={id:string;name:string;key_prefix:string;scopes:string[];max_daily_credits:number;revoked_at:string|null;expires_at:string};
async function json<T>(endpoint:string,body:unknown):Promise<T>{
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const result=await response.json();
 if(!response.ok)throw Error(result.message||result.error||'Não foi possível salvar.');
 return result;
}
export function AdminConsultationKeys({endpoint,data,load}:{endpoint:string;data:{keys:Key[]};load:()=>Promise<void>}){
 const [token,setToken]=useState(''),[keyName,setKeyName]=useState('Minha integração'),[dailyLimit,setDailyLimit]=useState(1000),[scopes,setScopes]=useState(['consultations:read','consultations:execute']);
 const [now]=useState(()=>Date.now());
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 async function act(fn:()=>Promise<void>){setBusy(true);setError('');setToken('');try{await fn()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-800">{error&&<p role="alert">{error}</p>}<section className="space-y-4"><p>Chaves exclusivas de consultas. Não liberam WhatsApp ou IA. Expiram em 90 dias; a chave completa aparece somente na criação.</p><label>Nome<input className={field+' ml-2'} value={keyName} onChange={e=>setKeyName(e.target.value)}/></label><label className="block">Teto diário (R$)<input className={field+' ml-2'} type="number" min="0.01" step="0.01" value={dailyLimit/100} onChange={e=>setDailyLimit(Math.round(Number(e.target.value)*100))}/></label><fieldset className="flex flex-wrap gap-3"><legend className="mb-2 text-sm">Permissões da chave</legend>{[['consultations:read','Ler saldo e resultados'],['consultations:execute','Executar consultas'],['batches:write','Processar listas']].map(([scope,label])=><label key={scope} className="flex gap-2 text-sm"><input type="checkbox" checked={scopes.includes(scope)} onChange={e=>setScopes(e.target.checked?[...scopes,scope]:scopes.filter(s=>s!==scope))}/>{label}</label>)}</fieldset><button disabled={busy||!scopes.length} className={button} onClick={()=>void act(async()=>{const r=await json<{token:string}>(endpoint,{action:'createKey',name:keyName,dailyLimit,scopes});setToken(r.token);await load();})}>Criar chave de consultas</button>{token&&<div className="rounded-lg border p-3"><code className="break-all">{token}</code><button className="ml-3 underline" onClick={()=>void navigator.clipboard.writeText(token)}>Copiar</button></div>}{data.keys.map(k=><div key={k.id} className="rounded border p-3">{k.name} · {consultationMoney(k.max_daily_credits)}/dia · {k.scopes.join(', ')} · {k.key_prefix}… · {k.revoked_at?'Revogada':Date.parse(k.expires_at)<now?'Expirada':'Ativa'} {!k.revoked_at&&<button className="ml-3 underline" onClick={()=>window.confirm("Revogar esta chave de consultas?") && void act(async()=>{await json(endpoint,{action:'revokeKey',id:k.id});await load();})}>Revogar</button>}</div>)}</section></div>
}
