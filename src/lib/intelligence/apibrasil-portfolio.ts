import {APIBRASIL_CONTRACTS} from './apibrasil-contracts';
// Public supplier metadata. Presence here does not authorize execution or spending.
export type ApiBrasilProduct = {id:string;name:string;category:string;description:string;docsUrl:string;costBrl:number|null;billing:'query'|'subscription'|'unknown'};
export type ApiBrasilSnapshot = {source:string;observedAt:string;products:ApiBrasilProduct[]};
export const APIBRASIL_CATALOG_URL='https://doc.apibrasil.io/apis.md';
export function parseApiBrasilCatalog(markdown:string):ApiBrasilProduct[]{
 let category='Outros';const products:ApiBrasilProduct[]=[];const ids=new Set<string>();
 for(const line of markdown.split(/\r?\n/)){
  const heading=/^## (.+?)\s*\(\d+\)/.exec(line);if(heading){category=heading[1];continue;}
  const match=/^- \[(.+?)\]\((https:\/\/doc\.apibrasil\.io\/apis\/(?:creditos|servicos|planos)\/([a-zA-Z0-9_-]+)\.md)\): (.+)$/.exec(line);if(!match)continue;
  const [,name,docsUrl,id,body]=match;if(ids.has(id))throw Error('APIBRASIL_DUPLICATE_CATALOG_ID');ids.add(id);
  const price=/ — R\$ ([\d.]+,\d{2,6}) (.+)$/.exec(body);
  const costBrl=price?Number(price[1].replace(/\./g,'').replace(',','.')):null;
  const billing=price?.[2].includes('consulta')?'query':price&&/mês|mensal|plano/.test(price[2])?'subscription':'unknown';
  products.push({id,name,category,docsUrl,description:body.replace(/ — R\$ .+$/,''),costBrl:costBrl!==null&&Number.isFinite(costBrl)?costBrl:null,billing});
 }
 const declared=/# Catálogo de APIs \((\d+)\)/.exec(markdown);
 if(products.length<100||products.length>2000||!declared||products.length!==Number(declared[1]))throw Error('APIBRASIL_INCOMPLETE_CATALOG');
 return products;
}
// Conservative launch assumptions, editable per reviewed service in Costs and rates.
// Minimum package revenue is R$ .01/credit, at most 10% consumption discount.
export const APIBRASIL_PRICING={operationalBrl:.05,reservePercent:12,contributionPercent:50,maxDiscountPercent:10,creditBrl:.01} as const;
export function apiBrasilPrice(cost:number|null,operationalBrl:number=APIBRASIL_PRICING.operationalBrl){
 if(cost==null||!Number.isFinite(cost)||cost<0||!Number.isFinite(operationalBrl)||operationalBrl<0)return null;
 const credits=Math.ceil((cost+operationalBrl)/(.01*.9*.38));
 const nominalBrl=credits*.01,minimumRevenue=nominalBrl*.9;
 return {credits,nominalBrl,minimumRevenue,contributionPercent:(minimumRevenue*.88-cost-operationalBrl)/minimumRevenue*100};
}
export const APIBRASIL_REVIEWED:Record<string,{code:string;provider:`apibrasil_${string}`;label:string;cost:number}> = {
 ...Object.fromEntries(APIBRASIL_CONTRACTS.map(c=>[c.id,{code:c.code,provider:c.provider,label:c.label,cost:c.cost}])),
 '12ac7a9-ecaf-44b7-a765-99b6741f2dbc':{code:'br.vehicle.fipe',provider:'apibrasil_fipe',label:'FIPE por placa',cost:.06},
 '18278ca2-3601-4439-8ccb-73ba662282f':{code:'br.address.ibge',provider:'apibrasil_cep',label:'CEP com IBGE',cost:.04},
 '116132f2-77cb-47e9-b818-1ef5c3222ab':{code:'br.company.apibrasil',provider:'apibrasil_cnpj',label:'Cadastro de empresa',cost:.04},
 '12c405a2-ddd0-11f1-98bb-bc24118aba26':{code:'br.identity.match',provider:'apibrasil_match',label:'Conferência cadastral',cost:.84},
} as const;
export function reviewedApiBrasilProduct(id:string){return APIBRASIL_REVIEWED[id as keyof typeof APIBRASIL_REVIEWED];}
