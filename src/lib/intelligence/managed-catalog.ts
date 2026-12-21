import 'server-only';
import type {ConsultationInputField} from './apibrasil-contracts';
import {createServiceClient} from '@/lib/supabase/service';
import {getConsultationCatalog} from './availability';
import {getConsultationRates,getConsultationPlans} from './commercial';
import {getApiBrasilPortfolio} from './apibrasil-store';
import {reviewedApiBrasilProduct,apiBrasilPrice} from './apibrasil-portfolio';
import {consultationCategories,customerText,customerService,saleCredits} from './catalog-presentation';

export type ManagedProduct={
 key:string;provider:string;providerName:string;name:string;description:string;category:string;billing:string;
 referenceCost:number|null;cost:number|null;operationalCost:number|null;saleBrl:number|null;credits:number|null;
 targetMargin:number;updatedAt:string|null;rateUpdatedAt:string|null;policyUpdatedAt:string|null;
 serviceCode:string|null;executable:boolean;requiredFields:string[];optionalFields:string[];inputFields?:ConsultationInputField[];requiresAuthorization:boolean;
 plans:string[];docsUrl:string|null;priceConfigured:boolean;availabilityReason:string;adminAvailabilityReason:string;discountEligible:boolean;
};
const providerNames:Record<string,string>={local:'ConnectyHub · validações locais',brasilapi:'BrasilAPI',viacep:'ViaCEP',serpapi:'SerpApi',twilio:'Twilio',zerobounce:'ZeroBounce',serpro_cpf:'Serpro',apibrasil:'APIBrasil'};
export async function getManagedCatalog(){
 const client=createServiceClient();
 const [snapshot,services,rates,plans,overrides,policies]=await Promise.all([
  getApiBrasilPortfolio(),getConsultationCatalog(client),getConsultationRates(client),getConsultationPlans(client,true),
  client.from('intelligence_catalog_prices').select('*'),
  client.from('intelligence_supplier_policies').select('provider_id,cost_per_request_brl,updated_at,connection_check'),
 ]);
 if(overrides.error||policies.error)throw Error('INTELLIGENCE_UNAVAILABLE');
 const savedPrices=overrides.data??[],supplierPolicies=policies.data??[];
 const products:ManagedProduct[]=[];
 function append(base:{key:string;name:string;description:string;category:string;billing:string;referenceCost:number|null;docsUrl:string|null},service?:typeof services[number]){
  const rate=rates.find(r=>r.service_code===service?.code),policy=supplierPolicies.find(p=>p.provider_id===service?.provider),edit=savedPrices.find(p=>p.product_key===base.key);
  const provider=base.key.startsWith('apibrasil:')?'apibrasil':service!.provider.startsWith('twilio_')?'twilio':service!.provider;
  const cost=service?(service.provider==='local'?0:policy?.cost_per_request_brl??null):(edit?edit.supplier_cost_brl:base.referenceCost);
  const suggestion=base.billing==='query'?apiBrasilPrice(cost===null?null:Number(cost)):null;
  const sale=service?service.baseCredits*.01:edit?.sale_brl??suggestion?.nominalBrl??null;
  products.push({...base,provider,providerName:providerNames[provider]??provider,cost:cost===null?null:Number(cost),
   operationalCost:rate?rate.operational_cost_brl:edit?(edit.operational_cost_brl==null?null:Number(edit.operational_cost_brl)):suggestion ? .05 : null,
   saleBrl:sale===null?null:Number(Number(sale).toFixed(6)),credits:sale===null?null:saleCredits(Number(sale)),targetMargin:Number(rate?.target_margin_percent??edit?.target_margin_percent??50),
   updatedAt:edit?.updated_at??null,rateUpdatedAt:rate?.updated_at??null,policyUpdatedAt:policy?.updated_at??null,
   serviceCode:service?.code??null,executable:service?.executable??false,inputFields:service?.inputFields,requiredFields:service?.requiredFields??[],optionalFields:service?.optionalFields??[],requiresAuthorization:service?.requiresAuthorization??false,
   availabilityReason:service?.availabilityReason??'Este serviço está no catálogo, mas sua integração ainda não foi concluída. Não pode ser contratado ou executado neste momento.',
   adminAvailabilityReason:policy?.connection_check?.reason??service?.availabilityReason??'Conector ainda não implementado. Definir preço não habilita execução.',
   plans:plans.filter(p=>p.serviceCodes.includes(service?.code??'')).map(p=>p.name),priceConfigured:Boolean(service||edit),discountEligible:service?.discountEligible??false,
  });
 }
 for(const p of snapshot.products){const reviewed=reviewedApiBrasilProduct(p.id);append({key:'apibrasil:'+p.id,name:reviewed?.label??p.name,description:services.find(s=>s.code===reviewed?.code)?.description??p.description,category:p.category,billing:p.billing,referenceCost:p.costBrl,docsUrl:p.docsUrl},services.find(s=>s.code===reviewed?.code));}
 for(const s of services.filter(s=>!s.provider.startsWith('apibrasil_')))append({key:'service:'+s.code,name:s.name,description:s.description,category:consultationCategories[s.category]??s.category,billing:'query',referenceCost:null,docsUrl:s.supplierDocs??null},s);
 return {products,observedAt:snapshot.observedAt,services};
}
export function publicProduct(p:ManagedProduct){
 return {id:p.key.replace(/^apibrasil:/,'catalog:'),serviceCode:p.serviceCode,name:customerText(p.name),description:customerText(p.description),category:customerText(p.category),billing:p.billing,
  executable:p.executable,status:p.executable?'Disponível':p.serviceCode?'Indisponível':'Em integração',availabilityReason:p.availabilityReason,pricePreview:!p.serviceCode,credits:p.credits,unitLabel:p.billing==='subscription'?'mês':'consulta',
  inputFields:p.inputFields,requiredFields:p.requiredFields,optionalFields:p.optionalFields,requiresAuthorization:p.requiresAuthorization,discountEligible:p.discountEligible};
}
export {apiBrasilPrice,customerService};
