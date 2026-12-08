import {createServiceClient} from '@/lib/supabase/service';
import {decryptCredentialValue,encryptCredentialValue} from '@/lib/security/credentials-crypto';
import {executeIntelligenceQuery} from './gateway';
import {inngest} from '@/lib/inngest/client';
export async function processBatchRow(id:string,index:number){
 const client=createServiceClient();const {data:b,error}=await client.from('intelligence_batches').select('*').eq('id',id).single();
 if(error||!b||!['queued','processing'].includes(b.status))return {stop:true};
 if(index<Number(b.processed))return {stop:false};
 if(Date.parse(b.expires_at)<Date.now()||!b.input_cipher)throw new Error('INTELLIGENCE_FILE_EXPIRED');
 const rows=JSON.parse(decryptCredentialValue(b.input_cipher)) as Record<string,string>[];
 const values=Object.fromEntries(Object.entries(b.mapping as Record<string,string>).map(([field,column])=>[field,rows[index]?.[column]??'']));
 try{
  let dailyLimit:number|undefined;
  if(b.api_key_id){const {data:key}=await client.from('intelligence_api_keys').select('*').eq('id',b.api_key_id).eq('organization_id',b.organization_id).single();if(!key||key.revoked_at||(key.expires_at&&Date.parse(key.expires_at)<=Date.now())||!key.scopes.includes('batches:write'))throw new Error('INTELLIGENCE_KEY_INVALID');dailyLimit=Number(key.max_daily_credits);}
  await client.from('intelligence_batches').update({status:'processing'}).eq('id',id).in('status',['queued','processing']);
  const result=await executeIntelligenceQuery({walletOrganizationId:b.organization_id,executorOrganizationId:b.organization_id,serviceCode:b.service_code,channel:'batch',input:values,purpose:b.purpose,authorizationGranted:b.authorized,sandbox:b.sandbox,idempotencyKey:`batch:${id}:${index}:${b.attempt}`,maxCredits:Number(b.unit_credits),dailyLimit,budgetScope:b.api_key_id?'key:'+b.api_key_id:undefined},client);
  const {error:saveError}=await client.from('intelligence_batch_results').upsert({batch_id:id,row_index:index,response_cipher:encryptCredentialValue(JSON.stringify(result))},{onConflict:'batch_id,row_index'});if(saveError)throw new Error('INTELLIGENCE_RESULT_SAVE_PENDING');
  await client.from('intelligence_batches').update({processed:index+1}).eq('id',id);return {stop:false};
 }catch(e){const code=e instanceof Error&&/^INTELLIGENCE_[A-Z_]+$/.test(e.message)?e.message:'INTELLIGENCE_BATCH_FAILED';await client.from('intelligence_batches').update({status:'paused',error_code:code}).eq('id',id);return {stop:true};}
}
export const intelligenceBatchFunction=inngest.createFunction({id:'connectyhub-intelligence-batch',name:'Consultas em listas',retries:2,concurrency:[{limit:2},{limit:1,key:'event.data.batchId'}],triggers:[{event:'connectyhub/intelligence.batch'}]},async({event,step})=>{
 const id=String(event.data.batchId??'');const b=await step.run('load',async()=>{const {data}=await createServiceClient().from('intelligence_batches').select('row_count,processed').eq('id',id).single();return data;});if(!b)return {skipped:true};
 for(let i=b.processed;i<b.row_count;i++){const outcome=await step.run('row-'+i,()=>processBatchRow(id,i));if(outcome.stop)return {paused:true};}
 await step.run('complete',async()=>{await createServiceClient().from('intelligence_batches').update({status:'completed'}).eq('id',id).in('status',['queued','processing']);});return {completed:true};
});
