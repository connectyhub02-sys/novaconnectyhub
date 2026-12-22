import {COMPANY_PHONE_SERVICE,phoneFormats} from './phone-companies';
import {companySearchOutput} from './company-phone-index';
import {isPanelReport} from './report-access';
import {reviewedApiBrasilRequest} from './providers/apibrasil-contract-execution';
import {assertConsultationServiceReady} from './availability';
import {getPricedConsultationService} from './commercial';
import {readSourceCache,writeSourceCache} from './source-cache';
import { createHmac, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';
import { encryptCredentialValue, decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { INTELLIGENCE_PRICE_VERSION, calculateIntelligenceQuote, getIntelligenceService } from './catalog';
import { getIntelligenceWalletSummary, reserveIntelligenceCredits, releaseIntelligenceReservation } from './wallet';
import { assertConsultationAccess } from './access';
import { executeLocalService, executeSandboxExternalService } from './local-services';
import { executeProvider, ProviderUncertainError } from './providers/execute';
import {ApiBrasilRejectedError} from './providers/apibrasil-http';
export type IntelligenceChannel = 'panel' | 'api' | 'agent' | 'batch';
export interface ExecuteIntelligenceRequest {
 walletOrganizationId:string; executorOrganizationId:string; serviceCode:string; channel:IntelligenceChannel;
 input:Record<string,unknown>; purpose?:string; authorizationGranted?:boolean; sandbox?:boolean;
 idempotencyKey?:string; agentId?:string; leadId?:string; projectId?:string;
 maxCredits?:number; dailyLimit?:number; leadLimit?:number; budgetScope?:string;
}
export interface ExecuteIntelligenceResponse {
 requestId:string; serviceCode:string; priceVersion:string; status:'completed'|'failed'|'uncertain';
 sandbox:boolean; evidenceLevel:string; result:Record<string,unknown>|null; missingFields:string[];
 warnings:string[]; creditsCharged:number; amountBrl:number; sourceCheckedAt?:string; fromCache?:boolean;
}
function canonical(value:unknown):string {
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical((value as Record<string,unknown>)[k])).join(',')+'}';
 return JSON.stringify(value)??'null';
}
export function requestFingerprint(value:unknown){
 const key=process.env.CREDENTIAL_ENCRYPTION_KEY;if(!key)throw new Error('INTELLIGENCE_ENCRYPTION_REQUIRED');
 return createHmac('sha256',key).update(canonical(value)).digest('hex');
}
export async function executeIntelligenceQuery(req:ExecuteIntelligenceRequest,client:SupabaseClient=createServiceClient()):Promise<ExecuteIntelligenceResponse>{
 let service=getIntelligenceService(req.serviceCode);if(!service)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');
 if(isPanelReport(service.code)&&req.channel!=='panel')throw Error('INTELLIGENCE_SERVICE_UNAVAILABLE');
 if(service.provider==='bigdatacorp')throw new Error('INTELLIGENCE_SERVICE_UNAVAILABLE');
 if(!req.input||Array.isArray(req.input)||typeof req.input!=='object'||JSON.stringify(req.input).length>16000)throw new Error('INTELLIGENCE_INPUT_INVALID');
 const missing=service.requiredFields.filter(f=>f==='purpose'?!req.purpose?.trim():!String(req.input[f]??'').trim());
 if(service.code==='local.row.sanitize'?!Object.values(req.input).some(v=>String(v??'').trim()):missing.length>0)throw new Error('INTELLIGENCE_FIELDS_REQUIRED');
 if(service.requiresAuthorization&&!req.sandbox&&(!req.authorizationGranted||!req.purpose?.trim()))throw new Error('INTELLIGENCE_AUTHORIZATION_REQUIRED');
 if(service.code===COMPANY_PHONE_SERVICE){
  if(req.channel==='batch')throw Error('INTELLIGENCE_PROVIDER_BATCH_DENIED');
  if(!phoneFormats(req.input.phone).length)throw Error('INTELLIGENCE_INPUT_INVALID');
 }
 reviewedApiBrasilRequest(service.code,req.input);
 const base={serviceCode:service.code,priceVersion:INTELLIGENCE_PRICE_VERSION,missingFields:[],warnings:[],creditsCharged:0,amountBrl:0};
 // Live failures never silently become synthetic successes.
 if(req.sandbox===true){const local=executeLocalService(service.code,req.input);return {...base,requestId:randomUUID(),status:'completed',sandbox:true,evidenceLevel:local?'format_validated':'declared',result:local?.result??executeSandboxExternalService(service.code,req.input),warnings:['Sandbox: sem fornecedor externo e sem débito.']};}
 await assertConsultationAccess(req.walletOrganizationId,client);
 if(req.executorOrganizationId!==req.walletOrganizationId)throw new Error('INTELLIGENCE_PAYER_LINK_REQUIRED');
 if(!req.idempotencyKey||req.idempotencyKey.length>160)throw new Error('INTELLIGENCE_IDEMPOTENCY_REQUIRED');
 const fingerprint=requestFingerprint({service:req.serviceCode,input:req.input,purpose:req.purpose,authorized:req.authorizationGranted,executor:req.executorOrganizationId,channel:req.channel,agent:req.agentId,lead:req.leadId,maxCredits:req.maxCredits});
 const {data:record,error:claimError}=await client.rpc('claim_intelligence_request',{p_org:req.walletOrganizationId,p_key:(req.projectId?req.projectId+':':req.channel+':')+req.idempotencyKey,p_fingerprint:fingerprint,p_service:service.code,p_channel:req.channel});
 if(claimError)throw new Error(claimError.message);
 if(!record.fresh){if(record.status==='completed'&&Date.parse(record.expires_at)<=Date.now())throw new Error('INTELLIGENCE_RESULT_EXPIRED');if(record.response_cipher)return JSON.parse(decryptCredentialValue(record.response_cipher));throw new Error(record.status==='failed'?record.error_code||'INTELLIGENCE_EXECUTION_FAILED':'INTELLIGENCE_REQUEST_PENDING');}
 const requestId=String(record.id);let reserved=false;let dispatched=false;
 try{
  await assertConsultationServiceReady(service.code,client);
  const wallet=await getIntelligenceWalletSummary(req.walletOrganizationId,client);
  if(!wallet.allowedServiceCodes.includes(service.code))throw new Error('INTELLIGENCE_SERVICE_NOT_INCLUDED');
  const priced=await getPricedConsultationService(service.code,client);service=priced;base.priceVersion=priced.priceVersion;
  const quote=calculateIntelligenceQuote(service,1,wallet.serviceDiscounts[service.code]??0);
  if(req.maxCredits!==undefined&&(!Number.isFinite(req.maxCredits)||quote.totalCredits>req.maxCredits))throw new Error('INTELLIGENCE_PRICE_CHANGED');
  await reserveIntelligenceCredits({walletOrganizationId:req.walletOrganizationId,executorOrganizationId:req.executorOrganizationId,requestId,serviceCode:service.code,channel:req.channel,priceVersion:base.priceVersion,amountCredits:quote.totalCredits,idempotencyKey:req.idempotencyKey,metadata:{agentId:req.agentId,leadId:req.leadId,projectId:req.projectId,purpose:req.purpose,authorizationGranted:req.authorizationGranted,budgetScope:req.budgetScope,dailyLimit:req.dailyLimit,leadLimit:req.leadLimit}},client);reserved=true;
  const local=service.code===COMPANY_PHONE_SERVICE?await companySearchOutput(client,req.input.phone):executeLocalService(service.code,req.input);
  let result:Record<string,unknown>|null=local?.result??null;let warnings=local?.warnings??[];
  let sourceCheckedAt:string|undefined;let fromCache=false;
  if(!local){
   if(req.channel==='batch'&&service.provider!=='local')throw new Error('INTELLIGENCE_PROVIDER_BATCH_DENIED');
   const cached=await readSourceCache(client,req.walletOrganizationId,service,req.input);
   if(cached){result=cached.result;sourceCheckedAt=cached.checkedAt;fromCache=true;warnings=['Dados reutilizados da consulta à fonte em '+cached.checkedAt+'. A tarifa de consulta da plataforma se aplica.'];}
   else {
   const {error}=await client.rpc('reserve_intelligence_supplier',{p_request:requestId,p_provider:service.provider});if(error)throw new Error(error.message);
   const output=await executeProvider(service,req.input,()=>{dispatched=true;},requestId);result=output.result;warnings=output.warnings;
   sourceCheckedAt=new Date().toISOString();
   await writeSourceCache(client,req.walletOrganizationId,service,req.input,result,sourceCheckedAt).catch(()=>{});
   const {error:usageError}=await client.from('intelligence_supplier_usage').update({status:'consumed',...('actualCostBrl' in output ? {actual_cost_brl:output.actualCostBrl,reconciliation_note:'Custo retornado pela APIBrasil.'} : {}),...('costWaived' in output && output.costWaived ? {actual_cost_brl:0,reconciliation_note:'Fonte retornou unknown sem cobrança.'} : {})}).eq('request_id',requestId);if(usageError)throw new ProviderUncertainError();
   }
  }
  const charged=result===null&&!service.chargeOnNotFound?0:quote.totalCredits;
  const response:ExecuteIntelligenceResponse={...base,requestId,status:'completed',sandbox:false,evidenceLevel:result?service.evidenceLevel:'unavailable',result,warnings,sourceCheckedAt,fromCache,creditsCharged:charged,amountBrl:Number((charged*.01).toFixed(6))};
  const {error}=await client.rpc('complete_intelligence_request',{p_request:requestId,p_amount:charged,p_response:encryptCredentialValue(JSON.stringify(response))});if(error)throw new ProviderUncertainError();
  return response;
 }catch(error){
  const uncertain=!(error instanceof ApiBrasilRejectedError)&&(error instanceof ProviderUncertainError||(dispatched&&!(error instanceof Error&&error.message==='INTELLIGENCE_PROVIDER_UNAVAILABLE')));
  if(reserved)await releaseIntelligenceReservation(requestId,uncertain?'uncertain':'released',{},client).catch(()=>{});
  const code=error instanceof Error&&/^INTELLIGENCE_[A-Z_]+$/.test(error.message)?error.message:'INTELLIGENCE_EXECUTION_FAILED';
  await client.from('intelligence_requests').update({status:uncertain?'uncertain':'failed',error_code:code}).eq('id',requestId).eq('status','processing');
  await client.from('intelligence_supplier_usage').update({status:uncertain?'uncertain':'released'}).eq('request_id',requestId);
  throw new Error(uncertain?'INTELLIGENCE_REQUEST_PENDING':code);
 }
}
