import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getIntelligenceService } from './catalog';
import { executeProvider, isFreeConsultationProvider } from './providers/execute';
import { IntelligenceError } from './access';
export async function previewFreeConsultation(serviceCode:string,input:Record<string,unknown>,userId:string,client:SupabaseClient){
 const service=getIntelligenceService(serviceCode);
 if(!service||!isFreeConsultationProvider(service.provider))throw new IntelligenceError('INTELLIGENCE_FREE_SERVICE_REQUIRED');
 const {data:policy,error}=await client.from('intelligence_supplier_policies').select('enabled,contract_approved').eq('provider_id',service.provider).maybeSingle();
 if(error||!policy?.enabled||!policy.contract_approved)throw new IntelligenceError('INTELLIGENCE_PROVIDER_DISABLED');
 // Shared database limits, including across application processes. No arbitrary provider or URL.
 const actor=await client.rpc('take_intelligence_rate',{p_key:userId,p_limit:10});
 if(actor.error)throw new IntelligenceError('INTELLIGENCE_RATE_LIMIT',429);
 const global=await client.rpc('take_intelligence_rate',{p_key:'047f11dc-684a-4f0d-a786-b1310040fdee',p_limit:20});
 if(global.error)throw new IntelligenceError('INTELLIGENCE_RATE_LIMIT',429);
 const output=await executeProvider(service,input,()=>{});
 await client.from('maintenance_audit_logs').insert({actor_id:userId,event_type:'intelligence.free_preview',target_table:'intelligence_supplier_policies',metadata:{provider:service.provider,serviceCode,found:output.result!==null}});
 return {...output,serviceCode,provider:service.provider,sandbox:false,creditsCharged:0,checkedAt:new Date().toISOString()};
}
