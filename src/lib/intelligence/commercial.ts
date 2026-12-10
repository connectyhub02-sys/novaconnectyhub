import 'server-only';
import {consultationCredentialStatus} from './providers/credentials';
import {getApiBrasilAccount} from './providers/apibrasil-account';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';
import { INTELLIGENCE_SERVICES, type IntelligenceServiceDefinition } from './catalog';

export type ConsultationPlan = {
  id: string; code: string; tier: string; name: string; description: string; status: 'draft'|'active'|'archived';
  billingCycle: 'one_time'|'recurring'; priceBrl: number; credits: number; discountPercent: number;
  serviceCodes: string[]; updatedAt: string; enabled: boolean;
};
export type ConsultationRate = { service_code: string; credits: number; operational_cost_brl: number | null; target_margin_percent: number; updated_at: string };

export async function getConsultationPlans(client: SupabaseClient = createServiceClient(), includeInactive = false): Promise<ConsultationPlan[]> {
  let query = client.from('billing_plans').select('id,plan_code,name,short_description,status,billing_cycle,monthly_price_brl,included_credits,metadata,updated_at').eq('offer_kind','product').like('plan_code','intelligence_%').order('sort_order').order('monthly_price_brl');
  if (!includeInactive) query = query.in('status',['active','draft']);
  const {data,error} = await query;
  if(error) throw new Error('INTELLIGENCE_UNAVAILABLE');
  const paidCodes = new Set(INTELLIGENCE_SERVICES.filter(s=>s.requiresPaidActivation).map(s=>s.code));
  const needed = (data??[]).some(p=>(p.metadata?.intelligence_service_codes??[]).some((code:string)=>paidCodes.has(code)));
  const ready = new Set<string>();
  if (needed && process.env.INTELLIGENCE_EXTERNAL_CALLS_ENABLED==='true' && process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED==='true') {
    const [{data:policies,error:policyError},credentials] = await Promise.all([
      client.from('intelligence_supplier_policies').select('provider_id,enabled,contract_approved,cost_per_request_brl,max_daily_brl,max_monthly_brl'), consultationCredentialStatus(),
    ]);
    if(policyError)throw new Error('INTELLIGENCE_UNAVAILABLE');
    for(const service of INTELLIGENCE_SERVICES.filter(s=>s.requiresPaidActivation)) {
      const policy=policies?.find(p=>p.provider_id===service.provider);
      if(policy?.enabled&&policy.contract_approved&&Number(policy.cost_per_request_brl)>0&&Number(policy.max_daily_brl)>=Number(policy.cost_per_request_brl)&&Number(policy.max_monthly_brl)>=Number(policy.cost_per_request_brl)&&credentials.some(c=>c.provider===service.provider&&c.configured&&c.readable))ready.add(service.code);
    }
    if(INTELLIGENCE_SERVICES.some(s=>ready.has(s.code)&&s.provider.startsWith('apibrasil_'))){
      const account=await getApiBrasilAccount().catch(()=>null);
      for(const s of INTELLIGENCE_SERVICES.filter(s=>s.provider.startsWith('apibrasil_')))if(!account||account.balance<Number(policies?.find(p=>p.provider_id===s.provider)?.cost_per_request_brl))ready.delete(s.code);
    }
  }
  return (data??[]).filter(p=>includeInactive||p.status==='active'||p.metadata?.apibrasil_launch===true).map(p=>({id:p.id,code:p.plan_code,tier:p.plan_code.replace('intelligence_',''),name:p.name,description:p.short_description??'',status:p.status,
    billingCycle:p.billing_cycle,priceBrl:Number(p.monthly_price_brl),credits:Number(p.included_credits),discountPercent:Number(p.metadata?.intelligence_discount_percent??0),
    serviceCodes:p.metadata?.intelligence_service_codes??[],updatedAt:p.updated_at,enabled:p.status==='active'&&process.env.INTELLIGENCE_COMMERCIAL_ENABLED==='true'&&(p.metadata?.intelligence_service_codes??[]).every((code:string)=>INTELLIGENCE_SERVICES.some(s=>s.code===code)&&(!paidCodes.has(code)||ready.has(code)))}));
}
export async function getConsultationRates(client: SupabaseClient = createServiceClient()): Promise<ConsultationRate[]> {
  const {data,error}=await client.from('intelligence_service_rates').select('service_code,credits,operational_cost_brl,target_margin_percent,updated_at');
  if(error)throw new Error('INTELLIGENCE_UNAVAILABLE');
  return (data??[]).map(r=>({...r,credits:Number(r.credits),operational_cost_brl:r.operational_cost_brl==null?null:Number(r.operational_cost_brl),target_margin_percent:Number(r.target_margin_percent)}));
}
export function applyConsultationRate(service: IntelligenceServiceDefinition, rates: ConsultationRate[]) {
  const rate=rates.find(r=>r.service_code===service.code);
  if(!rate)throw new Error('INTELLIGENCE_SERVICE_UNAVAILABLE');
  return {...service,baseCredits:rate.credits,basePriceBrl:Number((rate.credits*.01).toFixed(6)),priceVersion:`rate:${rate.updated_at}`};
}
export async function getPricedConsultationService(code:string,client:SupabaseClient=createServiceClient()) {
  const service=INTELLIGENCE_SERVICES.find(s=>s.code===code&&s.provider!=='bigdatacorp');
  if(!service)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');
  return applyConsultationRate(service,await getConsultationRates(client));
}
