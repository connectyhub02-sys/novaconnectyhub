import {canReadPanelReports,isPanelReport} from '@/lib/intelligence/report-access';
import {checkoutAmounts} from '@/lib/intelligence/money';
import { panelAccess, readJson, errorResponse } from '@/lib/intelligence/access';
import { overview, requestResult, CONSULTATION_TERMS } from '@/lib/intelligence/panel';
import { executeIntelligenceQuery } from '@/lib/intelligence/gateway';
import { calculateIntelligenceQuote } from '@/lib/intelligence/catalog';
import {getConsultationPlans,getPricedConsultationService} from '@/lib/intelligence/commercial';
import { getIntelligenceWalletSummary } from '@/lib/intelligence/wallet';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{
 const a=await panelAccess();const id=new URL(request.url).searchParams.get('requestId');
 const reports=canReadPanelReports(a.workspace.profile.isPlatformAdmin,a.workspace.organization?.role??'');
 return Response.json(id?await requestResult(a.organizationId,id,a.client,reports):await overview(a.organizationId,a.client,reports),{headers:{'Cache-Control':'private, no-store'}});
}catch(e){return errorResponse(e);}}
export async function POST(request:Request){try{
 const body=await readJson(request);const action=String(body.action??'');
 const a=await panelAccess(request, action==='checkout'||isPanelReport(String(body.serviceCode)));
 if(action==='quote'){
  const svc=await getPricedConsultationService(String(body.serviceCode),a.client);if(!svc)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');
  const w=await getIntelligenceWalletSummary(a.organizationId,a.client);
  return Response.json(calculateIntelligenceQuote(svc,Number(body.quantity??1),w.serviceDiscounts[svc.code]??0));
 }
 if(action==='execute')return Response.json(await executeIntelligenceQuery({walletOrganizationId:a.organizationId,executorOrganizationId:a.organizationId,serviceCode:String(body.serviceCode),channel:'panel',input:body.input as Record<string,unknown>,purpose:String(body.purpose??''),authorizationGranted:body.authorizationGranted===true,sandbox:body.sandbox===true,idempotencyKey:String(body.idempotencyKey??''),maxCredits:typeof body.maxCredits==='number'?body.maxCredits:undefined},a.client),{headers:{'Cache-Control':'private, no-store'}});
 if(action==='checkout'){
  if(process.env.INTELLIGENCE_COMMERCIAL_ENABLED!=='true')throw new Error('INTELLIGENCE_OFFER_NOT_ACTIVE');
  const plan=(await getConsultationPlans(a.client)).find(p=>p.code===body.planCode);if(!plan||body.termsVersion!==CONSULTATION_TERMS||body.acceptedTerms!==true||!/^[-a-f0-9]{36}$/.test(String(body.requestId)))throw new Error('INTELLIGENCE_TERMS_REQUIRED');
  if(!plan.enabled)throw new Error('INTELLIGENCE_OFFER_NOT_ACTIVE');
  const amounts=checkoutAmounts(plan,body.amountBrl);
  if(!amounts)throw new Error('INTELLIGENCE_INVALID_SELECTION');
  const {data,error}=await a.client.rpc('create_intelligence_checkout_v2',{p_user:a.workspace.user.id,p_org:a.organizationId,p_plan_code:plan.code,p_credits:amounts.credits,p_amount_brl:amounts.priceBrl,p_request:body.requestId,p_accepted_terms:CONSULTATION_TERMS,p_version:body.planVersion});if(error)throw new Error(error.message);
  return Response.json({checkoutUrl:'/dashboard/meus-produtos/checkout/'+data});
 }
 throw new Error('INTELLIGENCE_ACTION_INVALID');
}catch(e){return errorResponse(e);}}
