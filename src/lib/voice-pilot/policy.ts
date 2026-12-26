import { z } from "zod";
export const policySchema = z.object({
  scheduled:z.boolean(),sdr:z.boolean(),always:z.boolean(),
  start:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),end:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  incoming:z.number().int().min(1).max(120), commercial:z.number().int().min(1).max(120),callback:z.number().int().min(1).max(120),
  daily:z.number().int().min(0).max(1440),warn:z.number().int().min(5).max(300),
  voice:z.string().uuid().nullable()
}).strict().refine(p=>p.always||p.start<p.end);
export type VoicePolicy=z.infer<typeof policySchema>;
export const defaults:VoicePolicy={scheduled:false,sdr:false,always:true,start:"09:00",end:"18:00",incoming:15,commercial:30,callback:10,daily:3,warn:60,voice:null};
/** requested: o próprio contato escreveu "me liga" e confirmou em seguida. */
export type Kind="incoming"|"commercial"|"callback"|"requested"|"guided";
/** Teto técnico de cada ligação nesta fase, em minutos. A tela e o motor usam o mesmo número. */
export const maxCallMinutes=10;
export const minutesFor=(p:VoicePolicy,k:Kind)=>p[k==="requested"||k==="guided"?"callback":k];
export const sessionCap=(p:VoicePolicy)=>Math.min(maxCallMinutes,Math.max(p.incoming,p.commercial,p.callback))*60;
export function policyFor(raw:unknown){
 const p=policySchema.safeParse(raw);
 return p.success?p.data:raw==null?defaults:{...defaults,daily:0};
}
/** Início do dia em Brasília (UTC-3, sem horário de verão). */
export const dayStart=(now=Date.now())=>new Date(now-10800000).toISOString().slice(0,10)+"T03:00:00Z";
export function withinReception(p:VoicePolicy,now=new Date()){
 const local=new Intl.DateTimeFormat("pt-BR",{hourCycle:"h23",timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"}).format(now);
 return p.always||(local>=p.start&&local<p.end)
}
export function permits(p:VoicePolicy,k:Kind,now=new Date()){
 return p.daily>0&&(k==="requested"||k==="guided"||(k==="incoming"?withinReception(p,now):p.scheduled&&(k==="callback"||p.sdr)))
}
export function callLimit(p:VoicePolicy,k:Kind,cap:number,used:number,available=Infinity){
 return Math.max(0,Math.floor(Math.min(minutesFor(p,k)*60,cap,p.daily*60-used,available)))
}
