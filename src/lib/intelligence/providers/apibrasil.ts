import 'server-only';
import {isPanelReport} from '../report-access';
import {reviewedApiBrasilRequest,reviewedApiBrasilResult} from './apibrasil-contract-execution';
import type {IntelligenceServiceDefinition} from '../catalog';
import {validateCpf,validateCnpj,validatePhone} from '../validators';
import {loadConsultationCredentials} from './credentials';
import type {ApiBrasilCall} from './apibrasil-mcp';
import {callApiBrasilHttp,type ApiBrasilHttpRequest} from './apibrasil-http';
import {getApiBrasilAccount} from './apibrasil-account';
const record=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const pick=(value:unknown,keys:string[])=>Object.fromEntries(keys.filter(k=>Object.hasOwn(record(value),k)&&(['string','number','boolean'].includes(typeof record(value)[k])||record(value)[k]===null)).map(k=>[k,record(value)[k]]));
const digits=(v:unknown)=>String(v??'').replace(/\D/g,'');
const normalized=(v:unknown)=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
export function apiBrasilMoney(value:unknown):number|null{
 if(typeof value==='number')return Number.isFinite(value)&&value>=0&&value<=1000000?value:null;
 if(typeof value!=='string'||!/^\d+(?:[.,]\d{1,6})?$/.test(value))return null;
 return apiBrasilMoney(Number(value.replace(',','.')));
}
export function apiBrasilCall(serviceCode:string,input:Record<string,unknown>,bearer:string):ApiBrasilCall{
 const invalid=()=>{throw Error('INTELLIGENCE_INPUT_INVALID');};
 switch(serviceCode){
 case 'br.vehicle.fipe':{const placa=String(input.placa??'').toUpperCase().replace(/[- ]/g,'');if(!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa))invalid();return {name:'apibrasil.vehicles.consulta',arguments:{bearer,tipo:'fipe',placa,homolog:false}};}
 case 'br.address.ibge':{const cep=digits(input.cep);if(!/^\d{8}$/.test(cep))invalid();return {name:'apibrasil.credits.consulta',arguments:{bearer,service:'cep',payload:{tipo:'cep',cep}}};}
 case 'br.company.apibrasil':{const cnpj=String(input.cnpj??'').replace(/[.\/-]/g,'').trim().toUpperCase();if(!validateCnpj(cnpj).valid)invalid();return {name:'apibrasil.discovery.call',arguments:{bearer,service:'dados',action:'cnpj/credits',method:'POST',payload:{tipo:'cnpj',cnpj,homolog:false}}};}
 case 'br.identity.match':{const cpf=digits(input.cpf),phone=digits(input.phone),fullName=String(input.fullName??'').trim();if(!validateCpf(cpf).valid||!/^\d{10,13}$/.test(phone)||fullName.length<5||fullName.length>150)invalid();return {name:'apibrasil.credits.consulta',arguments:{bearer,service:'data-match',payload:{tipo:'data-match',nome:fullName,documento:cpf,telefone:phone,homolog:false}}};}
 default:throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
 }
}
export function apiBrasilHttpRequest(serviceCode:string,input:Record<string,unknown>):ApiBrasilHttpRequest{
 const reviewed=reviewedApiBrasilRequest(serviceCode,input);if(reviewed)return reviewed;
 const call=apiBrasilCall(serviceCode,input,''); // Shared, reviewed input validation and fixed datasets.
 const args=call.arguments as Record<string,unknown>;
 switch(serviceCode){
  case 'br.vehicle.fipe':return {path:'/consulta/veiculos/credits',payload:{tipo:'fipe',placa:args.placa,homolog:false}};
  case 'br.address.ibge':return {path:'/consulta/cep/credits',payload:{...record(args.payload),homolog:false}};
  case 'br.company.apibrasil':return {path:'/dados/cnpj/credits',payload:record(args.payload)};
  case 'br.identity.match':return {path:'/consulta/data-match/credits',payload:record(args.payload)};
  default:throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
 }
}
export function parseApiBrasilResult(raw:unknown,serviceCode:string,input:Record<string,unknown>){
 const tool=record(raw);if(tool.isError===true)throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
 let envelope=record(tool.structuredContent);
 if(!Object.keys(envelope).length){const content=Array.isArray(tool.content)?tool.content:[];const block=content.find(c=>record(c).type==='text');try{envelope=record(JSON.parse(String(record(block).text)));}catch{throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');}}
 const body=record(envelope.data);
 if(envelope.ok!==true||envelope.truncated===true||body.error!==false||body.homolog===true||body.api_limit_for==='homolog')throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
 const actualCostBrl=apiBrasilMoney(body.tax??body.valor_consulta);const extra=record(body.extra_charges).total;
 if(actualCostBrl===null||(extra!==undefined&&apiBrasilMoney(extra)!==0))throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
 // Strip account details and all fields not part of the reviewed output contract.
 const operator = serviceCode === 'br.phone.operator';
 // The phone endpoint documents "response", but the gateway also sends "data".
 // Do not select a result from conflicting envelopes or another query.
 if (operator && body.data != null && body.response != null) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
 const payload = operator ? (body.data ?? body.response) : body.data;
 const data=record(payload);let result:Record<string,unknown>;
 if (operator) {
  const expected = validatePhone(String(input.phone ?? ''));
  const matches = (value: unknown) =>
   (typeof value === 'string' || typeof value === 'number') &&
   validatePhone(String(value)).normalized === expected.normalized;
  const rows = data.results;
  if (!expected.valid || data.error === true || !Array.isArray(rows) || rows.length > 1 || (rows.length === 1 && !matches(record(rows[0]).telefone)))
   throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  if (data.numbers != null && (!Array.isArray(data.numbers) || data.numbers.length !== 1 || !matches(data.numbers[0])))
   throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  // The supplier may bill a successful lookup and return an explicit empty list.
  const history = record(rows[0]).historico;
  if (!rows.length || (Array.isArray(history) && history.length === 0)) {
   return {result:null, actualCostBrl, warnings:['Consulta processada sem registros de operadora ou portabilidade. A fonte pode cobrar mesmo sem resultado. A ausência de registros não indica que a linha esteja inativa.']};
  }
 }
 const reviewed=reviewedApiBrasilResult(serviceCode,payload);
 if(reviewed && isPanelReport(serviceCode)){
  const content=record(record(record(reviewed.content).nome).conteudo);
  const document=reviewed.cpf??reviewed.documento??content.documento;
  if(input.cpf && document!=null && digits(document)!==digits(input.cpf))throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  const phone=record(reviewed.entrada).celular??reviewed.telefone;
  if(input.phone && phone!=null){
   const number=digits(phone);
   const full=number.length<=9?digits(reviewed.ddd)+number:number;
   if(validatePhone(full).normalized!==validatePhone(String(input.phone)).normalized)throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  }
  if(serviceCode==='br.cpf.status' && !Object.keys(content).length && record(record(reviewed.content).nome).existe_informacao!==false)throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  return {result:reviewed,actualCostBrl,warnings:['Uso restrito à finalidade autorizada. Vínculos cadastrais podem estar desatualizados e não comprovam titularidade da linha ou capacidade financeira.']};
 }
 if(reviewed)return {result:reviewed,actualCostBrl,warnings:['Dados da fonte na data da consulta. Consulte as limitações descritas no serviço.']};
 switch(serviceCode){
 case 'br.vehicle.fipe':
  if(!Array.isArray(data.data))throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  result={confidence:['alta','media','baixa'].includes(String(data.confianca))?data.confianca:'unknown',versions:data.data.slice(0,20).map(v=>pick(v,['anoFabricacao','anoModelo','categoria','codigoFipe','combustivel','marca','mesReferencia','modelo','principal','valor']))};break;
 case 'br.address.ibge':{const cep=record(data.cep);if(!cep.cep)throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');result={...pick(cep,['cep','logradouro','estado','latitude','longitude','cep_ativo']),city:pick(cep.cidade,['cidade','cidade_ibge','ddd']),neighborhood:pick(cep.bairro,['bairro'])};break;}
 case 'br.company.apibrasil':{const cnpj=record(data.cnpj??record(data.data).cnpj);if(!cnpj.cnpj||data.error===true)throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');result={...pick(cnpj,['cnpj','nome_fantasia','situacao_cadastral','data_inicio_atividades','cnae_fiscal','tipo_logradouro','logradouro','numero','complemento','bairro','cep','uf']),municipality:pick(cnpj.municipio,['codigo','descricao']),company:pick(cnpj.empresa,['razao_social','natureza_juridica','porte_empresa','capital_social'])};break;}
 case 'br.identity.match':{
  if(!Array.isArray(data.matches)||!Array.isArray(data.no_matches))throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  const same=data.matches.some(m=>digits(record(m).cpf_cnpj)===digits(input.cpf)&&normalized(record(m).nome)===normalized(input.fullName));
  result={identityCorrespondence:same?'matched':'inconclusive',phoneOwnership:'not_verified',otherPeopleReturned:false};break;}
 default:throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
 }
 return {result,actualCostBrl,warnings:['Informação da fonte na data da consulta. Não comprova capacidade financeira nem titularidade atual de telefone.']};
}
export async function executeApiBrasil(service:IntelligenceServiceDefinition,input:Record<string,unknown>,onDispatch:()=>void,requestId:string){
 if(process.env.INTELLIGENCE_EXTERNAL_CALLS_ENABLED!=='true'||process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED!=='true')throw Error('INTELLIGENCE_EXTERNAL_DISABLED');
 const {APIBRASIL_BEARER_TOKEN:bearer}=await loadConsultationCredentials('apibrasil_fipe');
 if(!bearer)throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
 const request=apiBrasilHttpRequest(service.code,input);
 const account=await getApiBrasilAccount(bearer);
 if(account.balance<=0)throw Error('INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT');
 const body=await callApiBrasilHttp(request,bearer,requestId,onDispatch);
 return parseApiBrasilResult({structuredContent:{ok:true,data:body}},service.code,input);
}
