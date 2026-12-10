import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {officialAccountCapacity} from './account-capacity';
import {capacityPause} from './campaign-capacity';

export async function campaignQueueContext(client:SupabaseClient,org:string,sender:string,current?:string){
 const accounts=await officialAccountCapacity(client,org);
 const account=accounts.find(a=>a.numbers.some(n=>n.id===sender));
 if(!account?.identified)throw new Error('Não foi possível identificar a conta comercial. Salve um rascunho e atualize antes de programar os envios.');
 const assigned=await client.rpc('assign_meta_campaign_account',{p_org:org,p_phones:account.numbers.map(n=>n.id),p_account:account.id});
 if(assigned.error)throw new Error('Não foi possível conferir a fila da conta.');
 const queue=await client.rpc('meta_campaign_queue_preview',{p_org:org,p_account:account.id,p_current:current??null});
 if(queue.error)throw new Error('Não foi possível conferir a campanha anterior.');
 const pause=capacityPause(account);
 return {accountKey:account.id,blocked:!!pause||queue.data.busy,capacityBlocked:!!pause,reason:pause?.pause_reason??null,available:account.availableEstimate,nextReleaseAt:account.nextObservedReleaseAt,...queue.data};
}

/** Resolve BUSINESS before SQL claims. Missing identity fails closed, with no send. */
export async function syncCampaignQueueAccounts(client:SupabaseClient){
 const rows=await client.from('meta_whatsapp_campaigns').select('organization_id').in('status',['running','paused']);
 if(rows.error)throw new Error('Falha ao consultar as contas com campanhas pendentes.');
 for(const org of new Set<string>((rows.data??[]).map(r=>r.organization_id))){
  const accounts=await officialAccountCapacity(client,org).catch(()=>[]);
  for(const a of accounts.filter(a=>a.identified)){
   const assigned=await client.rpc('assign_meta_campaign_account',{p_org:org,p_phones:a.numbers.map(n=>n.id),p_account:a.id});
   if(assigned.error)throw new Error('Falha ao associar a campanha à fila da conta.');
  }
 }
}
