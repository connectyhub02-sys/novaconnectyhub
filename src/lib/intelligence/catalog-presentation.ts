import type {ConsultationService} from './availability';

// This projection is shared by every customer-facing catalog. Never send vendor
// credentials, costs, policy or documentation through the customer API.
export function customerText(value:string){
 return value.replace(/https?:\/\/\S+/gi,'').replace(/\b(?:API\s?Brasil|BrasilAPI|ViaCEP|BigDataCorp|SerpApi|Twilio|ZeroBounce|Serpro)\b/gi,'').replace(/\s+[·—-]\s*$/,'').replace(/\s{2,}/g,' ').trim();
}
export function customerService(s:ConsultationService){
 return {
  code:s.code,name:customerText(s.name),description:customerText(s.description),category:s.category,
  unitLabel:s.unitLabel,baseCredits:s.baseCredits,discountEligible:s.discountEligible,status:s.status,
  evidenceLevel:s.evidenceLevel,requiresAuthorization:s.requiresAuthorization,chargeOnNotFound:s.chargeOnNotFound,
  requiredFields:s.requiredFields,optionalFields:s.optionalFields,endpointPath:s.endpointPath,
  executable:s.executable,availabilityReason:s.executable?'Disponível':'Em preparação. Não executa consultas nem consome créditos.',
  batchSupported:s.batchSupported,requiresPaidActivation:s.requiresPaidActivation,
  priceVersion:'priceVersion' in s?s.priceVersion:undefined,
 };
}
export type CustomerConsultationService=ReturnType<typeof customerService>;
export const consultationCategories:Record<string,string>={validacao_local:'Validação de dados',enderecos:'Endereços',empresas:'Empresas',pessoas_contatos:'Pessoas e contatos',pesquisa_web:'Pesquisa na web',credito_risco:'Crédito e risco',veiculos:'Veículos'};
export function saleCredits(saleBrl:number){return Math.round(saleBrl*100*1e6)/1e6;}
export function serviceEconomics(cost:number|null,operational:number|null,sale:number|null){
 const total=cost===null||operational===null?null:cost+operational;
 const contribution=total===null||sale===null?null:sale-total;
 return {total,contribution,margin:contribution===null||!sale?null:contribution/sale*100};
}
