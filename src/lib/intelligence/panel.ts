import {getConsultationCatalog} from './availability';
import type { SupabaseClient } from '@supabase/supabase-js';
import { INTELLIGENCE_PLANS, INTELLIGENCE_PRICE_VERSION } from './catalog';
import { getIntelligenceWalletSummary, listIntelligenceLedger } from './wallet';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
export const CONSULTATION_TERMS='consultas-v1-2026-12-08';
export async function overview(org:string,client:SupabaseClient){
 const [wallet,ledger,history,keys,plans,batches,catalog]=await Promise.all([
  getIntelligenceWalletSummary(org,client),listIntelligenceLedger(org,50,client),
  client.from('intelligence_requests').select('id,service_code,channel,status,created_at,error_code').eq('organization_id',org).order('created_at',{ascending:false}).limit(50),
  client.from('intelligence_api_keys').select('id,name,key_prefix,scopes,max_daily_credits,revoked_at,expires_at').eq('organization_id',org).order('created_at',{ascending:false}),
  client.from('billing_plans').select('plan_code,status,monthly_price_brl,included_credits').like('plan_code','intelligence_%'),
  client.from('intelligence_batches').select('id,service_code,status,row_count,processed,error_code,max_credits,created_at').eq('organization_id',org).order('created_at',{ascending:false}).limit(30),
  getConsultationCatalog(client),
 ]);
 if(history.error||keys.error||plans.error||batches.error)throw new Error('INTELLIGENCE_UNAVAILABLE');
 return {wallet,ledger,history:history.data,keys:keys.data,batches:batches.data,catalog,
  plans:INTELLIGENCE_PLANS.map(p=>({...p,enabled:process.env.INTELLIGENCE_COMMERCIAL_ENABLED==='true'&&plans.data.some(row=>row.plan_code===p.code&&row.status==='active'&&Number(row.monthly_price_brl)===p.priceBrl&&Number(row.included_credits)===p.credits)})),
  priceVersion:INTELLIGENCE_PRICE_VERSION,termsVersion:CONSULTATION_TERMS};
}
export async function requestResult(org:string,id:string,client:SupabaseClient){
 const {data,error}=await client.from('intelligence_requests').select('id,service_code,status,response_cipher,error_code,expires_at').eq('organization_id',org).eq('id',id).maybeSingle();
 if(error||!data)throw new Error('INTELLIGENCE_REQUEST_NOT_FOUND');
 return {requestId:data.id,serviceCode:data.service_code,status:data.status,error:data.error_code,response:data.response_cipher&&Date.parse(data.expires_at)>Date.now()?JSON.parse(decryptCredentialValue(data.response_cipher)):null};
}
