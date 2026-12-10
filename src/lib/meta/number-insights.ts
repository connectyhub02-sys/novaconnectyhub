import "server-only";
import {createHash} from "node:crypto";
import type {SupabaseClient} from "@supabase/supabase-js";
import {cloudRequest,officialSettings,type OfficialConnection} from "./whatsapp-cloud";
import {decryptCredentialValue} from "@/lib/security/credentials-crypto";
import {numberInsightProjection,type NumberInsightSection} from "./number-insights-policy";

/** Read on demand, shared cache and lease across processes. No sends, no settings changes. */
export async function officialNumberInsights(client:SupabaseClient,c:OfficialConnection,section:NumberInsightSection,days:7|30){
 const key=`v4:${section}:${days}:${createHash('sha256').update(c.encrypted_token).digest('hex')}`;
 const claim=await client.rpc('claim_meta_number_insights',{p_org:c.organization_id,p_phone:c.phone_number_id,p_key:key});
 if(claim.error||!claim.data)throw new Error('Não foi possível consultar o diagnóstico salvo.');
 if(claim.data.state==='fresh')return claim.data.payload;
 if(claim.data.state==='busy')return {...claim.data.payload,refreshing:true};
 const observedAt=new Date().toISOString(),errors:Record<string,string>={};
 const raw:Record<string,unknown>={};
 try{
  const config=await officialSettings(client),token=decryptCredentialValue(c.encrypted_token);
  const get=async(name:string,path:string,query:Record<string,string>)=>{
   try{raw[name]=await cloudRequest(config,token,path,undefined,query);}
   catch(error){const code=error&&typeof error==='object'&&'code' in error?String(error.code):'';errors[name]=`A Meta não disponibilizou este dado${code?` (código ${code})`:''}. Confira as permissões e tente mais tarde.`;}
  };
  const phone=c.phone_number_id;
  if(section==='overview')await Promise.all([
   get('number',phone,{fields:'id,display_phone_number,verified_name,quality_rating,code_verification_status'}),
   get('limit',phone,{fields:'whatsapp_business_manager_messaging_limit'}),
   get('health',phone,{fields:'health_status'}),
  ]);
  if(section==='profile')await get('profile',`${phone}/whatsapp_business_profile`,{fields:'about,address,description,email,profile_picture_url,websites,vertical'});
  if(section==='links')await get('links',`${phone}/message_qrdls`,{fields:'code,prefilled_message,deep_link_url',limit:'100'});
  if(section==='statistics'){
   const end=Math.floor(Date.now()/1000),start=end-days*86400,number=c.display_phone.replace(/\D/g,'');
   if(!/^\d{7,15}$/.test(number))throw new Error('Número indisponível para as estatísticas.');
   const range=`.start(${start}).end(${end})`,phones=`.phone_numbers(["${number}"])`;
   raw.period={start,end};
   await Promise.all([
    get('outbound',c.waba_id,{fields:`analytics${range}.granularity(DAY)${phones}.product_types([0,2])`}),
    get('inbound',c.waba_id,{fields:`analytics${range}.granularity(DAY)${phones}.product_types([100])`}),
    get('pricing',c.waba_id,{fields:`currency,pricing_analytics${range}.granularity(DAILY)${phones}.dimensions(PRICING_CATEGORY,PRICING_TYPE)`}),
   ]);
  }
 }catch{errors.connection='Não foi possível consultar a conexão. Tente novamente mais tarde.';}
 const payload={section,observedAt,refreshing:false,errors,...numberInsightProjection(section,raw)};
 const saved=await client.from('meta_number_insights_cache').update({payload,expires_at:new Date(Date.now()+600000).toISOString(),lease_id:null,lease_until:null})
  .eq('organization_id',c.organization_id).eq('phone_number_id',c.phone_number_id).eq('cache_key',key).eq('lease_id',claim.data.lease).select('cache_key');
 if(saved.error||!saved.data?.length)throw new Error('Não foi possível salvar o diagnóstico. Atualize mais tarde.');
 return payload;
}
