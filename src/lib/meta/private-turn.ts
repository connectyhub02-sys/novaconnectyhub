import type { SupabaseClient } from "@supabase/supabase-js";
import { updateLeadMetadata } from "@/lib/leads/metadata-update";

type Row=Record<string,unknown>;
export type SocialMessage={id:string; direction:"inbound"|"outbound"|"system"|"unknown"; text_content:string|null;
  message_type:string|null;payload:Row|null;occurred_at:string;provider_message_id:string|null;provider_chat_id:string|null};

export function audioAttachment(payload:Row|null,kind="audio") {
  const items=(payload?.message as Row|undefined)?.attachments;
  if(!Array.isArray(items))return null;
  const source=items.find(a=>a?.type===kind)?.payload?.url;
  if(typeof source!=="string")return null;
  try{
    const url=new URL(source);
    return url.protocol==="https:"&&!url.port&&!url.username&&!url.password&&
      /^(?:[a-z0-9-]+\.)+(?:fbcdn\.net|fbsbx\.com|cdninstagram\.com)$|^lookaside\.facebook\.com$/i.test(url.hostname)
      ?url.toString():null;
  }catch{return null;}
}

export async function readPrivateMedia(payload:Row|null,kind:string,limit:number){
  const url=audioAttachment(payload,kind);
  if(!url)return null;
  const response=await fetch(url,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok||!response.body||Number(response.headers.get("content-length"))>limit)return null;
  const reader=response.body.getReader();
  let size=0;
  const chunks:Uint8Array[]=[];
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>limit){await reader.cancel();return null;}
    chunks.push(value);
  }
  if(size<12)return null;
  const buf=Buffer.concat(chunks);
  const head=buf.subarray(0,12).toString("latin1");
  const mimeType=kind==="image"?(head.startsWith("\x89PNG")?"image/png":head.startsWith("\xff\xd8\xff")?"image/jpeg":head.endsWith("WEBP")?"image/webp":null):
    kind==="file"?(head.startsWith("%PDF-")?"application/pdf":null):
    kind==="video"?(head.slice(4,8)==="ftyp"?"video/mp4":null):
    head.startsWith("OggS")?"audio/ogg":head.startsWith("RIFF")&&head.endsWith("WAVE")?"audio/wav":
    head.slice(4,8)==="ftyp"?"audio/mp4":head.startsWith("fLaC")?"audio/flac":
    head.startsWith("ID3")?"audio/mpeg":buf[0]===255 && (buf[1]&240)===240?"audio/aac":
    buf[0]===255 && (buf[1]&224)===224?"audio/mpeg":null;
  return mimeType ? {inlineData:{mimeType,data:buf.toString("base64")}}:null;
}

export const privateSchema={
  type:"OBJECT",properties:{
    reply:{type:"STRING"},
    transcript:{type:"STRING"},
    summary:{type:"STRING"},
    goal:{type:"STRING"},
    objection:{type:"STRING"},
    preference:{type:"STRING"},
    nextStep:{type:"STRING"},
    reaction:{type:"STRING"},
    productPhoto:{type:"STRING"},
    coaching:{type:"STRING",enum:["shorter","explain","gentler","none"]},
    choices:{type:"ARRAY",items:{type:"STRING"}},
    showStore:{type:"BOOLEAN"},
  },required:["reply"],
};
const clean=(value:unknown,max=180)=>typeof value==="string"?value.trim().replace(/\s+/g," ").slice(0,max):"";

