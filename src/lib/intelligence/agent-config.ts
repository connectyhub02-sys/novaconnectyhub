import {getIntelligenceService} from './catalog';
export interface AgentVerificationRule {serviceCode:string;enabled:boolean;requiredFields:string[];triggerMoment:'on_collect'|'on_qualify';purpose:string;requireAuthorization:boolean;maxCreditsPerLead:number;maxCreditsPerDay:number;validityHours:number;}
export interface AgentVerificationConfig {enabled:boolean;rules:AgentVerificationRule[];}
export const DEFAULT_AGENT_VERIFICATION_CONFIG:AgentVerificationConfig={enabled:false,rules:[]};
export function parseAgentConfig(value:unknown):AgentVerificationConfig{
 const raw=value as AgentVerificationConfig;
 if(!raw||typeof raw.enabled!=='boolean'||!Array.isArray(raw.rules)||raw.rules.length>10)throw new Error('INTELLIGENCE_CONFIG_INVALID');
 const seen=new Set<string>();
 const rules=raw.rules.map(r=>{
  const svc=getIntelligenceService(r.serviceCode);
  if(!svc||seen.has(r.serviceCode)||typeof r.enabled!=='boolean'||!['on_collect','on_qualify'].includes(r.triggerMoment)||typeof r.purpose!=='string'||r.purpose.trim().length<5||r.purpose.length>300||![r.maxCreditsPerLead,r.maxCreditsPerDay,r.validityHours].every(n=>Number.isFinite(n)&&n>0)||r.validityHours>720)throw new Error('INTELLIGENCE_CONFIG_INVALID');
  seen.add(r.serviceCode);return {...r,requiredFields:svc.requiredFields,requireAuthorization:svc.requiresAuthorization||r.requireAuthorization===true};
 });return {enabled:raw.enabled,rules};
}
