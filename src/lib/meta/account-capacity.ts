import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {officialNumberInsights} from './number-insights';
import type {OfficialConnection} from './whatsapp-cloud';
import {numberRecord,numberRows} from './number-insights-policy';
import {capacityLimit,remainingCapacity,type AccountCapacity,type CapacityIssue} from './account-capacity-policy';

/** Group by the BUSINESS identity returned by Meta, never by phone or tenant alone. */
export async function officialAccountCapacity(client:SupabaseClient,org:string){
 const result=await client.from('meta_whatsapp_connections').select('*').eq('organization_id',org);
 if(result.error)throw Error('Não foi possível consultar as contas comerciais.');
 const all=(result.data??[]) as (OfficialConnection&{label?:string})[],active=all.filter(c=>c.status==='connected');
 const groups=new Map<string,{account:AccountCapacity;wabas:Set<string>}>();
 // Small concurrency bounds cold Meta reads; subsequent polls use the shared 10 min cache.
 for(let offset=0;offset<active.length;offset+=4){
  const snapshots=await Promise.all(active.slice(offset,offset+4).map(async c=>{
   try{return {c,data:await officialNumberInsights(client,c,'overview',7)};}catch{return {c,data:{errors:{connection:'Diagnóstico da Meta indisponível. Tente atualizar.'}}};}
  }));
  for(const {c,data} of snapshots){
   const d=numberRecord(data),business=numberRecord(d.business),number=numberRecord(d.number),health=numberRecord(d.health);
   const identified=typeof business.id==='string'&&/^\d+$/.test(business.id),id=identified?`business:${business.id}`:`waba:${c.waba_id}`;
   let group=groups.get(id);
   if(!group){group={wabas:new Set(),account:{id,identified,limit:null,unlimited:false,blocked:false,limitReached:false,observedRecipients:null,pendingRecipients:null,availableEstimate:null,observedAt:null,usageAt:null,issues:[],errors:[],numbers:[]}};groups.set(id,group);}
   group.wabas.add(c.waba_id);const a=group.account,limit=capacityLimit(number.whatsapp_business_manager_messaging_limit);
   if(limit!==null)a.limit=a.limit===null?limit:Math.min(a.limit,limit);
   a.unlimited ||= number.whatsapp_business_manager_messaging_limit==='TIER_UNLIMITED';
   a.numbers.push({id:c.phone_number_id,label:`${c.label||c.verified_name||'Número'} · ${c.display_phone}`,quality:String(number.quality_rating||''),state:String(health.can_send_message||'UNKNOWN'),notices:numberRows(d.notices).map(String).slice(0,5)});
   const issues=numberRows(d.issues).map(numberRecord).filter(i=>!i.calling) as CapacityIssue[];
   for(const issue of issues)if(!a.issues.some(i=>i.code===issue.code&&i.entity===issue.entity))a.issues.push(issue);
   a.limitReached ||= issues.some(i=>['141012','141015'].includes(i.code));
   a.blocked ||= business.can_send_message==='BLOCKED'||a.limitReached;
   a.errors.push(...Object.values(numberRecord(d.errors)).map(String));
   if(d.refreshing)a.errors.push('Diagnóstico sendo atualizado. Consulte novamente em alguns instantes.');
   if(typeof d.observedAt==='string')a.observedAt=!a.observedAt||d.observedAt<a.observedAt?d.observedAt:a.observedAt;
  }
 }
 for(const {account:a,wabas} of groups.values()){
  const phones=all.filter(c=>wabas.has(c.waba_id)).map(c=>c.phone_number_id);
  const usage=await client.rpc('meta_account_capacity_usage',{p_org:org,p_phones:phones});
  if(usage.error)a.errors.push('Consumo indisponível. O saldo restante não pode ser estimado.');
  else {a.observedRecipients=Number(usage.data.observedRecipients);a.pendingRecipients=Number(usage.data.pendingRecipients);a.usageAt=usage.data.observedAt;a.nextObservedReleaseAt=a.identified&&typeof usage.data.nextObservedReleaseAt==='string'?usage.data.nextObservedReleaseAt:null;}
  a.availableEstimate=remainingCapacity(a.limit,a.observedRecipients,a.pendingRecipients,a.blocked);
  if(!a.identified&&!a.blocked)a.availableEstimate=null;
 }
 return [...groups.values()].map(g=>g.account);
}
