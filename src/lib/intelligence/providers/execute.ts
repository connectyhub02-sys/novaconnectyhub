import {executeApiBrasil} from './apibrasil';
import {executePaidProvider} from './paid';
import {getSerpAccount} from './serp-account';
import { loadConsultationCredentials } from './credentials';
export function isFreeConsultationProvider(provider:string){return provider==='brasilapi'||provider==='viacep';}
import type { IntelligenceServiceDefinition } from '../catalog';
import { validateCnpj,validateCpf } from '../validators';
export class ProviderUncertainError extends Error{constructor(){super('INTELLIGENCE_PROVIDER_UNCERTAIN');}}
// Fixed destinations and datasets. No customer-controlled URL or authentication.
export async function executeProvider(service:IntelligenceServiceDefinition,input:Record<string,unknown>,onDispatch:()=>void){
 if((isFreeConsultationProvider(service.provider)?process.env.INTELLIGENCE_FREE_PROVIDERS_ENABLED:process.env.INTELLIGENCE_EXTERNAL_CALLS_ENABLED)!=='true')throw new Error('INTELLIGENCE_EXTERNAL_DISABLED');
 if(service.provider.startsWith('apibrasil_'))return executeApiBrasil(service,input,onDispatch);
 if(service.requiresPaidActivation)return executePaidProvider(service,input,onDispatch);
 const failure=()=>isFreeConsultationProvider(service.provider)?new Error('INTELLIGENCE_PROVIDER_UNAVAILABLE'):new ProviderUncertainError();
 let url:URL;let init:RequestInit={};
 if(service.provider==='brasilapi'&&service.code==='br.company.lookup'){
  const cnpj=String(input.cnpj).replace(/\D/g,'');if(!validateCnpj(cnpj).valid)throw new Error('INTELLIGENCE_INPUT_INVALID');url=new URL('https://brasilapi.com.br/api/cnpj/v1/'+cnpj);
  // BrasilAPI recommends an explicit application identity; Node's default UA is denied by its edge.
  init={headers:{'User-Agent':'ConnectyHub-Consultas/1.0 (+https://www.connectyhub.com.br/consultas-e-pesquisa)','Accept':'application/json'}};
 }else if(service.provider==='viacep'&&service.code==='br.address.lookup'){
  const cep=String(input.cep??'').replace(/[. -]/g,'');if(!/^\d{8}$/.test(cep))throw new Error('INTELLIGENCE_INPUT_INVALID');url=new URL('https://viacep.com.br/ws/'+cep+'/json/');
 }else if(service.provider==='serpapi'&&service.code==='web.search'){
  const credentials=await loadConsultationCredentials('serpapi');
  if(!credentials.SERPAPI_API_KEY)throw new Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
  const account=await getSerpAccount(credentials.SERPAPI_API_KEY);
  if(account.remaining<1||account.hourlyLimit<1)throw new Error('INTELLIGENCE_SUPPLIER_QUOTA_EXHAUSTED');
  url=new URL('https://serpapi.com/search.json');url.searchParams.set('engine','google');url.searchParams.set('q',String(input.query).slice(0,1000));url.searchParams.set('api_key',credentials.SERPAPI_API_KEY);
 }else if(service.provider==='bigdatacorp'&&service.code==='br.person.lookup'){
  const credentials=await loadConsultationCredentials('bigdatacorp');
  if(!credentials.BIGDATACORP_ACCESS_TOKEN||!credentials.BIGDATACORP_TOKEN_ID)throw new Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
  const cpf=String(input.cpf).replace(/\D/g,'');if(!validateCpf(cpf).valid)throw new Error('INTELLIGENCE_INPUT_INVALID');url=new URL('https://plataforma.bigdatacorp.com.br/pessoas');
  init={method:'POST',headers:{'Content-Type':'application/json',AccessToken:credentials.BIGDATACORP_ACCESS_TOKEN,TokenId:credentials.BIGDATACORP_TOKEN_ID},body:JSON.stringify({Datasets:'basic_data',q:`doc{${cpf}}`,Limit:1})};
 }else throw new Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
 onDispatch();const response=await fetch(url,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)}).catch(()=>{throw failure();});
 if(response.status===404&&service.provider==='brasilapi')return {result:null,warnings:['Registro não encontrado.']};
 if(!response.ok)throw failure();
 if(!response.body)throw failure();const reader=response.body.getReader();const chunks:Uint8Array[]=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2_000_000){await reader.cancel();throw failure();}chunks.push(value);}const raw=Buffer.concat(chunks).toString('utf8');let data:Record<string,unknown>;try{data=JSON.parse(raw) as Record<string,unknown>;}catch{throw failure();}
 if(!data||typeof data!=='object'||Array.isArray(data))throw failure();
 if(service.provider==='viacep'&&(data.erro===true||data.erro==='true'))return {result:null,warnings:['CEP não encontrado.']};
 if(data.error)throw failure();
 if(service.provider==='serpapi')return {result:{results:data.organic_results??[],searchId:(data.search_metadata as Record<string,unknown>|undefined)?.id},warnings:[]};
 if(service.provider==='bigdatacorp'){
  const statuses=Object.values((data.Status??{}) as Record<string,unknown>).flat() as Array<{Code?:number}>;
  if(!statuses.length||statuses.some(s=>s.Code!==0))throw failure();
  return {result:{records:data.Result??[]},warnings:['Dados da fonte; não comprovam capacidade financeira.']};
 }
 return {result:data,warnings:[]};
}
