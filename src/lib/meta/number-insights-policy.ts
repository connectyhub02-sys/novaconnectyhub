export type NumberInsightSection='overview'|'profile'|'statistics'|'links';
export const numberRecord=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const numberRows=(v:unknown)=>Array.isArray(v)?v:[];
export function numberFields(value:unknown,keys:string[]){const r=numberRecord(value);return Object.fromEntries(keys.filter(k=>typeof r[k]==='string'||typeof r[k]==='number'||typeof r[k]==='boolean').map(k=>[k,r[k]]));}
const points=(value:unknown)=>numberRows(value).slice(0,4000).map(p=>numberFields(p,['start','end','sent','delivered','volume','cost','pricing_category','pricing_type']));
export function numberInsightProjection(section:NumberInsightSection,raw:Record<string,unknown>){
 if(section==='overview')return {number:{...numberFields(raw.number,['display_phone_number','verified_name','quality_rating','code_verification_status']),...numberFields(raw.limit,['whatsapp_business_manager_messaging_limit'])},health:numberFields(numberRecord(raw.health).health_status,['can_send_message'])};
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
