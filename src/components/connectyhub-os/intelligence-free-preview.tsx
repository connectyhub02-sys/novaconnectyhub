"use client";
import {useState} from 'react';
export function IntelligenceFreePreview(){
 const [code,setCode]=useState('br.address.lookup'),[value,setValue]=useState('01001000'),[busy,setBusy]=useState(false),[result,setResult]=useState<unknown>(null),[error,setError]=useState('');
 async function run(){setBusy(true);setError('');setResult(null);try{
  const response=await fetch('/api/admin/intelligence/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({serviceCode:code,input:code==='br.address.lookup'?{cep:value}:{cnpj:value}})});
  const data=await response.json();if(!response.ok)throw Error(data.error);setResult(data);
 }catch(e){const message=e instanceof Error?e.message:'';setError(message.includes('RATE_LIMIT')?'Limite de consultas atingido. Aguarde um minuto.':message.includes('DISABLED')?'Fonte gratuita desativada na configuração.':message.includes('INPUT_INVALID')?'Confira o CEP ou CNPJ informado.':'Não foi possível consultar a fonte. Nenhum crédito foi cobrado.');}finally{setBusy(false);}}
 return <section aria-label="Teste de consultas gratuitas" className="space-y-4 rounded-xl border p-5">
 <h2 className="text-lg font-semibold">Testar consulta gratuita real</h2>
 <p className="text-sm">Uso administrativo, sem créditos e sem fornecedores pagos. ViaCEP e BrasilAPI não exigem chave. Consulta pontual; máximo de 10 por minuto por administrador e 20 na plataforma. O resultado identifica a fonte.</p>
 <div className="flex flex-wrap gap-3"><label>Fonte<select className="ml-2 rounded border bg-white p-2 text-slate-900" value={code} onChange={e=>{setCode(e.target.value);setValue('');setResult(null);setError('');}}><option value="br.address.lookup">ViaCEP · endereço por CEP</option><option value="br.company.lookup">BrasilAPI · empresa por CNPJ</option></select></label>
 <label>{code==='br.address.lookup'?'CEP':'CNPJ'}<input className="ml-2 rounded border bg-white p-2 text-slate-900" inputMode="numeric" maxLength={18} value={value} onChange={e=>setValue(e.target.value)}/></label>
 <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={busy||!value.trim()} onClick={()=>void run()}>{busy?'Consultando…':'Consultar fonte gratuita'}</button></div>
 {error&&<p role="alert">{error}</p>}{result!==null&&<pre aria-label="Resultado da consulta gratuita" className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(result,null,2)}</pre>}
 <p className="text-sm">Consulta de endereço não comprova residência; cadastro empresarial não comprova capacidade financeira. As vendas permanecem separadas da liberação das fontes.</p>
 </section>;
}
