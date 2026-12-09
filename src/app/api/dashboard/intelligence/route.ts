import { panelAccess, readJson, errorResponse, newConsultationKey, consultationScopes } from '@/lib/intelligence/access';
import { overview, requestResult, CONSULTATION_TERMS } from '@/lib/intelligence/panel';
import { executeIntelligenceQuery } from '@/lib/intelligence/gateway';
import { calculateIntelligenceQuote } from '@/lib/intelligence/catalog';
import {getConsultationPlans,getPricedConsultationService} from '@/lib/intelligence/commercial';
import { getIntelligenceWalletSummary } from '@/lib/intelligence/wallet';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{
 const a=await panelAccess();const id=new URL(request.url).searchParams.get('requestId');
 return Response.json(id?await requestResult(a.organizationId,id,a.client):await overview(a.organizationId,a.client));
}catch(e){return errorResponse(e);}}
export async function POST(request:Request){try{
 const body=await readJson(request);const action=String(body.action??'');
 const a=await panelAccess(request, ['checkout','createKey','revokeKey'].includes(action));
 if(action==='quote'){
  const svc=await getPricedConsultationService(String(body.serviceCode),a.client);if(!svc)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');
  const w=await getIntelligenceWalletSummary(a.organizationId,a.client);
  return Response.json(calculateIntelligenceQuote(svc,Number(body.quantity??1),w.serviceDiscounts[svc.code]??0));
 }
 if(action==='execute')return Response.json(await executeIntelligenceQuery({walletOrganizationId:a.organizationId,executorOrganizationId:a.organizationId,serviceCode:String(body.serviceCode),channel:'panel',input:body.input as Record<string,unknown>,purpose:String(body.purpose??''),authorizationGranted:body.authorizationGranted===true,sandbox:body.sandbox===true,idempotencyKey:String(body.idempotencyKey??''),maxCredits:typeof body.maxCredits==='number'?body.maxCredits:undefined},a.client));
 if(action==='checkout'){
  if(process.env.INTELLIGENCE_COMMERCIAL_ENABLED!=='true')throw new Error('INTELLIGENCE_OFFER_NOT_ACTIVE');
  const plan=(await getConsultationPlans(a.client)).find(p=>p.code===body.planCode);if(!plan||body.termsVersion!==CONSULTATION_TERMS||body.acceptedTerms!==true||!/^[-a-f0-9]{36}$/.test(String(body.requestId)))throw new Error('INTELLIGENCE_TERMS_REQUIRED');
  if(!plan.enabled)throw new Error('INTELLIGENCE_OFFER_NOT_ACTIVE');
  const {data,error}=await a.client.rpc('create_intelligence_checkout_v2',{p_user:a.workspace.user.id,p_org:a.organizationId,p_plan_code:plan.code,p_credits:plan.credits,p_amount_brl:plan.priceBrl,p_request:body.requestId,p_accepted_terms:CONSULTATION_TERMS,p_version:body.planVersion});if(error)throw new Error(error.message);
  return Response.json({checkoutUrl:'/dashboard/meus-produtos/checkout/'+data});
 }
 if(action==='createKey'){
  const name=String(body.name??'').trim();const scopes=body.scopes;
  if(name.length<2||name.length>80||!Array.isArray(scopes)||!scopes.length||scopes.some(s=>!consultationScopes.includes(s))||!Number.isFinite(body.dailyLimit)||Number(body.dailyLimit)<=0)throw new Error('INTELLIGENCE_KEY_SETTINGS_INVALID');
  const key=newConsultationKey();const {error}=await a.client.from('intelligence_api_keys').insert({organization_id:a.organizationId,name,key_hash:key.hash,key_prefix:key.prefix,scopes,max_daily_credits:Number(body.dailyLimit),expires_at:new Date(Date.now()+90*86400000).toISOString()});if(error)throw new Error('INTELLIGENCE_KEY_CREATE_FAILED');
  return Response.json({token:key.token},{headers:{'Cache-Control':'no-store'}});
 }
 if(action==='revokeKey'){const {error}=await a.client.from('intelligence_api_keys').update({revoked_at:new Date().toISOString()}).eq('organization_id',a.organizationId).eq('id',String(body.id));if(error)throw error;return Response.json({ok:true});}
 throw new Error('INTELLIGENCE_ACTION_INVALID');
}catch(e){return errorResponse(e);}}
