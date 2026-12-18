"use client";
import {useState} from "react";

type Project={name:string;organization_id:string;organizations:{name:string}|null;status:string;ai_api_keys:{id:string;name:string;model_id:string|null;status:string}[]};
type Binding={organization_id:string;key_id:string};
export function StudioSettings(){
  const [projects,setProjects]=useState<Project[]>([]);
  const [bindings,setBindings]=useState<Binding[]>([]);
  const [loading,busy]=useState(false);
  const [message,setMessage]=useState("");
  const [term,search]=useState("");
  async function load(body?:{org:string;key:string;action:string}){
    busy(true);setMessage("");
    try{
      if(body){
        const response=await fetch("/api/admin/office-images",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
        if(!response.ok)throw Error();
      }
      const [p,b]=await Promise.all(["ai-projects","office-images"].map(path=>fetch("/api/admin/"+path,{cache:"no-store"})));
      if(!p.ok||!b.ok)throw Error();
      const data=await p.json();
      setProjects(data.projects);setBindings(await b.json());
      setMessage(data.truncated?"Exibindo os mil projetos mais recentes.":body?"Configuração atualizada.":"Projetos consultados.");
    }catch{setMessage("Não foi possível confirmar a configuração. Atualize antes de tentar novamente.")}
    finally{busy(false)}
  }
  const entries=projects.flatMap(p=>p.ai_api_keys.map(k=>({key:k.id,org:p.organization_id,
    label:[p.organizations?.name??p.organization_id,p.name,k.name,k.model_id].join(" · "),
    active:p.status==="active"&&k.status==="active"&&k.model_id?.includes("image")})));
  const rows=entries.filter(e=>e.active||bindings.some(b=>b.key_id===e.key));
  return <details className="rounded-xl border border-slate-200 bg-white p-4">
    <summary className="cursor-pointer font-semibold">Estúdio · Geração de imagens por empresa</summary>
    <p className="my-2 text-sm text-slate-600">Vincule uma chave de imagem da própria empresa. Proprietários e administradores poderão usar o projeto e seu orçamento no estúdio. Remover o vínculo mantém a chave de API.</p>
    <div className="flex flex-wrap gap-2"><button disabled={loading} onClick={()=>load()} className="rounded-lg bg-blue-700 px-3 py-2 text-sm text-white">Consultar projetos</button>
      <input type="search" value={term} onChange={e=>search(e.target.value)} placeholder="Filtrar empresa ou projeto" className="min-w-0 rounded-lg border border-slate-200 px-3"/>
    </div>
    <p role="status" className="mt-2 text-xs">{loading?"Consultando…":message}</p>
    <ul className="max-h-64 divide-y divide-slate-100 overflow-auto text-sm">
      {rows.filter(e=>e.label.toLowerCase().includes(term.toLowerCase())).map(e=>{
        const current=bindings.find(b=>b.organization_id===e.org);
        const remove=current?.key_id===e.key;
        return <li className="flex flex-wrap items-center justify-between gap-2 py-2" key={e.key}>
          <span className="break-all">{e.label}</span>
          <button disabled={loading||(!remove&&!!current)} className="rounded-lg border border-slate-300 px-3 py-2 text-blue-800 disabled:opacity-50"
            onClick={()=>{if(window.confirm((remove?"Remover o vínculo de ":"Habilitar geração de imagens com ")+e.label+"?"))void load({org:e.org,key:e.key,action:remove?"remove":"link"})}}>
            {remove?"Remover vínculo":"Vincular ao estúdio"}
          </button></li>;
      })}
    </ul>
    {projects.length>0&&!rows.length&&<p>Cadastre uma chave de imagem em Projetos e chaves.</p>}
  </details>;
}
