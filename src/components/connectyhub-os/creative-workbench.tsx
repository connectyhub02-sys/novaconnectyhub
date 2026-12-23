"use client";
import {DriveFileButton} from "./drive-file-button";

import { useEffect, useRef, useState } from "react";
import { Download, ImagePlus, Library, Palette, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { StudioGenerator } from "./studio-generator";
import { drawArt, formats, type Format, type Slide } from "@/lib/client-os/creative-art";

const buttonStyle = "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const field = "mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm font-normal";
const palettes = [["Oceano","#1944ae"],["Floresta","#00644d"],["Ameixa","#72215a"],["Terra","#98391c"],["Grafite","#243552"]];
const templates = [
  ["Pizzaria","Pizza para compartilhar","Escolha seus sabores e peça pelo WhatsApp.","Ver cardápio",3],
  ["Imobiliária","Seu próximo endereço","Confira as fotos e agende uma visita ao imóvel.","Agendar visita",0],
  ["Loja","Novidades na vitrine","Veja as peças da coleção e consulte os tamanhos disponíveis.","Ver coleção",2],
  ["Beleza","Um tempo para você","Escolha seu serviço e consulte os horários disponíveis.","Agendar horário",2],
  ["Clínica","Agende sua consulta","Fale com a recepção e confira os horários de atendimento.","Falar com a equipe",1],
  ["Serviços","Tem um projeto em mente?","Conte o que precisa e receba uma proposta da nossa equipe.","Pedir orçamento",4],
  ["Tecnologia","Sua equipe digital","Organize atendimento, vendas e redes sociais em um só painel.","Conhecer a plataforma",0],
] as const;
const initial: Slide[] = [
  { title: "Uma novidade para você", text: "Conheça nossa nova coleção." },
  { title: "Feito para o seu dia a dia", text: "Descubra os detalhes da coleção." },
  { title: "Gostou?", text: "Fale com a nossa equipe para saber mais." },
];

function toFile(canvas: HTMLCanvasElement, index: number) {
  return new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>{
    if (!blob) {reject(Error("Não foi possível exportar a imagem."));return;}
    resolve(new File([blob],"criativo-"+String(index+1).padStart(2,"0")+".jpg",{type:"image/jpeg"}));
  },"image/jpeg",.94));
}

