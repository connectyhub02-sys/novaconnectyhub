"use client";
import { createElement, useEffect, useState, useRef } from "react";
import Link from "next/link";
import Script from "next/script";
import { Boxes, ClipboardCheck, Network, X } from "lucide-react";
import { availableSkills,recommendSkill,type OfficeView,type Space,type TeamMember } from "@/lib/client-os/coordination";

/** ConnectyHub occupies two floors of the Tower: operations on 29, the board with Max on 30. */
export const headOfficeFloors=[[29,"Operações"],[30,"Diretoria"]] as const;
export type FloorChoice={current:number;choose:(floor:number)=>void};
const board:TeamMember={id:"max",name:"Max · CTO",sector:"management",human:false,working:false,state:"Diretoria · coordena a equipe"};
function onFloor(members:TeamMember[],floor:number){
  const top=members.filter(m=>m.sector==="management");
  return floor===30?[board,...top.filter(m=>m.id!==board.id)]:members.filter(m=>m.sector!=="management");
}

const button="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-blue-800 hover:bg-blue-50 disabled:opacity-50";
const primary="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
export const rooms=[["support","Atendimento"],["accounting","Vendas e Social Media"],["finance","Tráfego"],["insights","Automações e IA"],["strategy","Administração"],["sea","Vista mar"]];
type Explorer=HTMLElement & {present?:(host:HTMLElement|null)=>void;visit?:(room:string)=>void};
type DeskProps={companyId:string;brand?:string;logo?:string;shell:Space;floor?:number|null;
  home?:(view:OfficeView|null,error:boolean,open:(tab:"tower"|"work",room?:string)=>void,scene:React.ReactNode,visit:(room:string)=>void,room:string,floors:FloorChoice|null)=>React.ReactNode};
