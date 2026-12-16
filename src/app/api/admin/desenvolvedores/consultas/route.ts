import {developmentAccess} from '@/lib/development-access';
import {readJson,errorResponse,newConsultationKey,consultationScopes} from '@/lib/intelligence/access';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const access=await developmentAccess(request);if(access instanceof Response)return access;
 const {client,org}=access;
 const {data,error}=await client.from('intelligence_api_keys').select('id,name,key_prefix,scopes,max_daily_credits,revoked_at,expires_at').eq('organization_id',org).order('created_at',{ascending:false});
 if(error)return Response.json({error:'Erro ao ler chaves.'},{status:503});
 return Response.json({keys:data},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(request:Request){try{
 const access=await developmentAccess(request);if(access instanceof Response)return access;
 const a={client:access.client,organizationId:access.org};
 const body=await readJson(request);const action=String(body.action??'');
 if(action==='createKey'){
  const name=String(body.name??'').trim();const scopes=body.scopes;
  if(name.length<2||name.length>80||!Array.isArray(scopes)||!scopes.length||scopes.some(s=>!consultationScopes.includes(s))||!Number.isFinite(body.dailyLimit)||Number(body.dailyLimit)<=0)throw new Error('INTELLIGENCE_KEY_SETTINGS_INVALID');
  const key=newConsultationKey();const {error}=await a.client.from('intelligence_api_keys').insert({organization_id:a.organizationId,name,key_hash:key.hash,key_prefix:key.prefix,scopes,max_daily_credits:Number(body.dailyLimit),expires_at:new Date(Date.now()+90*86400000).toISOString()});if(error)throw new Error('INTELLIGENCE_KEY_CREATE_FAILED');
  return Response.json({token:key.token},{headers:{'Cache-Control':'no-store'}});
 }
 if(action==='revokeKey'){const {error}=await a.client.from('intelligence_api_keys').update({revoked_at:new Date().toISOString()}).eq('organization_id',a.organizationId).eq('id',String(body.id));if(error)throw error;return Response.json({ok:true});}
 throw new Error('INTELLIGENCE_ACTION_INVALID');
}catch(e){return errorResponse(e);}}
