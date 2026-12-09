import {isActiveConsultationProvider} from '@/lib/intelligence/provider-policy';
import {getSerpAccount} from '@/lib/intelligence/providers/serp-account';
import { consultationCredentialStatus } from '@/lib/intelligence/providers/credentials';
import { isFreeConsultationProvider } from '@/lib/intelligence/providers/execute';
import {getHistoricalIntelligenceService,INTELLIGENCE_PRICE_VERSION} from '@/lib/intelligence/catalog';
import {encryptCredentialValue} from '@/lib/security/credentials-crypto';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {errorResponse,readJson,IntelligenceError} from '@/lib/intelligence/access';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
async function admin(r?:Request){const w=await getCurrentWorkspace({allowRestricted:true});if(!w?.profile.isPlatformAdmin)throw new IntelligenceError('INTELLIGENCE_ADMIN_REQUIRED',403);if(r&&!isSameOriginRequest(r))throw new IntelligenceError('INTELLIGENCE_ORIGIN_DENIED',403);return createServiceClient();}
export async function GET(){try{const c=await admin();const [totals,policies,pending,usage]=await Promise.all([c.rpc('intelligence_admin_totals'),c.from('intelligence_supplier_policies').select('*'),c.from('intelligence_requests').select('id,organization_id,service_code,channel,status,created_at,error_code').in('status',['processing','uncertain']).order('created_at').limit(100),c.from('intelligence_supplier_usage').select('*').order('created_at',{ascending:false}).limit(100)]);if(totals.error||policies.error||pending.error||usage.error)throw new Error('INTELLIGENCE_UNAVAILABLE');return Response.json({totals:totals.data,policies:policies.data.filter(p=>isActiveConsultationProvider(p.provider_id)),pending:pending.data,usage:usage.data,credentials:await consultationCredentialStatus(),freeProvidersAllowed:process.env.INTELLIGENCE_FREE_PROVIDERS_ENABLED==='true',commercialEnabled:process.env.INTELLIGENCE_COMMERCIAL_ENABLED==='true',liveConfigurationAllowed:process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED==='true'});}catch(e){return errorResponse(e);}}
export async function POST(r:Request){try{const c=await admin(r);const b=await readJson(r);
 if(['confirmNotExecuted','confirmCompleted'].includes(String(b.action))){
  const {data:internal,error:lookup}=await c.from('intelligence_requests').select('channel').eq('id',String(b.requestId)).maybeSingle();if(lookup)throw Error('INTELLIGENCE_UNAVAILABLE');
  if(internal?.channel==='admin_internal'){
   const actor=await getCurrentWorkspace({allowRestricted:true});
   if(String(b.note??'').trim().length<10||b.action==='confirmCompleted'&&(!b.result||typeof b.result!=='object'||Array.isArray(b.result)))throw Error('INTELLIGENCE_RECONCILIATION_EVIDENCE_REQUIRED');
   const response=b.action==='confirmCompleted'?encryptCredentialValue(JSON.stringify({requestId:b.requestId,status:'completed',internalUse:true,creditsCharged:0,amountBrl:0,result:b.result})):null;
   const {error}=await c.rpc('reconcile_intelligence_internal',{p_actor:actor!.user.id,p_request:String(b.requestId),p_response:response,p_note:String(b.note)});if(error)throw Error(error.message);return Response.json({ok:true});
  }
 }
 if(b.action==='serpAccount'){return Response.json(await getSerpAccount());}
 if(b.action==='policy'){
  const free=isFreeConsultationProvider(String(b.providerId));const enabled=b.enabled===true;if(enabled&&(free?process.env.INTELLIGENCE_FREE_PROVIDERS_ENABLED:process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED)!=='true')throw new Error('INTELLIGENCE_ACTIVATION_NOT_ALLOWED');
  if(!isActiveConsultationProvider(String(b.providerId))||b.providerId==='local'||![b.daily,b.monthly].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0))throw new Error('INTELLIGENCE_POLICY_INVALID');
  if(free&&[b.daily,b.monthly].some(v=>v!==0))throw new Error('INTELLIGENCE_FREE_COST_MUST_BE_ZERO');
  const {error}=await c.from('intelligence_supplier_policies').update({enabled,contract_approved:b.contractApproved===true,max_daily_brl:b.daily,max_monthly_brl:b.monthly,updated_at:new Date().toISOString()}).eq('provider_id',String(b.providerId));if(error)throw new Error(error.message.includes('APIBRASIL_')?'INTELLIGENCE_SUPPLIER_REPRICE_REQUIRED':'INTELLIGENCE_UNAVAILABLE');
 }else if(b.action==='confirmNotExecuted'){
  const {error}=await c.rpc('reconcile_intelligence_request',{p_request:String(b.requestId),p_response:null,p_amount:0,p_note:String(b.note??'')});if(error)throw new Error(error.message);
 }else if(b.action==='confirmCompleted'){
  if(!b.result||typeof b.result!=='object'||Array.isArray(b.result)||String(b.note??'').trim().length<10)throw new Error('INTELLIGENCE_RECONCILIATION_EVIDENCE_REQUIRED');
  const {data:request}=await c.from('intelligence_requests').select('service_code').eq('id',String(b.requestId)).single();const service=getHistoricalIntelligenceService(request?.service_code??'');
  const {data:reservation}=await c.from('intelligence_reservations').select('reserved_credits').eq('request_id',String(b.requestId)).single();if(!service||!reservation)throw new Error('INTELLIGENCE_REQUEST_NOT_FOUND');
  const credits=Number(reservation.reserved_credits);const response={requestId:b.requestId,serviceCode:service.code,priceVersion:INTELLIGENCE_PRICE_VERSION,status:'completed',sandbox:false,evidenceLevel:service.evidenceLevel,result:b.result,missingFields:[],warnings:['Resultado conferido manualmente no fornecedor.'],creditsCharged:credits,amountBrl:credits*0.01};
  const {error}=await c.rpc('reconcile_intelligence_request',{p_request:String(b.requestId),p_response:encryptCredentialValue(JSON.stringify(response)),p_amount:credits,p_note:String(b.note)});if(error)throw new Error(error.message);
 }else if(b.action==='reconcileCost'){
  if(typeof b.cost!=='number'||!Number.isFinite(b.cost)||b.cost<0||String(b.note??'').length<10)throw new Error('INTELLIGENCE_RECONCILIATION_EVIDENCE_REQUIRED');
  const {error}=await c.from('intelligence_supplier_usage').update({actual_cost_brl:b.cost,reconciliation_note:String(b.note)}).eq('request_id',String(b.requestId)).in('status',['consumed','uncertain']);if(error)throw error;
 }else throw new Error('INTELLIGENCE_ACTION_INVALID');return Response.json({ok:true});
}catch(e){return errorResponse(e);}}