export function TeamDesk(props:DeskProps){
  return <OfficeSession key={props.shell+props.companyId} {...props}/>;
}
function OfficeSession({companyId,shell,floor,home,brand,logo}:DeskProps){
  const [scene,setScene]=useState<Explorer|null>(null);
  const stage=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [view,setView]=useState<OfficeView|null>(null);
  const [tab,setTab]=useState<"tower"|"work"|null>(null);
  const [error,setError]=useState(false);
  const [refresh,revision]=useState(0);
  const [cityError,setCityError]=useState(false);
  const [room,setRoom]=useState(home?"finance":"support");
  const [page,setPage]=useState(0);
  const [brief,write]=useState("");
  const [selected,select]=useState("");
  const [pending,wait]=useState(false);
  const [notice,notify]=useState("");
  const [missing,setMissing]=useState(false);
  const [level,setLevel]=useState<number|null>(null);
  const id=useRef("");
  function visit(key:string){
    setCityError(false);setRoom(key);
    scene?.visit?.(key);
  }
  const inline=!!home;
  useEffect(()=>{
    const el=scene;
    if(!inline||!el||missing)return;
    const fail=()=>setMissing(true);
    const onCityError=()=>setCityError(true);
    el.addEventListener("cityerror",onCityError);
    const roomChanged=(e:Event)=>setRoom((e as CustomEvent<string>).detail);
    el.addEventListener("roomchange",roomChanged);
    let disposed=false;
    el.addEventListener("unavailable",fail);
    void customElements.whenDefined("tower-explore").then(()=>{
      if(disposed)return;
      if(!el.present)return fail();
      const current=el.getAttribute("current-room");
      if(current)setRoom(current);
      el.present(tab==="tower"?stage.current:null);
    });
    return ()=>{disposed=true;el.removeEventListener("cityerror",onCityError);el.removeEventListener("unavailable",fail);el.removeEventListener("roomchange",roomChanged)};
  },[tab,inline,scene,missing]);
  const url="/api/dashboard/office/work?shell="+shell+"&companyId="+encodeURIComponent(companyId);
  const query=tab??(home?"tower":null);
  useEffect(()=>{
    const el=dialog.current;
    if(!el||!tab)return;
    el.showModal();
    return ()=>el.close();
  },[tab]);
  useEffect(()=>{
    if(!query)return;
    let timer:ReturnType<typeof setTimeout>,controller:AbortController|undefined;
    async function load(){
      clearTimeout(timer);controller?.abort();
      if(document.hidden){controller=undefined;if(!inline)setView(null);return}
      const req=new AbortController();controller=req;
      const deadline=setTimeout(()=>req.abort(),12000);
      try{
        const res=await fetch(url+"&view="+query,{cache:"no-store",signal:req.signal});
        if(!res.ok)throw Error();
        const data:OfficeView=await res.json();
        if(data.organizationId!==companyId)throw Error();
        if(req===controller&&!req.signal.aborted){
          setView(data);setError(false);
          setPage(p=>Math.min(p,Math.max(0,Math.ceil(data.members.length/24)-1)));
        }
      }catch{if(controller===req){setView(null);setError(true)}}
      finally{clearTimeout(deadline);if(controller===req&&!document.hidden)timer=setTimeout(load,30000)}
    }
    void load();document.addEventListener("visibilitychange",load);
    return ()=>{document.removeEventListener("visibilitychange",load);clearTimeout(timer);controller?.abort();controller=undefined};
  },[companyId,url,refresh,query,inline]);
  const options=availableSkills(view?.plan??null,shell).filter(s=>!view?.paused.includes(s.id));
  const suggestion=recommendSkill(brief,view?.plan??null,shell);
  const suggested=options.find(s=>s.id===suggestion?.id);
  const target=selected?options.find(s=>s.id===selected):suggested;
  async function change(action:string,taskId?:string){
    if(pending)return;
    wait(true);notify("");
    try{
      if(!taskId&&!id.current)id.current=crypto.randomUUID();
      const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,id:taskId||id.current,skill:target?.id,brief})});
      if(!response.ok)throw Error();
      if(!taskId){id.current="";write("");select("")}
      notify(taskId?"Registro atualizado.":"Pedido preparado para revisão. Abra a ferramenta abaixo para continuar.");
    }catch{notify("Não foi possível confirmar. Confira o histórico antes de repetir.")}
    finally{wait(false);revision(n=>n+1)}
  }
  const tower=shell==="admin";
  const number=tower?level??view?.floor??29:view?.floor??floor;
  const members=view?(tower&&number?onFloor(view.members,number):view.members):[];
  const slice=members.slice(page*24,page*24+24);
  const floors:FloorChoice|null=tower?{current:number??29,choose:f=>{setLevel(f);setPage(0);setRoom(home?"finance":"support")}}:null;
  function close(){
    if(!home)setView(null);
    setTab(null);
  }
  const desk=<section id="equipe" aria-label="Coordenação da equipe" className="my-3 min-w-0 scroll-mt-20 rounded-xl border border-slate-200 bg-white p-3 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-auto flex items-center gap-2 font-medium text-slate-800"><Boxes size={18} className="text-blue-700"/>{brand||"ConnectyHub Tower"} {number?"· "+number+"º andar":""}</span>
      <button className={tab==="tower"?primary:button} aria-expanded={tab==="tower"} onClick={()=>{if(tab==="tower")return close();if(!home)setView(null);setTab("tower")}}>Ver escritório 3D</button>
      <button className={tab==="tower"?button:primary} aria-expanded={tab==="work"} onClick={()=>{if(!home)setView(null);setTab(tab==="work"?null:"work")}}><Network size={16}/>Coordenar tarefas</button>
      {tab&&<button aria-label="Fechar escritório" className={button} onClick={close}><X size={16}/></button>}
    </div>
    {tab&&<div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
      {!view&&<p role="status">{error?"Escritório indisponível. Confira a sessão.":"Consultando equipe…"}</p>}
      {view&&<p className="text-xs text-slate-600">{view.partial?"Dados parciais · ":""}Leitura às {new Date(view.observedAt).toLocaleTimeString("pt-BR")} · Atualização a cada 30 segundos</p>}
      {view&&tab==="tower"&&<>
        {cityError&&<p role="status">A cidade não carregou. Você pode continuar no escritório ou tentar novamente.</p>}
        {floors&&<div className="flex flex-wrap gap-1" role="group" aria-label="Andares da ConnectyHub">{headOfficeFloors.map(([f,label])=>
          <button key={f} aria-pressed={floors.current===f} className={floors.current===f?primary:button} onClick={()=>floors.choose(f)}>{f}º andar · {label}</button>)}</div>}
        <div className="flex flex-wrap gap-1">
          {home&&number&&!missing&&<button className={room==="universe"?primary:button} onClick={()=>visit(room==="universe"?"welcome":"universe")}>{room==="universe"?"Voltar ao escritório":"Explorar Universo"}</button>}
          {room!=="universe"&&(home?rooms:[...rooms.slice(0,-1),["ops","Andar inteiro"]]).map(([key,label])=><button key={key} onClick={()=>visit(key)} className={room===key?primary:button}>{label}</button>)}</div>
        {home?<div ref={stage} className="h-[min(58vh,540px)] min-h-64 overflow-hidden rounded-xl bg-slate-900 text-white">
          {missing&&<p className="p-5">Visualização 3D indisponível. A equipe está listada abaixo.</p>}
        </div>:<>
        <Script src="/tower/tower-office.js" onError={()=>setMissing(true)}/>
        {missing?<p>Não foi possível abrir a cena 3D.</p>:createElement("tower-office",{key:number??0,room,floor:number??0,roster:JSON.stringify(slice),className:"block h-[min(58vh,540px)] min-h-64 overflow-hidden rounded-xl bg-slate-900 text-white"})}
        </>}
        <p className="text-xs text-slate-600">{room==="universe"?"Selecione Passear a pé e escolha o destino. Entre na Tower para subir ao seu andar.":home?"Arraste para olhar, toque no chão para andar e use a pinça ou a roda do mouse para aproximar. Escolha um setor para ir direto até ele.":"Arraste para girar e use o zoom para aproximar."} Os movimentos são ilustrativos. A etiqueta indica a atividade registrada.</p>
        {members.length>24&&<div className="flex flex-wrap gap-2">{Array.from({length:Math.ceil(members.length/24)},(_,i)=><button key={i} className={page===i?primary:button} onClick={()=>setPage(i)}>Grupo {i+1}</button>)}</div>}
        <ul className="grid max-h-44 gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
          {slice.map(m=><li key={m.id} className="min-w-0 rounded-lg bg-slate-50 px-3 py-2"><b className="block truncate">{m.name}</b>
            <span className={m.working?"text-emerald-800":"text-slate-600"}>{m.state}</span></li>)}
        </ul>
      </>}
      {view&&tab==="work"&&(!view.canManage?<p>Peça a um administrador da empresa para coordenar as tarefas.</p>:!view.tasks?
        <p>Histórico indisponível. Não foi possível confirmar o acesso às tarefas.</p>:<>
        <h3 className="font-semibold">Max · Coordenação da equipe</h3>
        <p className="text-xs text-slate-600">Descreva o pedido. A sugestão usa palavras-chave e as funções do plano. Preparar uma tarefa não consome créditos nem executa ações externas.</p>
        <fieldset disabled={pending} className="space-y-2">
          <textarea aria-label="Pedido para a equipe" className="block w-full rounded-lg border border-slate-200 p-3" rows={2} maxLength={900} value={brief}
            placeholder="Ex. Criar uma arte para o lançamento de um empreendimento" onChange={e=>{write(e.target.value);id.current="";notify("")}}/>
          <div className="flex flex-wrap gap-2">
            <select className="min-w-0 max-w-full rounded-lg border border-slate-200 p-2" aria-label="Responsável" value={selected} onChange={e=>{select(e.target.value);id.current=""}}>
              <option value="">{suggested?"Sugestão · "+suggested.specialist:"Escolher uma função"}</option>
              {options.map(s=><option value={s.id} key={s.id}>{s.specialist}</option>)}
            </select>
            <button className={primary} disabled={!target||brief.trim().length<3} onClick={()=>change("prepare")}>Preparar tarefa</button>
          </div>
          {target&&<p className="text-sm text-slate-600">{target.steps} {target.cost}</p>}
        </fieldset>
        {notice&&<p role="status">{notice}</p>}
        <h4 className="font-semibold">Últimas tarefas</h4>
        {!view.tasks.length&&<p>Nenhuma tarefa registrada.</p>}
        <div className="max-h-72 divide-y divide-slate-100 overflow-auto">{view.tasks.map(t=>{
          const s=options.find(o=>o.id===t.skill&&o.version===t.version);
          return <article className="space-y-2 py-3" key={t.id}>
            <div className="text-xs text-slate-600">{t.origin==="max"?"Max · ":""}{s?.specialist??"Função indisponível"} · v{t.version} · {new Date(t.created_at).toLocaleString("pt-BR")} · {t.status==="prepared"?"Para revisão":t.status==="reviewed"?"Revisada":"Cancelada"}</div>
            <p className="break-words">{t.brief}</p>
            {t.status==="prepared"&&<div className="flex flex-wrap gap-2">
              {s?.href&&<Link className={primary} href={s.href+(s.id==="design"?"?tarefa="+t.id:"")}>Abrir ferramenta</Link>}
              <button className={button} disabled={pending} onClick={()=>change("reviewed",t.id)}><ClipboardCheck size={15}/>Marcar revisada</button>
              <button className={button} disabled={pending} onClick={()=>change("cancelled",t.id)}>Cancelar tarefa</button>
            </div>}
          </article>;
        })}</div>
      </>)}
    </div>}
  </section>;
  if(!home)return desk;
  return <>
    <Script type="module" src="/tower/tower-explore.js" onError={()=>setMissing(true)}/>
    {home(view,error,(target,sector)=>{
      if(sector)visit(sector);
      setTab(target);
    },missing||!view?<span role="status">{missing?"3D indisponível neste navegador":error?"Não foi possível consultar a equipe":"Abrindo escritório…"}</span>:
      createElement("tower-explore",{ref:setScene,brand,logo,key:JSON.stringify([number,brand,logo]),floor:number??0,roster:JSON.stringify(slice),className:"block h-full w-full"}),visit,room,floors)}
    {tab&&<dialog ref={dialog} aria-label="Meu escritório" onCancel={close}
      style={{backgroundColor:"#fff"}} className="m-auto max-h-[94dvh] w-[min(96vw,1360px)] max-w-none overflow-y-auto rounded-2xl bg-white px-3 backdrop:bg-slate-950/65">
      {desk}
    </dialog>}
  </>;
}
