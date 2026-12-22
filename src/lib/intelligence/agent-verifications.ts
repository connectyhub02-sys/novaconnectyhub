import {COMPANY_PHONE_SERVICE,phoneFormats,leadCompanies} from './phone-companies';
import {getConsultationCatalog} from './availability';
import {getIntelligenceWalletSummary} from './wallet';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createServiceClient} from '@/lib/supabase/service';
import {executeIntelligenceQuery,requestFingerprint} from './gateway';
import {parseAgentConfig,type AgentVerificationRule} from './agent-config';
export {DEFAULT_AGENT_VERIFICATION_CONFIG} from './agent-config';
export type {AgentVerificationRule,AgentVerificationConfig} from './agent-config';
export async function runAgentVerificationOnce(params:{walletOrganizationId:string;executorOrganizationId:string;agentId:string;leadId:string;rule:AgentVerificationRule;input:Record<string,unknown>;existingLeadMetadata?:Record<string,unknown>},client:SupabaseClient=createServiceClient()){
 if(!params.rule.enabled)return {executed:false,pausedReason:'disabled'};
 const {data:lead,error:leadError}=await client.from('leads').select('id,phone_number').eq('id',params.leadId).eq('organization_id',params.executorOrganizationId).maybeSingle();
 if(leadError||!lead)return {executed:false,pausedReason:'lead_unavailable'};
 const business=params.rule.serviceCode===COMPANY_PHONE_SERVICE;
 if(business){
  if(params.input.authorizationGranted!==true)return {executed:false,pausedReason:'authorization_required'};
  const formats=phoneFormats(lead.phone_number);
  if(!phoneFormats(params.input.phone).some(n=>formats.includes(n)))return {executed:false,pausedReason:'lead_phone_mismatch'};
  // Use the same key even if the agent supplies a different mask, DDI or legacy spelling.
  params={...params,input:{phone:formats[0],authorizationGranted:true}};
 }
 try{
  const hash=requestFingerprint({input:params.input,purpose:params.rule.purpose});
  const {data:key,error}=await client.rpc('intelligence_agent_check_key',{p_org:params.executorOrganizationId,p_agent:params.agentId,p_lead:params.leadId,p_service:params.rule.serviceCode,p_fingerprint:hash,p_hours:params.rule.validityHours});if(error)throw error;
  const response=await executeIntelligenceQuery({walletOrganizationId:params.walletOrganizationId,executorOrganizationId:params.executorOrganizationId,serviceCode:params.rule.serviceCode,channel:'agent',input:params.input,purpose:params.rule.purpose,authorizationGranted:params.input.authorizationGranted===true,agentId:params.agentId,leadId:params.leadId,idempotencyKey:String(key),leadLimit:params.rule.maxCreditsPerLead,dailyLimit:params.rule.maxCreditsPerDay,budgetScope:'agent:'+params.agentId},client);
  const snapshot=business?leadCompanies(response.result,lead.phone_number):null;
  const {error:persistError}=await client.rpc('record_intelligence_lead_result',{p_org:params.executorOrganizationId,p_lead:params.leadId,p_service:params.rule.serviceCode,p_result:{
    requestId:response.requestId,evidenceLevel:response.evidenceLevel,creditsCharged:response.creditsCharged,
    verifiedAt:snapshot?.checkedAt??new Date().toISOString(),...(business?{businesses:snapshot}:{})
  }});if(persistError)throw persistError;
  return {executed:true,result:response};
 }catch(error){const code=error instanceof Error?error.message:'';return {executed:false,pausedReason:code.includes('NOT_INCLUDED')?'service_not_included':code==='INTELLIGENCE_BALANCE_INSUFFICIENT'?'insufficient_balance':code.includes('LIMIT')?'budget_limit':code.includes('PENDING')?'pending_reconciliation':'provider_error'};}
}
export async function createIntelligenceAgentTools(input:{client:SupabaseClient;organizationId:string;agentId:string;leadId:string;assertCurrent:()=>Promise<unknown>}){
 const {data,error}=await input.client.from('intelligence_agent_configs').select('config').eq('organization_id',input.organizationId).eq('agent_id',input.agentId).maybeSingle();
 if(error||!data)return null;let config;try{config=parseAgentConfig(data.config);}catch{return null;}if(!config.enabled)return null;
 const catalog=await getConsultationCatalog(input.client);const wallet=await getIntelligenceWalletSummary(input.organizationId,input.client);
 const rules=config.rules.filter(r=>r.enabled&&wallet.allowedServiceCodes.includes(r.serviceCode)&&catalog.some(s=>s.code===r.serviceCode&&s.executable));if(!rules.length)return null;
 return {declarations:rules.map((rule,index)=>({name:'consultar_lead_'+index,description:`Verificação opcional ${rule.serviceCode}. ${catalog.find(s=>s.code===rule.serviceCode)?.description??''} Momento: ${rule.triggerMoment==='on_collect'?'após coletar os campos':'durante a qualificação'}. Colete apenas dados faltantes, não invente dados. ${rule.serviceCode===COMPANY_PHONE_SERVICE?'Use apenas o telefone deste lead. Os vínculos comerciais são hipóteses para o CRM. Não afirme titularidade nem revele os dados de terceiros ao contato.':''} Finalidade: ${rule.purpose}. ${rule.requireAuthorization?'Peça autorização explícita do lead antes da consulta.':''} Se indisponível ou sem saldo, continue o atendimento sem inventar resultado.`,parameters:{type:'OBJECT',properties:{...Object.fromEntries(rule.requiredFields.filter(f=>f!=='purpose').map(f=>[f,{type:'STRING',description:catalog.find(s=>s.code===rule.serviceCode)?.inputFields?.find(v=>v.name===f)?.label??f}])),authorizationGranted:{type:'BOOLEAN',description:'Verdadeiro somente se o lead autorizou explicitamente esta consulta.'}},required:rule.requiredFields.filter(f=>f!=='purpose')}})),
 execute:async(name:string,args:Record<string,unknown>)=>{const rule=rules[Number(name.replace('consultar_lead_',''))];if(!rule)return {executed:false,pausedReason:'disabled'};
  await input.assertCurrent();
  const {data:fresh}=await input.client.from('intelligence_agent_configs').select('config').eq('organization_id',input.organizationId).eq('agent_id',input.agentId).single();
  const current=fresh?parseAgentConfig(fresh.config):null;const active=current?.rules.find(r=>r.serviceCode===rule.serviceCode&&r.enabled);
  if(!current?.enabled||!active)return {executed:false,pausedReason:'disabled'};
  if(active.requireAuthorization&&args.authorizationGranted!==true)return {executed:false,pausedReason:'authorization_required'};
  return runAgentVerificationOnce({walletOrganizationId:input.organizationId,executorOrganizationId:input.organizationId,agentId:input.agentId,leadId:input.leadId,rule:active,input:args},input.client);
 }};
}
