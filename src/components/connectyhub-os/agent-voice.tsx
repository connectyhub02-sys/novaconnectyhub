"use client";
import {useCallback,useState} from "react";
import {PhoneCall,ChevronRight} from "lucide-react";
import {VoiceReceiver} from "./voice-receiver";
export function AgentVoice({org,line,internal=false}:{org?:string;line?:string;internal?:boolean}){
 const [open,setOpen]=useState(false);
 const post=useCallback(async<T,>(body:object)=>{
 const res=await fetch("/api/dashboard/voice-pilot",{method:"POST",headers:{"Content-Type":"application/json","x-company":org??""},body:JSON.stringify(body)});
 const data=await res.json();if(!res.ok)throw Error(data.error??"Voz indisponível.");return data as T
 },[org]);
 return <div className="my-2 min-w-0 text-xs">
 <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 font-semibold text-blue-800"><PhoneCall size={16}/>Ligações pelo WhatsApp<ChevronRight className={open?"rotate-90":""} size={15}/></button>
 {open&&<div className="mt-2">{org&&line?<VoiceReceiver key={line} post={post} line={line}/>:<p>{internal?"Conecte o WhatsApp da linha de teste.":"Voz em teste na ConnectyHub. Ligações automáticas indisponíveis para esta empresa."} <a className="text-blue-700 underline" href={internal?"/admin/whatsapp/ligacoes":"/dashboard/ligacoes"}>Ver histórico e simulador</a></p>}</div>}</div>
}
