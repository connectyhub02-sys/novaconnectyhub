import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {AccountCapacity} from './account-capacity-policy';
import {officialAccountCapacity} from './account-capacity';
import {automaticCampaignPause,campaignPause} from './campaign-pause-policy';

export function capacityPause(account:AccountCapacity|undefined,attempts=0,now=Date.now()) {
 const unknown=!account||!account.identified||account.errors.length>0||(!account.unlimited&&account.availableEstimate===null);
 if(unknown)return automaticCampaignPause(Object.assign(new Error('Aguardando confirmação da capacidade da conta pela Meta. Nenhum novo envio será feito antes da conferência.'),{code:'meta_capacity_check'}),attempts,now);
 if(account.blocked&&!account.limitReached)return campaignPause(Object.assign(new Error('A Meta restringiu esta conta por um motivo diferente do limite. Abra as informações da conta antes de retomar.'),{code:'meta_account_restricted',diagnostic:account.issues}));
 if(account.limitReached||account.availableEstimate===0){
  const forecast=Date.parse(account.nextObservedReleaseAt||'');
  // A known release can be hours away. Do not wake hourly before capacity can return.
  const retryAt=new Date(Math.max(now+300000,Number.isFinite(forecast)?forecast:0)).toISOString();
  return {...automaticCampaignPause(Object.assign(new Error('Limite da conta atingido. A campanha aguarda capacidade e continuará automaticamente pelos contatos pendentes após nova conferência da Meta.'),{code:'meta_capacity_wait',retryAt,diagnostic:{account:account.id,issues:account.issues}}),attempts,now),retry_after:retryAt};
 }
 return null;
}

/** One read per organization/batch. The single-concurrency worker reserves conservatively below. */
export function campaignCapacityGate(client:SupabaseClient){
 const cache=new Map<string,Promise<AccountCapacity[]>>();
 return async(org:string,phone:string,attempts=0)=>{
  let read=cache.get(org);if(!read){read=officialAccountCapacity(client,org).catch(()=>[]);cache.set(org,read);}
  const account=(await read).find(a=>a.numbers.some(n=>n.id===phone));
  const pause=capacityPause(account,attempts);
  return {pause,reserve:()=>{if(account&&account.availableEstimate!==null)account.availableEstimate=Math.max(0,account.availableEstimate-1);}};
 };
}

/** A generic 131048 is NOT proof of a capacity limit. Only confirmed account capacity arms automatic waiting. */
export async function armConfirmedCapacityPauses(client:SupabaseClient){
 const rows=await client.from('meta_whatsapp_campaigns').select('id,organization_id,phone_number_id,auto_retry_attempts').eq('status','paused').eq('pause_code','131048').eq('auto_resume',false).limit(20);
 if(rows.error)throw new Error('Não foi possível conferir as campanhas restringidas.');
 const cache=new Map<string,AccountCapacity[]>();
 for(const c of rows.data??[]){
  const pending=await client.from('meta_whatsapp_campaign_recipients').select('id',{head:true,count:'exact'}).eq('organization_id',c.organization_id).eq('campaign_id',c.id).eq('status','pending');
  if(pending.error)throw new Error('Falha ao conferir pendências.');if(!pending.count)continue;
  let accounts=cache.get(c.organization_id);if(!accounts){accounts=await officialAccountCapacity(client,c.organization_id).catch(()=>[]);cache.set(c.organization_id,accounts);}
  const account=accounts.find(a=>a.numbers.some(n=>n.id===c.phone_number_id));
  if(!account?.identified||!account.limitReached||account.errors.length)continue;
  const pause=capacityPause(account,c.auto_retry_attempts);
  const update=await client.from('meta_whatsapp_campaigns').update({...pause,updated_at:new Date().toISOString()}).eq('organization_id',c.organization_id).eq('id',c.id).eq('status','paused').eq('pause_code','131048').eq('auto_resume',false);
  if(update.error)throw new Error('Falha ao registrar espera por capacidade.');
 }
}

export async function recoveryStillEligible(client:SupabaseClient,org:string,source:string){
 const row=await client.from('meta_whatsapp_campaign_recipients').select('message_id').eq('organization_id',org).eq('id',source).maybeSingle();
 if(row.error)throw new Error('Não foi possível conferir o envio original.');if(!row.data?.message_id)return false;
 const message=await client.from('meta_whatsapp_messages').select('status,error_code,updated_at,phone_number_id,provider_message_id').eq('organization_id',org).eq('id',row.data.message_id).maybeSingle();
 if(message.error)throw new Error('Não foi possível conferir o resultado original.');const m=message.data;
 if(!m||m.status!=='failed'||!['131048','131049'].includes(m.error_code))return false;
 if(m.error_code==='131049'&&Date.parse(m.updated_at)>Date.now()-86400000)return false;
 if(!m.provider_message_id)return true;
 const delivered=await client.from('meta_whatsapp_receipts').select('provider_message_id',{head:true,count:'exact'}).eq('phone_number_id',m.phone_number_id).eq('provider_message_id',m.provider_message_id).in('status',['delivered','read']);
 if(delivered.error)throw new Error('Não foi possível conferir os recibos originais.');return !delivered.count;
}
