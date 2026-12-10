import 'server-only';
import {APIBRASIL_CONTRACTS} from '../apibrasil-contracts';
import {isActiveConsultationProvider} from '../provider-policy';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
const fields = {apibrasil_fipe:['APIBRASIL_BEARER_TOKEN'],apibrasil_cep:['APIBRASIL_BEARER_TOKEN'],apibrasil_cnpj:['APIBRASIL_BEARER_TOKEN'],apibrasil_match:['APIBRASIL_BEARER_TOKEN'],bigdatacorp: ['BIGDATACORP_ACCESS_TOKEN','BIGDATACORP_TOKEN_ID'], serpapi: ['SERPAPI_API_KEY'], twilio_line: ['INTELLIGENCE_TWILIO_API_KEY','INTELLIGENCE_TWILIO_API_SECRET'], twilio_identity: ['INTELLIGENCE_TWILIO_API_KEY','INTELLIGENCE_TWILIO_API_SECRET'], zerobounce: ['ZEROBOUNCE_API_KEY'], serpro_cpf: ['SERPRO_CPF_CONSUMER_KEY','SERPRO_CPF_CONSUMER_SECRET']} as const;
export async function loadConsultationCredentials(provider: keyof typeof fields, client: SupabaseClient = createServiceClient()) {
 if(!isActiveConsultationProvider(provider))throw Error('INTELLIGENCE_PROVIDER_RETIRED');
 const names: readonly string[] = fields[provider];
 const {data,error}=await client.from('integration_credentials').select('env_name,encrypted_value').eq('scope','platform').is('organization_id',null).eq('integration_id',provider.startsWith('apibrasil_')?'apibrasil':provider.startsWith('twilio_')?'twilio_lookup':provider).in('env_name',[...names]).order('updated_at',{ascending:false});
 if(error)throw new Error('INTELLIGENCE_CREDENTIAL_STORE_UNAVAILABLE');
 const values:Record<string,string>={};
 for(const row of data??[]){if(Object.hasOwn(values,row.env_name))continue;try{values[row.env_name]=decryptCredentialValue(row.encrypted_value).trim();}catch{throw new Error('INTELLIGENCE_CREDENTIAL_DECRYPT_FAILED');}}
 for(const name of names)if(!Object.hasOwn(values,name))values[name]=process.env[name]?.trim()??'';
 return values;
}
export async function consultationCredentialStatus(){
 const states=await Promise.all((Object.keys(fields) as Array<keyof typeof fields>).filter(isActiveConsultationProvider).map(async provider=>{
  try{const values=await loadConsultationCredentials(provider);return {provider,configured:fields[provider].every(name=>Boolean(values[name])),readable:true};}
  catch{return {provider,configured:false,readable:false};}
 }));
 const shared=states.find(s=>s.provider==='apibrasil_fipe')!;
 return [...states,...APIBRASIL_CONTRACTS.map(c=>({...shared,provider:c.provider}))];
}