export function CreativeWorkbench({ brand: initialBrand, companyId, shell = "client" }: { brand: string; companyId?: string; shell?: "admin" | "client" }) {
  const social = shell === "admin" ? "/admin/redes-sociais" : "/dashboard/redes-sociais";
  const [savedArt,setSavedArt]=useState<string[]>([]);
  const [brand,setBrand]=useState(initialBrand.slice(0,50));
  const [format,setFormat]=useState<Format>("post");
  const [slides,setSlides]=useState(initial);
  const [index,setIndex]=useState(0);
  const [color,setColor]=useState(palettes[0][1]);
  const [button,setButton]=useState("Fale conosco");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [preset,setPreset]=useState(0);
  const checkpoint=useRef<{slides:Slide[]; style:string; ids:string[]}|null>(null);
  const style=JSON.stringify([brand,button,format,color]);
  const canvas=useRef<HTMLCanvasElement>(null);
  const count=format==="carousel"?slides.length:1;
  const slide=slides[index];
  const size=formats[format];
  useEffect(()=>{
    const preview=canvas.current;
    if (!preview) return;
    if (!drawArt(preview,{brand,button,format,slide,color,page:index,count})) {
      const ctx=preview.getContext("2d");
      if(ctx){ctx.fillStyle="#ffffff";ctx.font="bold 32px Arial";ctx.fillText("Preencha ou encurte o título e o texto.",60,size.height*.6);}
    }
  },[brand,button,format,slide,color,index,count,size.height]);
  function update(patch: Partial<Slide>) {
    setSlides(prev=>prev.map((s,i)=>i===index?{...s,...patch}:s));
    setError("");setNotice("");
  }
  function applyTemplate(){
    const [,title,text,cta,palette]=templates[preset];
    if ((slides!==initial || button!=="Fale conosco" || color!==palettes[0][1]) &&
      !window.confirm("Substituir o texto desta página e alterar a cor e a chamada de toda a arte? As fotos e a marca serão mantidas.")) return;
    update({title,text});
    setColor(palettes[palette][1]);
    setButton(cta);
  }
  async function photo(file: File) {
    setError("");setNotice("");
    if (!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024){
      setError("Escolha uma foto JPG, PNG ou WebP de até 8 MB.");return;
    }
    const url=URL.createObjectURL(file);
    setBusy(true);
    try {
      const source=new Image();
      source.src=url;
      await source.decode();
      const k=Math.min(1,1800/Math.max(source.width,source.height));
      const reduced=document.createElement("canvas");
      reduced.width=Math.max(1,Math.round(source.width*k)); reduced.height=Math.max(1,Math.round(source.height*k));
      const ctx=reduced.getContext("2d");
      if(!ctx)throw Error();
      ctx.drawImage(source,0,0,reduced.width,reduced.height);
      const img=new Image();
      img.src=reduced.toDataURL("image/jpeg",.95);await img.decode();
      update({photo:img});
    } catch { setError("Não foi possível abrir a foto. Confira o arquivo."); }
    finally { URL.revokeObjectURL(url);setBusy(false); }
  }
  async function produce(save: boolean) {
    if(busy)return;
    setBusy(true);setError("");setNotice("");
    const previous=checkpoint.current;
    const ids =save && previous?.slides===slides && previous.style===style ? [...previous.ids] : [];
    let saved=ids.length, sending=false;
    try {
      const files:File[]=[];
      const output=document.createElement("canvas");
      for(let i=0;i<count;i++){
        if(!drawArt(output,{brand,button,format,slide:slides[i],color,page:i,count})){
          setIndex(i);
          throw Error("Página "+(i+1)+" · Preencha o título ou reduza o texto para caber na peça.");
        }
        files.push(await toFile(output,i));
      }
      if(save && companyId){
        sending=true;
        if (saved===count) {
          setNotice("Esta versão já está salva na biblioteca.");
          return;
        }
        for(const file of files.slice(saved)){
          const form=new FormData();form.set("file",file);
          const response=await fetch("/api/dashboard/meta-organic/media?companyId="+encodeURIComponent(companyId),{method:"POST",body:form});
          const data=await response.json();
          if(!response.ok || !data.media?.id)throw Error(data.error || "Envio sem confirmação.");
          ids.push(data.media.id);
          checkpoint.current={slides,style,ids:[...ids]};
          saved++;
        }
        setSavedArt(ids);
        setNotice("Biblioteca atualizada. Nenhuma publicação foi enviada.");
      }else{
        let blob: Blob=files[0];
        if(files.length>1){
          const {default:JSZip}=await import("jszip");
          const zip=new JSZip();
          for(const file of files)zip.file(file.name,file);
          blob=await zip.generateAsync({type:"blob"});
        }
        const url=URL.createObjectURL(blob);
        const a=document.createElement("a");a.href=url;a.download=files.length>1?"carrossel.zip":files[0].name;a.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        setNotice(files.length===1?"Imagem pronta para download.":files.length+" imagens prontas para download.");
      }
    } catch (e) {
      setError((e instanceof Error ? e.message : "Falha ao preparar a arte.")+
        (sending?" "+saved+" de "+count+" envios confirmados. Confira a biblioteca antes de repetir.":""));
    } finally { setBusy(false); }
  }
  return <div className="mx-auto max-w-5xl space-y-4 text-slate-900">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="flex items-center gap-2 text-xs font-semibold text-blue-700"><Palette size={15}/>Social Media · Montagem manual</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Estúdio de criativos</h1></div>
      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">Montagem sem créditos de IA</span>
    </div>
    <div className="grid items-start gap-4 md:grid-cols-2">
      <fieldset disabled={busy} onChange={()=>{setNotice("");setError("");}} className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm font-medium">
        <div className="flex flex-wrap gap-2">{(Object.keys(formats) as Format[]).map(f=>
          <button key={f} type="button" className={buttonStyle+" aria-pressed:border-blue-600 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"} aria-pressed={f===format}
            onClick={()=>{setIndex(0);setFormat(f);setNotice("");setError("");}}>{formats[f].label}</button>)}</div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 basis-40">Modelo por setor
            <select className={field} value={preset} onChange={e=>setPreset(Number(e.target.value))}>
              {templates.map(([name],i)=><option value={i} key={name}>{name}</option>)}
            </select>
          </label>
          <button type="button" className={buttonStyle} onClick={applyTemplate}>Aplicar modelo</button>
        </div>
        <label className="block">Marca<input className={field} maxLength={50} value={brand} onChange={e=>setBrand(e.target.value)}/></label>
        {format==="carousel" && <div className="flex flex-wrap items-center gap-1.5">
          {slides.map((_,i)=><button key={i} type="button" aria-label={"Página "+(i+1)} aria-pressed={index===i} className={buttonStyle+" aria-pressed:bg-blue-700 aria-pressed:text-white"} onClick={()=>setIndex(i)}>{i+1}</button>)}
          <button type="button" className={buttonStyle} disabled={count>=10} aria-label="Adicionar página" onClick={()=>{setSlides([...slides,{title:"",text:""}]);setIndex(count);setNotice("");}}><Plus size={16}/></button>
          <button type="button" className={buttonStyle} disabled={count<=2} aria-label="Remover página" onClick={()=>{setSlides(slides.filter((_,i)=>i!==index));setIndex(Math.max(0,index-1));setNotice("");}}><Trash2 size={16}/></button>
        </div>}
        <label className="block">Título<input className={field} maxLength={90} value={slide.title} onChange={e=>update({title:e.target.value})}/></label>
        <label className="block">Texto da peça<textarea rows={2} className={field} maxLength={190} value={slide.text} onChange={e=>update({text:e.target.value})}/></label>
        <label className="block">Chamada para ação<input className={field} maxLength={32} value={button} onChange={e=>setButton(e.target.value)}/></label>
        <div className="flex flex-wrap items-center gap-3">Cor{palettes.map(([label,c])=>
          <button type="button" key={label} aria-label={label} aria-pressed={color===c} style={{backgroundColor:c}} className="size-8 rounded-full text-white ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-blue-500" onClick={()=>{setColor(c);setNotice("");}}>{color===c?"✓":""}</button>)}</div>
        <label className="block"><span className="flex items-center gap-2"><ImagePlus size={16}/>Foto de fundo opcional</span>
          <input key={index} type="file" className={field+" file:mr-2 file:text-blue-700"} accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void photo(file);e.target.value="";}}/></label>
        {companyId&&!busy&&<DriveFileButton key={companyId+index} org={companyId} onFile={file=>void photo(file)}/>}
        {slide.photo && <button type="button" className={buttonStyle} onClick={()=>update({photo:undefined})}>Remover foto</button>}
        {companyId&&<StudioGenerator companyId={companyId} shell={shell} format={format} photo={slide.photo} busy={busy} setBusy={setBusy} apply={photo=>update({photo})}/>}
      </fieldset>
      <section className="min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between text-xs text-slate-600"><strong>Prévia · {index+1}/{count}</strong>{size.width} × {size.height} px</div>
        <canvas ref={canvas} aria-label={"Prévia de "+slide.title} className="mx-auto block max-h-[46vh] max-w-full rounded-xl object-contain"/>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy} onClick={()=>produce(false)}><Download size={16}/>{count>1?"Baixar ZIP":"Baixar JPG"}</button>
          {companyId && <button type="button" className={buttonStyle} disabled={busy} onClick={()=>produce(true)}><Library size={16}/>Salvar na biblioteca</button>}
        </div>
        <p className="text-xs text-slate-600">Baixe {companyId?"ou salve ":""}antes de sair. {companyId?"Salvar ocupa armazenamento da empresa e não publica nas redes.":""}</p>
        {companyId && <div className="flex flex-wrap items-center gap-3">
          {savedArt.length>0 && <Link prefetch={false} href={social+"/publicacoes?artes="+encodeURIComponent(savedArt.join(","))}
            className={buttonStyle}>Revisar último envio ({savedArt.length})</Link>}
          <Link href={social+"/biblioteca"} className="text-sm font-medium text-blue-700">Abrir biblioteca</Link>
        </div>}
        {busy && <p role="status" className="text-sm">Preparando arquivos…</p>}
        {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>
    </div>
  </div>;
}