export function parsePrivateTurn(text:string,interactive:boolean,store:string|null){
  const row:Row=JSON.parse(text);
  if(!row || typeof row.reply!=="string" || !row.reply.trim() || /https?:\/\//i.test(row.reply))
    throw Error("Resposta privada inválida.");
  const choices=interactive&&Array.isArray(row.choices)?[...new Set(row.choices.map(v=>clean(v,80))
    .filter(c=>c && c.length<=20 && !/[<>{}:@/\\]|\d{6}/.test(c)))].slice(0,3):[];
  const storeUrl=interactive && row.showStore===true && store?.startsWith("https://")?store:null;
  return {reply:row.reply, reaction:["👍","❤️","😊","🎉","👏"].includes(String(row.reaction))?String(row.reaction):null,
    productPhoto:clean(row.productPhoto,150),coaching:["shorter","explain","gentler"].includes(String(row.coaching))?String(row.coaching):null,
    transcript:clean(row.transcript,4000), choices:choices.slice(0,storeUrl?2:3),storeUrl,
    summary:clean(row.summary,420),goal:clean(row.goal),objection:clean(row.objection),preference:clean(row.preference),nextStep:clean(row.nextStep)};
}

export function privateButtons(meta:Row) {
  const buttons:Row[]=[];
  if(typeof meta.social_store_url==="string" && meta.social_store_url.startsWith("https://"))
    buttons.push({type:"web_url",title:"Ver catálogo",url:meta.social_store_url});
  if(Array.isArray(meta.social_choices)) for(const title of meta.social_choices){
    if(typeof title==="string" && title.trim() && title.length<=20 && buttons.length<3)
      buttons.push({type:"postback",title,payload:"ch_choice:"+title});
  }
  return buttons;
}

export async function savePrivateMemory(client:SupabaseClient,organizationId:string,leadId:string,
  turn:ReturnType<typeof parsePrivateTurn>, evidence:string[],at:string){
  if(!turn.summary || !Number.isFinite(Date.parse(at)))return;
  const source=evidence.join(" ").replace(/\s+/g," ").toLowerCase();
  const fact=(v:string)=>v&&source.includes(v.toLowerCase())?v:"";
  const goal=fact(turn.goal), objection=fact(turn.objection), preference=fact(turn.preference);
  await updateLeadMetadata({client,organizationId,leadId,buildUpdate:(metadata)=>{
    const memory=(metadata.lead_memory??{}) as Row;
    if(Date.parse(String(memory.social_event_at))>Date.parse(at))return {metadata};
    const append=(key:string,value:string)=>[...new Set([...(Array.isArray(memory[key])?memory[key]:[]),value].filter(Boolean))].slice(-8);
    return {metadata:{...metadata,ai_summary:turn.summary,
      lead_memory:{...memory,summary:turn.summary,social_event_at:at,goals:append("goals",goal),
        objections:append("objections",objection),preferences:append("preferences",preference),...(turn.nextStep?{nextHumanCue:turn.nextStep}:{})},
      qualification:{...((metadata.qualification??{}) as Row),...(goal?{purpose:goal}:{}),...(objection?{objections:objection}:{})},
    }};
  }});
}

export async function inboundMedia(rows:SocialMessage[],b:import("@/lib/whatsapp/agent-behavior").WhatsappBehaviorConfig){
  const counts:Record<string,number>={audio:b.audioTranscription?3:0,image:b.mediaAnalysis?b.mediaBatchImageLimit:0,
    video:b.mediaAnalysis?b.mediaBatchVideoLimit:0,file:b.mediaAnalysis?b.mediaBatchDocumentLimit:0};
  const parts=[];
  let left=12*1024*1024;
  const newest=Date.parse(rows[0]?.occurred_at);
  for(const row of rows.slice(0,20)){
    if(row.direction!=="inbound" || newest-Date.parse(row.occurred_at)>45000 || left<1024)break;
    if(row.message_type!=="attachment"&&row.message_type!=="audio")continue;
    const items=(row.payload?.message as Row|undefined)?.attachments;
    if(!Array.isArray(items))continue;
    for(const item of items){
      const kind=item?.type;
      if(!Object.hasOwn(counts,kind)||counts[kind]<=0 || left<1024) continue;
      counts[kind]--;
      const media=await readPrivateMedia({message:{attachments:[item]}},kind,Math.min(left,kind==="audio"?6*1024*1024:left)).catch(()=>null);
      if(!media)continue;
      left-=Buffer.byteLength(media.inlineData.data,"base64");
      parts.unshift({row,kind,media});
    }
  }
  return parts;
}

export const learningHints={
  shorter:"Priorize uma resposta mais curta e uma pergunta por vez.",
  explain:"Explique termos técnicos com exemplos simples antes de avançar.",
  gentler:"Dê espaço para o cliente decidir, sem pressão de compra.",
};
