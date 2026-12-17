"use client";
import {useState} from "react";
import Link from "next/link";
import {ArrowRight, ChevronDown, Search} from "lucide-react";
import ui from "./development.module.css";

export type Destination={id:string;name:string;slug?:string|null;linked?:boolean;status?:string|null};
const fold=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");
export function destinationGroups(items:Destination[],query=""){
 const groups=new Map<string,Destination[]>(),seen=new Set<string>(),term=fold(query);
 for(const item of items){
   if(seen.has(item.id)||!fold([item.name,item.slug,item.id].join(" ")).includes(term))continue;
   seen.add(item.id);
   const k=item.name.toLocaleLowerCase("pt-BR").trim().replace(/\s+/g," ")||item.id;
   const list=groups.get(k)??[];
   list.push(item);groups.set(k,list);
 }
 return Array.from(groups.values(),list=>list.sort((a,b)=>Number(!!b.linked)-Number(!!a.linked)))
   .sort((a,b)=>a[0].name.localeCompare(b[0].name,"pt-BR"));
}

export function CompanyDirectory({items,href}:{items:Destination[];href:(id:string)=>string}){
 const [query,setQuery]=useState("");
 const groups=destinationGroups(items,query);
 function row(c:Destination,nested=false){
   return <Link key={c.id} prefetch={false} href={href(c.id)}>
    <span>{!nested&&<strong>{c.name}</strong>}<small>{c.slug||c.id}</small></span>
    {c.linked&&<span className={ui.good}>Projeto WhatsApp</span>}<ArrowRight size={15}/>
   </Link>;
 }
 return <div className={ui.directory}>
   <label className={ui.search}><Search size={16}/><input type="search" aria-label="Buscar empresa" placeholder="Buscar por empresa ou identificador" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className={ui.results} key={query}>
    {groups.map(list=>list.length===1?row(list[0]):<details key={list[0].id}>
      <summary><strong>{list[0].name}</strong>{list[0].linked&&<span className={ui.good}>Projeto WhatsApp</span>}<small>{list.length} cadastros</small><ChevronDown size={16}/></summary>
      <div>{list.map(c=>row(c,true))}</div>
    </details>)}
    {!groups.length&&<p role="status">Nenhuma empresa encontrada.</p>}
   </div>
 </div>;
}

// Never choose a destination from a repeated label. Submit only the exact ID.
export function DestinationSelect({items,value,onSelect,label,name,disabled}:{items:Destination[];value:string;onSelect:(id:string)=>void;label:string;name?:string;disabled?:boolean}){
 const groups=destinationGroups(items);
 const [pending,setPending]=useState("");
 const group=groups.find(list=>list.some(c=>c.id===(value||pending)));
 return <div className={ui.selects}>
   <select disabled={disabled} aria-label={label} required name={group?.length===1?name:undefined} value={group?.[0].id??""}
     onChange={e=>{const id=e.target.value;const g=groups.find(list=>list[0].id===id);setPending(id);onSelect(g?.length===1?id:"")}}>
    <option value="">Selecione {label.toLowerCase()}</option>
    {groups.map(list=><option key={list[0].id} value={list[0].id}>{list[0].name}{list.length>1?" ("+list.length+" cadastros)":""}</option>)}
   </select>
   {group&&group.length>1&&<select disabled={disabled} name={name} required aria-label="Escolher cadastro pelo identificador" value={value} onChange={e=>onSelect(e.target.value)}>
     <option value="">Escolha o cadastro pelo identificador</option>
     {group.map(c=><option key={c.id} value={c.id}>{c.linked?"Projeto WhatsApp · ":""}{c.slug||c.id}</option>)}
   </select>}
 </div>;
}
