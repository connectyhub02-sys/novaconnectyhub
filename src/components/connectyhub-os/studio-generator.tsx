"use client";
import {useEffect,useState} from "react";
import {Sparkles} from "lucide-react";
import type {Space} from "@/lib/client-os/coordination";
import type {Format} from "@/lib/client-os/creative-art";

function reference(image:HTMLImageElement){
  const canvas=document.createElement("canvas");
  const ratio=Math.min(1,1200/Math.max(image.width,image.height));
  canvas.width=Math.round(image.width*ratio);canvas.height=Math.round(image.height*ratio);
  canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
  return canvas.toDataURL("image/jpeg",.86).split(",")[1];
}
type Quote={fingerprint:string;model:string;reservation:number;id:string};
export function StudioGenerator({companyId,shell,format,photo,busy,setBusy,apply}:{
  companyId:string;shell:Space;format:Format;photo?:HTMLImageElement;busy:boolean;setBusy:(v:boolean)=>void;apply:(image:HTMLImageElement)=>void;
}){
  const [prompt,write]=useState("");
  const [usePhoto,toggle]=useState(false);
  const [quote,setQuote]=useState<Quote|null>(null);
  const [message,notify]=useState("");
  const [receipt,record]=useState("");
  const [open,expand]=useState(false);
  const base="/api/dashboard/office/",params="?companyId="+encodeURIComponent(companyId)+"&shell="+shell;
  useEffect(()=>{
    const task=new URLSearchParams(location.search).get("tarefa");
    if(!task)return;
    const controller=new AbortController();
    fetch(base+"work"+params,{cache:"no-store",signal:controller.signal}).then(r=>r.json()).then(data=>{
      const found=data.organizationId===companyId&&data.tasks?.find((t:{id:string;status:string;skill:string})=>t.id===task&&t.status==="prepared"&&t.skill==="design");
      if(!found)throw Error();
      if(!controller.signal.aborted){expand(true);write(p=>p||found.brief)}
    }).catch(()=>{if(!controller.signal.aborted){expand(true);notify("Tarefa indisponível. Confira o escritório.")}});
    return ()=>controller.abort();
  },[companyId,params]);
  async function run(){
    if(busy)return;
    setBusy(true);notify("");
    try{
      const res=await fetch(base+"image"+params,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({...quote,action:quote?"generate":"quote",prompt,format,photo:photo&&usePhoto?reference(photo):null})});
      const data=await res.json();
      if(!res.ok){
        notify([data.error??"Confirme o acesso ao estúdio.",data.requestId].filter(Boolean).join(" · "));
        return;
      }
      if(!quote){setQuote({...data,id:crypto.randomUUID()});return}
      record("Recibo "+data.requestId+" · "+Number(data.credits).toLocaleString("pt-BR",{maximumFractionDigits:6})+" créditos de IA");
      if(!data.image){notify("A resposta não contém imagem. Confira o recibo.");setQuote(null);return}
      const img=new Image();
      img.src="data:"+data.image.type+";base64,"+data.image.data;
      await img.decode();
      apply(img);setQuote(null);toggle(false);notify("Fundo gerado. Revise e salve a arte antes de sair.");
    }catch{notify("Resultado sem confirmação. Confira o histórico de IA. Ao tentar de novo, mantenha o pedido original.")}
    finally{setBusy(false)}
  }
  return <details className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3" open={open} onToggle={e=>expand(e.currentTarget.open)}>
    <summary className="cursor-pointer font-medium text-indigo-900">Criar fundo com IA</summary>
    <textarea className="mt-3 block w-full rounded-lg border border-indigo-200 bg-white p-2" placeholder="Descreva a cena, a luz e o produto" aria-label="Descrição do fundo" maxLength={900} rows={3}
      value={prompt} onChange={e=>{write(e.target.value);setQuote(null);notify("")}}/>
    {photo&&<label className="my-2 flex items-center gap-2"><input type="checkbox" checked={usePhoto} onChange={e=>{toggle(e.target.checked);setQuote(null)}}/>Usar a foto atual como referência</label>}
    <p className="my-2 text-xs leading-5 text-slate-700">A consulta envia a descrição e a foto selecionada ao provedor para calcular a reserva. A geração substitui o fundo desta página. O consumo efetivo pode variar.</p>
    {quote&&<p className="mb-2 text-xs font-semibold">{quote.model} · Reserva de {quote.reservation.toLocaleString("pt-BR",{maximumFractionDigits:6})} créditos de IA</p>}
    <button className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm text-white disabled:opacity-50" type="button" disabled={busy||prompt.trim().length<8} onClick={run}>
      <Sparkles size={16}/>{quote?"Confirmar e gerar":"Consultar reserva"}</button>
    {quote&&<button type="button" className="ml-2 text-xs text-blue-800" onClick={()=>setQuote(null)}>Cancelar</button>}
    <p role="status" className="mt-2 text-xs">{message}</p>
    {receipt&&<p className="mt-1 break-all text-xs">{receipt}</p>}
  </details>;
}
