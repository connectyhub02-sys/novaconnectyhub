import {isPanelReport} from './report-access';
import {customerService} from './catalog-presentation';
import {getConsultationCatalog} from './availability';
import type { SupabaseClient } from '@supabase/supabase-js';
import {getConsultationPlans} from './commercial';
import { getIntelligenceWalletSummary, listIntelligenceLedger } from './wallet';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
export const CONSULTATION_TERMS='consultas-v2-2026-12-08';
export async function overview(org:string,client:SupabaseClient,includeReports=false){
 const [wallet,ledger,history,plans,batches,catalog]=await Promise.all([
  getIntelligenceWalletSummary(org,client),listIntelligenceLedger(org,50,client),
  client.from('intelligence_requests').select('id,service_code,channel,status,created_at,error_code').eq('organization_id',org).neq('channel','admin_internal').order('created_at',{ascending:false}).limit(50),
  getConsultationPlans(client),
  client.from('intelligence_batches').select('id,service_code,status,row_count,processed,error_code,max_credits,created_at').eq('organization_id',org).order('created_at',{ascending:false}).limit(30),
  getConsultationCatalog(client),
 ]);
 if(history.error||batches.error)throw new Error('INTELLIGENCE_UNAVAILABLE');
 return {wallet,ledger,history:history.data.filter(r=>includeReports||!isPanelReport(r.service_code)),batches:batches.data,catalog:catalog.filter(s=>includeReports||!isPanelReport(s.code)).map(customerService),
  plans,
  priceVersion:catalog.map(s=>s.priceVersion).sort().at(-1),termsVersion:CONSULTATION_TERMS};
}
export async function requestResult(org:string,id:string,client:SupabaseClient,includeReports=false){
 const {data,error}=await client.from('intelligence_requests').select('id,service_code,channel,status,response_cipher,error_code,expires_at').eq('organization_id',org).eq('id',id).maybeSingle();
 if(error||!data||data.channel==='admin_internal'||(isPanelReport(data.service_code)&&(!includeReports||data.channel!=='panel')))throw new Error('INTELLIGENCE_REQUEST_NOT_FOUND');
 return {requestId:data.id,serviceCode:data.service_code,status:data.status,error:data.error_code,response:data.response_cipher&&Date.parse(data.expires_at)>Date.now()?JSON.parse(decryptCredentialValue(data.response_cipher)):null};
}
