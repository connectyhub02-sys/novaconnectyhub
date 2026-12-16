import {developmentAccess} from '@/lib/development-access';
import {createVoiceSecret} from '@/lib/voice-api/auth';
import {voiceJson,voiceFailure,VoiceError} from '@/lib/voice-api/contract';
import {assertPublicWebhookUrl,createWebhookSecret} from '@/lib/voice-api/webhooks';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const access=await developmentAccess(request);if(access instanceof Response)return access;
 const {client,org}=access;
 const {data,error}=await client.from('voice_projects').select('id,name,status,monthly_credit_limit,mcp_enabled,webhook_url,voice_api_keys(id,name,key_prefix,status,expires_at)').eq('organization_id',org).order('created_at');
 if(error)return Response.json({error:'Erro ao ler projetos.'},{status:503});
 return voiceJson({projects:data});
}
export async function POST(request:Request){try{
 const access=await developmentAccess(request);if(access instanceof Response)return access;
 const {client,org}=access;
 const b=await request.json();
 if(b.action==='create_project'){
  const name=typeof b.name==='string'?b.name.trim():'';
  if(!name||name.length>100)throw new VoiceError('invalid_name',422,'Informe um nome de até 100 caracteres.');
  const {data,error}=await client.from('voice_projects').insert({organization_id:org,name}).select('id').single();
  if(error)throw new VoiceError('save_failed',503,'Não foi possível criar o projeto.');return voiceJson({project:data});
 }
 const {data:p,error}=await client.from('voice_projects').select('id').eq('id',b.project_id).eq('organization_id',org).maybeSingle();
 if(error||!p)throw new VoiceError('not_found',404,'Projeto não encontrado.');
 if(b.action==='create_key'){
  const key=createVoiceSecret();
  const name=String(b.name||'Chave de Voz').trim().slice(0,100);if(!name)throw new VoiceError('invalid_name',422,'Nome obrigatório.');
  const saved=await client.from('voice_api_keys').insert({project_id:p.id,name,key_hash:key.key_hash,key_prefix:key.key_prefix});
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível criar a chave.');return voiceJson({secret:key.secret});
 }
 if(b.action==='revoke_key'){
  const saved=await client.from('voice_api_keys').update({status:'revoked'}).eq('id',b.key_id).eq('project_id',p.id);
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível revogar a chave.');
 }else if(b.action==='update_project'){
  const limit=b.monthly_credit_limit===null?null:Number(b.monthly_credit_limit);
  if(limit!==null && (!Number.isFinite(limit)||limit<=0))throw new VoiceError('invalid_limit',422,'Informe limite positivo ou nenhum limite.');
  if(!['active','paused'].includes(b.status))throw new VoiceError('invalid_status',422,'Estado inválido.');
  const saved=await client.from('voice_projects').update({status:b.status,monthly_credit_limit:limit}).eq('id',p.id);
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível salvar.');
 }else if(b.action==='set_mcp'){
  if(typeof b.enabled!=='boolean')throw new VoiceError('invalid_mcp',422,'Estado inválido.');
  const saved=await client.from('voice_projects').update({mcp_enabled:b.enabled}).eq('organization_id',org).eq('id',p.id).select('id').single();
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível salvar o acesso MCP.');
 }else if(b.action==='set_webhook'){
  // The signing secret is shown once; only its encrypted form is stored.
  const url=await assertPublicWebhookUrl(b.url),secret=createWebhookSecret();
  const saved=await client.from('voice_projects').update({webhook_url:url,webhook_secret_ciphertext:secret.ciphertext,webhook_updated_at:new Date().toISOString()}).eq('id',p.id);
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível salvar o webhook.');
  return voiceJson({webhook_url:url,secret:secret.secret});
 }else if(b.action==='remove_webhook'){
  const saved=await client.from('voice_projects').update({webhook_url:null,webhook_secret_ciphertext:null,webhook_updated_at:new Date().toISOString()}).eq('id',p.id);
  if(saved.error)throw new VoiceError('save_failed',503,'Não foi possível remover o webhook.');
 }else throw new VoiceError('invalid_action',422,'Ação inválida.');
 return voiceJson({ok:true});
}catch(e){return voiceFailure(e);}}
