"use client";
import { createElement, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Script from "next/script";
import { ArrowRight, Building2, Footprints, LogOut, Map as MapIcon, Maximize, Menu, Route, Volume2, VolumeX, X } from "lucide-react";
import type { OfficeView, Space, TeamMember } from "@/lib/client-os/coordination";
import { sectorRooms } from "@/lib/client-os/sector-robots";
import s from "./team-desk.module.css";

/** ConnectyHub occupies two floors of the Tower: operations on 29, the board with Max on 30. */
export const headOfficeFloors=[[29,"Operações"],[30,"Diretoria"]] as const;
const board:TeamMember={id:"max",name:"Max · CTO",sector:"management",human:false,working:false,state:"Direção da ConnectyHub"};
const onFloor=(members:TeamMember[],floor:number)=>floor===30?[board]:members;

const operationRooms=[["support","Atendimento"],["accounting","Vendas e Social Media"],["finance","Anúncios"],["insights","Automações e IA"],["lounge","Sala de descanso"],["review","Sala de reunião"],["sea","Vista mar"]];
const boardRooms=[["strategy","Diretoria"],["review","Sala de reunião"],["sea","Vista mar"]];

type Explorer=HTMLElement & {present?:(host:HTMLElement|null)=>void;visit?:(room:string)=>void;introduce?:(id:string)=>void;choose?:(index:number)=>void};
type Place={label:string;current:boolean};
type Mode="office"|"city";
export type OfficeStage={
  view:OfficeView|null;failed:boolean;scene:ReactNode;overlay:ReactNode;room:string;rooms:string[][];
  floors:{current:number;choose:(floor:number)=>void}|null;
  visit:(room:string)=>void;open:(mode:Mode)=>void;tour:()=>void;
};
type DeskProps={companyId:string;brand?:string;logo?:string;shell:Space;home:(stage:OfficeStage)=>ReactNode};

/** Each stop shows a place; sector stops are received by that sector's robot. */
type Stop={title:string;text:string;room?:string;sector?:string;city?:true};
const tourStops:Stop[]=[
  {title:"Bem-vindo ao seu escritório",text:"Cada área do painel tem um robô. Ele só trabalha quando existe trabalho de verdade. Vou apresentar um por um.",room:"welcome"},
  ...sectorRooms.map(r=>({title:r.name,text:r.about,room:r.room,sector:r.id})),
  {title:"Sala de descanso",text:"Quem está livre toma um café, caminha ou olha o mar até chegar o próximo trabalho.",room:"lounge"},
  {title:"A cidade",text:"Do lado de fora fica o Universo ConnectyHub. Passeie pela orla, conheça os prédios e volte quando quiser.",city:true},
];

export function TeamDesk(props:DeskProps){
  return <OfficeSession key={props.shell+props.companyId} {...props}/>;
}
function OfficeSession({companyId,shell,home,brand,logo}:DeskProps){
  const [scene,setScene]=useState<Explorer|null>(null);
  const stage=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLDivElement>(null);
  const [view,setView]=useState<OfficeView|null>(null);
  const [mode,setMode]=useState<Mode|null>(null);
  const [error,setError]=useState(false);
  const [cityError,setCityError]=useState(false);
  const [room,setRoom]=useState("welcome");
  const [missing,setMissing]=useState(false);
  const [level,setLevel]=useState(29);
  const [picked,pick]=useState<string|null>(null);
  const [step,setStep]=useState<number|null>(null);
  const [menu,setMenu]=useState(false);
  const [map,setMap]=useState(false);
  const [sound,setSound]=useState(false);
  const [places,setPlaces]=useState<Place[]>([]);

  const tower=shell==="admin",number=tower?level:view?.floor;
  const members=view?(tower?onFloor(view.members,level):view.members).slice(0,24):[];
  const rooms=tower&&level===30?boardRooms:operationRooms;

  useEffect(()=>{
    const el=scene;
    if(!el||missing)return;
    const fail=()=>setMissing(true);
    const lost=()=>{setCityError(true);setMode(m=>m&&"office")};
    // Taking the lift from the street ends the walk and brings the visitor back to the office.
    const moved=(e:Event)=>{setRoom((e as CustomEvent<string>).detail);setMode(m=>m&&"office")};
    const chosen=(e:Event)=>{setStep(null);pick((e as CustomEvent<string>).detail)};
    const listed=(e:Event)=>setPlaces((e as CustomEvent<Place[]>).detail);
    el.addEventListener("placeschange",listed);el.addEventListener("cityerror",lost);el.addEventListener("roomchange",moved);
    el.addEventListener("memberselect",chosen);el.addEventListener("unavailable",fail);
    return ()=>{el.removeEventListener("placeschange",listed);el.removeEventListener("cityerror",lost);el.removeEventListener("roomchange",moved);
      el.removeEventListener("memberselect",chosen);el.removeEventListener("unavailable",fail)};
  },[scene,missing]);
  const open=mode!==null;
  useEffect(()=>{
    const el=dialog.current;
    if(!el||!open)return;
    el.showModal();
    const page=document.documentElement,before=page.style.overflow;
    page.style.overflow="hidden";
    return ()=>{page.style.overflow=before;el.close()};
  },[open]);
  useEffect(()=>{
    const el=scene;
    if(!el||missing)return;
    let disposed=false;
    void customElements.whenDefined("tower-explore").then(()=>{
      if(disposed)return;
      if(!el.present)return setMissing(true);
      el.present(open?stage.current:null);
      if(mode==="city")el.visit?.("universe");
    });
    return ()=>{disposed=true};
  },[open,mode,scene,missing]);

  const url="/api/dashboard/office/work?view=tower&shell="+shell+"&companyId="+encodeURIComponent(companyId);
  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>,controller:AbortController|undefined;
    async function load(){
      clearTimeout(timer);controller?.abort();
      if(document.hidden){controller=undefined;return}
      const req=new AbortController();controller=req;
      const deadline=setTimeout(()=>req.abort(),12000);
      try{
        const res=await fetch(url,{cache:"no-store",signal:req.signal});
        if(!res.ok)throw Error();
        const data:OfficeView=await res.json();
        if(data.organizationId!==companyId)throw Error();
        if(req===controller&&!req.signal.aborted){setView(data);setError(false)}
      }catch{if(controller===req){setView(null);setError(true)}}
      finally{clearTimeout(deadline);if(controller===req&&!document.hidden)timer=setTimeout(load,open?10000:20000)}
    }
    void load();document.addEventListener("visibilitychange",load);
    return ()=>{document.removeEventListener("visibilitychange",load);clearTimeout(timer);controller?.abort();controller=undefined};
  },[companyId,url,open]);

  function visit(key:string){
    setCityError(false);pick(null);setStep(null);setRoom(key);scene?.visit?.(key);
  }
  function meet(id:string){setStep(null);pick(id);scene?.introduce?.(id)}
  function start(next:Mode){
    pick(null);setStep(null);setCityError(false);setPlaces([]);
    if(next==="office"&&mode==="city")scene?.visit?.("welcome");
    setMode(next);
  }
  const close=useCallback(()=>{
    if(document.fullscreenElement)void document.exitFullscreen();
    setMode(null);setStep(null);pick(null);setMenu(false);
  },[]);
  /** Closing the card lets the robot go back to its routine. */
  function release(){pick(null);scene?.introduce?.("")}
  // The menu stays open while places are tried. Only guided visits close it, as they have their own controls.


  // The first person of the sector receives the visitor: attendants first, otherwise the robot.
  const guide=(stop:Stop)=>stop.sector?members.find(m=>m.sector===stop.sector&&m.working)??members.find(m=>m.sector===stop.sector):undefined;
  function go(index:number){
    const stop=tourStops[index];
    if(!stop){setStep(null);return}
    if(tower)setLevel(29);
    pick(null);setMode(m=>m==="city"?"office":m??"office");
    setStep(index);
    const person=guide(stop);
    if(person&&scene?.introduce)scene.introduce(person.id);
    else scene?.visit?.(stop.room??"welcome");
    if(stop.room)setRoom(stop.room);
  }

  const stop=step===null?null:tourStops[step],person=stop?guide(stop):members.find(m=>m.id===picked);
  const about=person&&sectorRooms.find(r=>r.id===person.sector);
  const overlay=stop?<section className={s.card} aria-live="polite" aria-label="Tour pelo escritório" data-mode={person?.mode}>
    <button type="button" className={s.close} aria-label="Encerrar tour" onClick={()=>visit("welcome")}><X size={17}/></button>
    <h3>{stop.title}</h3><p>{stop.text}</p>
    {person&&<p className={s.state}><i/>{person.sector==="support"?person.name+": ":""}{person.state}</p>}
    {person?.today&&<p>{person.today}</p>}
    <nav>
      {step!>0&&<button type="button" onClick={()=>go(step!-1)}>Voltar</button>}
      {stop.city?<button type="button" className={s.primary} onClick={()=>start("city")}><Footprints size={16}/>Passear pela cidade</button>
        :<button type="button" className={s.primary} onClick={()=>go(step!+1)}>Próximo<ArrowRight size={15}/></button>}
      {person?.href&&person.mode==="setup"&&<Link href={person.href}>Configurar</Link>}
      <small>{step!+1} de {tourStops.length}</small>
    </nav>
  </section>:person&&mode!=="city"?<section className={s.card} aria-live="polite" aria-label={person.name} data-mode={person.mode}>
    <button type="button" className={s.close} aria-label="Fechar" onClick={release}><X size={17}/></button>
    <h3>{person.name}</h3>
    <p className={s.state}><i/>{person.state}</p>
    {person.mode==="setup"&&<p>Configure este setor para eu começar.</p>}
    {person.today&&<p>{person.today}</p>}
    {about&&<p>{person.human?"Agente de WhatsApp da sua empresa.":about.about}</p>}
    {person.href&&<nav><Link className={s.primary} href={person.href}>{person.mode==="setup"?"Configurar agora":person.mode==="attention"?"Ver o que precisa":"Abrir "+(about?.name??"setor")}<ArrowRight size={15}/></Link></nav>}
  </section>:null;

  const canvas=missing||!view?<span role="status">{missing?"3D indisponível neste navegador":error?"Não foi possível consultar a equipe":"Abrindo escritório…"}</span>:
    createElement("tower-explore",{ref:setScene,brand,logo,key:JSON.stringify([number,brand,logo]),floor:number??0,intro:companyId,roster:JSON.stringify(members),className:"block h-full w-full"});
  return <>
    <Script type="module" src="/tower/tower-explore.js" onError={()=>setMissing(true)}/>
    {home({view,failed:error,scene:canvas,overlay:open?null:overlay,room,rooms,visit,open:start,tour:()=>go(0),
      floors:tower?{current:level,choose:f=>{setLevel(f);setRoom("welcome");pick(null);setStep(null)}}:null})}
    {open&&<dialog ref={dialog} aria-label={mode==="city"?"Passear pela cidade":"Meu escritório"} onCancel={e=>{e.preventDefault();if(menu)setMenu(false);else close()}} className={s.world}>
      <div ref={frame} className={s.frame} data-menu={menu||undefined}>
        <div className={s.stage} data-map={map||undefined}><div ref={stage} className="h-full w-full"/>
          {cityError&&<p role="status" className={s.notice}>A cidade não abriu. Tente de novo em instantes.</p>}
          {overlay}
        </div>
        {!menu&&<button type="button" className={s.burger} aria-label="Menu do passeio" title="Menu" onClick={()=>setMenu(true)}><Menu size={22}/></button>}
        {menu&&<div className={s.shade} data-card={!!person&&mode==="office"||undefined}>
          <nav className={s.menu} aria-label="Lugares do passeio">
            <button type="button" autoFocus onClick={()=>setMenu(false)}><X size={18}/>Fechar menu</button>
            <button type="button" onClick={close}><LogOut size={18}/>Voltar ao painel</button>
            {mode==="city"?<>
              <button type="button" className={s.lead} onClick={()=>start("office")}><Building2 size={18}/>Voltar ao escritório</button>
              {!!places.length&&<h3>Lugares da cidade</h3>}
              {places.map((p,i)=><button key={p.label} type="button" aria-current={p.current||undefined} onClick={()=>{if(p.label==="Visita guiada")setMenu(false);scene?.choose?.(i)}}>{p.label}</button>)}
            </>:<>
              {!!number&&<button type="button" className={s.lead} onClick={()=>start("city")}><Footprints size={18}/>Passear pela cidade</button>}
              <button type="button" className={s.lead} onClick={()=>{setMenu(false);go(0)}}><Route size={18}/>Fazer o tour</button>
              <h3>Lugares do escritório</h3>
              {rooms.map(([key,label])=><button key={key} type="button" aria-current={!person&&room===key||undefined} onClick={()=>visit(key)}>{label}</button>)}
              <h3>Quem está aqui</h3>
              {members.map(m=><button key={m.id} type="button" data-mode={m.mode} aria-current={person?.id===m.id||undefined} onClick={()=>meet(m.id)}><span>{m.name}<small>{m.state}</small></span></button>)}
            </>}
            <h3>Opções</h3>
            <button type="button" aria-pressed={map} onClick={()=>setMap(v=>!v)}><MapIcon size={18}/>{map?"Esconder mapa":"Mostrar mapa"}</button>
            <button type="button" aria-pressed={sound} onClick={()=>{
              const control=stage.current?.querySelector<HTMLButtonElement>(".scene-sound");
              control?.click();setSound(control?.ariaPressed==="true");
            }}>{sound?<VolumeX size={18}/>:<Volume2 size={18}/>}{sound?"Desligar som":"Ligar som"}</button>
            <button type="button" className={s.wide} onClick={()=>{
              if(document.fullscreenElement)void document.exitFullscreen();else void frame.current?.requestFullscreen?.().catch(()=>{});
            }}><Maximize size={18}/>Tela cheia</button>
          </nav>
        </div>}
      </div>
    </dialog>}
  </>;
}
