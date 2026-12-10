export type NumberInsightSection='overview'|'profile'|'statistics'|'links';
export const numberRecord=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const numberRows=(v:unknown)=>Array.isArray(v)?v:[];
export function numberFields(value:unknown,keys:string[]){const r=numberRecord(value);return Object.fromEntries(keys.filter(k=>typeof r[k]==='string'||typeof r[k]==='number'||typeof r[k]==='boolean').map(k=>[k,r[k]]));}
const points=(value:unknown)=>numberRows(value).slice(0,4000).map(p=>numberFields(p,['start','end','sent','delivered','received','volume','cost','pricing_category','pricing_type']));
const healthReasons:Record<string,string>={
 '141012':'O número atingiu o limite de conversas iniciadas pela empresa.',
 '141015':'A conta comercial atingiu o limite de conversas na janela móvel de 24 horas. A disponibilidade volta conforme as conversas saem dessa janela.',
 '141010':'A verificação da empresa na Meta ainda não foi concluída.',
 '138024':'Chamadas por SIP não estão habilitadas neste número.',
 '138025':'O servidor SIP para chamadas não está configurado neste aplicativo.',
};
export function numberInsightProjection(section:NumberInsightSection,raw:Record<string,unknown>){
 if(section==='overview'){
  const health=numberRecord(numberRecord(raw.health).health_status);
  const entities=numberRows(health.entities).slice(0,10).map(numberRecord);
  const issues=entities.flatMap(entity=>numberRows(entity.errors).slice(0,10).map(value=>{
   const e=numberRecord(value),code=String(e.error_code??'');
   return {code,entity:String(entity.entity_type??''),message:healthReasons[code]||String(e.error_description??'Confira o diagnóstico no WhatsApp Manager.').slice(0,500),calling:code==='138024'||code==='138025'};
  }));
  const notices=entities.flatMap(entity=>numberRows(entity.additional_info).filter((v):v is string=>typeof v==='string').slice(0,10)).map(v=>v.includes('Your display name has not been approved yet')?'A Meta informa que o nome de exibição ainda aguarda aprovação.':v.slice(0,500));
  const business=entities.find(e=>e.entity_type==='BUSINESS');
  return {business:business?{...numberFields(business,['can_send_message']),...(/^\d+$/.test(String(business.id))?{id:String(business.id)}:{})}:null,number:{...numberFields(raw.number,['display_phone_number','verified_name','quality_rating','code_verification_status']),...numberFields(raw.limit,['whatsapp_business_manager_messaging_limit'])},health:numberFields(health,['can_send_message']),issues,notices};
 }
 if(section==='profile'){
  const p=numberRecord(numberRows(numberRecord(raw.profile).data)[0]);
  return {profile:raw.profile?{...numberFields(p,['about','address','description','email','profile_picture_url','vertical']),websites:numberRows(p.websites).filter(v=>typeof v==='string').slice(0,5)}:null};
 }
 if(section==='links')return {links:raw.links?numberRows(numberRecord(raw.links).data).slice(0,100).map(p=>numberFields(p,['code','prefilled_message','deep_link_url'])):null,moreLinks:!!numberRecord(numberRecord(raw.links).paging).next};
 return {period:raw.period,outbound:raw.outbound?points(numberRecord(numberRecord(raw.outbound).analytics).data_points):null,inbound:raw.inbound?points(numberRecord(numberRecord(raw.inbound).analytics).data_points):null,
  pricing:raw.pricing?points(numberRows(numberRecord(numberRecord(raw.pricing).pricing_analytics).data).flatMap(v=>numberRows(numberRecord(v).data_points))):null,currency:typeof numberRecord(raw.pricing).currency==='string'?numberRecord(raw.pricing).currency:null};
}
export function metaLimitLabel(value:unknown){
 if(typeof value!=='string')return 'Não informado pela Meta';
 if(/unlimited/i.test(value))return 'Ilimitado';
 const match=/^TIER_(\d+)(K|M)?$/.exec(value);
 if(!match)return value;
 return (Number(match[1])*(match[2]==='K'?1000:match[2]==='M'?1000000:1)).toLocaleString('pt-BR');
}
