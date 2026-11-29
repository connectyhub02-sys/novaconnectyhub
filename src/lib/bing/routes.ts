import 'server-only';
import { randomBytes, createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { createServiceClient } from '@/lib/supabase/service';
import { assertOrganizationFeatureAccess } from '@/lib/billing/access-control';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { encryptCredentialValue } from '@/lib/security/credentials-crypto';
import { bingAuthorizeUrl, bingConfig, bingExchange, bingSites, bingReport, BING_REDIRECT } from './api';
import { bingConnection, bingToken, bingAudit } from './storage';
import { BingError, bingRange, type BingOverview } from './model';

const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export const bingStateHash=(state:string)=>createHash('sha256').update(state).digest('hex');
export const BING_COOKIE='__Host-bing-oauth';
const cookieOptions={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/',maxAge:600};
export function validBingState(state:string|null,cookie:string|undefined) {
  return !!state&&!!cookie&&/^[a-f0-9]{64}$/.test(state)&&/^[a-f0-9]{64}$/.test(cookie)&&timingSafeEqual(Buffer.from(state),Buffer.from(cookie));
}
function failure(error:unknown) {
  const status=typeof (error as {status?:number})?.status==='number'?(error as {status:number}).status:403;
  return json({error:error instanceof BingError?error.message:status===401?'Entre na sua conta para continuar.':status===403?'Sem acesso ao Bing desta empresa.':'Não foi possível concluir a operação Bing.'},status);
}
async function access(request:Request,write=false) {
  const params=new URL(request.url).searchParams;
  const shell=params.get('shell')??'client';
  if(shell!=='admin'&&shell!=='client') throw new BingError('Painel inválido.',400);
  const ctx=await socialAccess(shell,params.get('companyId'),write);
  await assertOrganizationFeatureAccess({client:ctx.client,organizationId:ctx.organizationId,featureCode:'google_ads_analytics'});
  return ctx;
}
async function body(request:Request) {
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'bing-write',maxPayloadBytes:4096,rateLimit:{limit:20,windowMs:60000}});
  if(!guard.ok) throw new BingError(guard.message,guard.status);
  if(!isSameOriginRequest(request)||request.headers.get('sec-fetch-site')==='cross-site') throw new BingError('Origem não autorizada.',403);
  if(!request.headers.get('content-type')?.startsWith('application/json')) throw new BingError('JSON obrigatório.',415);
  const text=await request.text();
  if(Buffer.byteLength(text)>4096) throw new BingError('Pedido grande demais.',413);
  try { const value=JSON.parse(text); if(!value||Array.isArray(value)||typeof value!=='object') throw new Error(); return value as Record<string,unknown>; }
  catch { throw new BingError('Pedido inválido.',400); }
}
export async function bingGET(request:Request) {
  try {
    const ctx=await access(request),params=new URL(request.url).searchParams;
    const row=await bingConnection(ctx.client,ctx.organizationId);
    const configured=await bingConfig(ctx.client).then(()=>true,()=>false);
    const result:BingOverview={companyId:ctx.organizationId,companyName:ctx.company.name,configured,connected:row?.status==='connected',canManage:ctx.canManage,site:row?.site_url??null,sites:[],report:null};
    if(!result.connected||!configured) return json(result);
    try {
      const {token,connection}=await bingToken(ctx.client,ctx.organizationId);
      result.site=connection.site_url;
      if(ctx.canManage) result.sites=await bingSites(token);
      if(params.get('report')==='1'&&result.site) {
        if(ctx.canManage&&!result.sites.some(s=>s.url===result.site&&s.verified)) throw new BingError('O site selecionado não está mais verificado nesta conta Bing. Escolha outro site.');
        result.report=await bingReport(token,result.site,bingRange(params.get('days')));
      }
      // A reconnect/disconnect that happened during the provider call invalidates this response.
      const latest=await bingConnection(ctx.client,ctx.organizationId);
      if(latest?.revision!==connection.revision||latest.status!=='connected'||latest.site_url!==connection.site_url) throw new BingError('A conexão Bing mudou. Atualize a página.',409);
    } catch(error) {
      result.report=null;
      if(error instanceof BingError&&error.status===409) result.sites=[];
      result.reportError=error instanceof BingError?error.message:'Não foi possível consultar o Bing. Tente novamente.';
    }
    return json(result);
  } catch(error) { return failure(error); }
}
export async function bingPOST(request:Request) {
  try {
    const data=await body(request),ctx=await access(request,true);
    if(data.action==='connect') {
      const config=await bingConfig(ctx.client),state=randomBytes(32).toString('hex'),hash=bingStateHash(state);
      const ensure=await ctx.client.from('bing_connections').upsert({organization_id:ctx.organizationId},{onConflict:'organization_id',ignoreDuplicates:true});
      if(ensure.error) throw new BingError('Não foi possível iniciar a conexão Bing.',503);
      const attempt=await ctx.client.from('bing_oauth_attempts').insert({state_hash:hash,organization_id:ctx.organizationId,actor_id:ctx.workspace.user.id,shell:ctx.shell,expires_at:new Date(Date.now()+600000).toISOString()});
      if(attempt.error) throw new BingError('Não foi possível iniciar a autorização Bing.',503);
      const pending=await ctx.client.from('bing_connections').update({pending_state_hash:hash}).eq('organization_id',ctx.organizationId);
      if(pending.error) throw new BingError('Não foi possível preparar a conexão Bing.',503);
      const response=json({url:bingAuthorizeUrl(config,state)});
      response.cookies.set(BING_COOKIE,state,cookieOptions);
      return response;
    }
    const row=await bingConnection(ctx.client,ctx.organizationId);
    if(!row) throw new BingError('Conecte o Bing desta empresa.');
    if(data.action==='disconnect') {
      const saved=await ctx.client.from('bing_connections').update({status:'disconnected',encrypted_tokens:null,expires_at:null,site_url:null,pending_state_hash:null,refresh_lease:null,refresh_until:null,revision:randomUUID(),updated_at:new Date().toISOString()}).eq('organization_id',ctx.organizationId).eq('revision',row.revision).select('organization_id').maybeSingle();
      if(saved.error||!saved.data) throw new BingError('A conexão mudou. Atualize a página.',409);
      await bingAudit(ctx.client,ctx.organizationId,ctx.workspace.user.id,'disconnected');
      return json({disconnected:true});
    }
    if(data.action==='select') {
      if(typeof data.site!=='string') throw new BingError('Escolha um site.');
      const {token,connection}=await bingToken(ctx.client,ctx.organizationId),sites=await bingSites(token);
      if(!sites.some(s=>s.url===data.site&&s.verified)) throw new BingError('Site fora da conexão Bing desta empresa ou ainda não verificado.',403);
      const saved=await ctx.client.from('bing_connections').update({site_url:data.site,revision:randomUUID(),updated_at:new Date().toISOString()}).eq('organization_id',ctx.organizationId).eq('revision',connection.revision).eq('status','connected').select('organization_id').maybeSingle();
      if(saved.error||!saved.data) throw new BingError('A conexão mudou. Atualize a página.',409);
      await bingAudit(ctx.client,ctx.organizationId,ctx.workspace.user.id,'site-selected');
      return json({site:data.site});
    }
    throw new BingError('Ação inválida.',400);
  } catch(error) { return failure(error); }
}
export async function bingCallback(request:NextRequest) {
  let shell:'admin'|'client'='client',outcome='failed',stage='state';
  try {
    const state=request.nextUrl.searchParams.get('state');
    if(!validBingState(state,request.cookies.get(BING_COOKIE)?.value)) throw new BingError('Autorização inválida.');
    stage='attempt';
    const client=createServiceClient(),hash=bingStateHash(state!);
    const pending=await client.from('bing_oauth_attempts').select('organization_id,actor_id,shell').eq('state_hash',hash).is('consumed_at',null).gt('expires_at',new Date().toISOString()).maybeSingle();
    if(pending.error||!pending.data) throw new BingError('Autorização expirada.');
    shell=pending.data.shell==='admin'?'admin':'client';
    stage='access';
    const ctx=await socialAccess(shell,pending.data.organization_id,true);
    if(ctx.workspace.user.id!==pending.data.actor_id) throw new BingError('Sessão diferente da autorização.');
    await assertOrganizationFeatureAccess({client:ctx.client,organizationId:ctx.organizationId,featureCode:'google_ads_analytics'});
    stage='consume';
    const consume=await client.from('bing_oauth_attempts').update({consumed_at:new Date().toISOString()}).eq('state_hash',hash).eq('actor_id',ctx.workspace.user.id).is('consumed_at',null).gt('expires_at',new Date().toISOString()).select('state_hash').maybeSingle();
    if(consume.error||!consume.data) throw new BingError('Autorização já utilizada.');
    const code=request.nextUrl.searchParams.get('code');
    if(request.nextUrl.searchParams.has('error')) {outcome='denied';throw new BingError('Autorização cancelada.');}
    if(!code||code.length>4096) throw new BingError('Código ausente.');
    stage='exchange';
    const tokens=await bingExchange(await bingConfig(client),{code});
    // A valid read proves the permission without selecting any customer's site automatically.
    stage='sites';await bingSites(tokens.accessToken);
    stage='save';
    const saved=await client.from('bing_connections').update({status:'connected',encrypted_tokens:encryptCredentialValue(JSON.stringify(tokens)),expires_at:tokens.expiresAt,site_url:null,pending_state_hash:null,refresh_lease:null,refresh_until:null,revision:randomUUID(),connected_by:ctx.workspace.user.id,connected_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('organization_id',ctx.organizationId).eq('pending_state_hash',hash).select('organization_id').maybeSingle();
    if(saved.error||!saved.data) throw new BingError('Autorização substituída ou cancelada.');
    await bingAudit(client,ctx.organizationId,ctx.workspace.user.id,'connected');outcome='connected';
  } catch(error) { if(outcome!=='denied') console.warn('bing_oauth_callback_failed', {stage,reason:error instanceof BingError?error.message:'internal'}); /* Only our fixed messages; never provider bodies/codes/tokens. */ }
  const url=new URL(shell==='admin'?'/admin/conexoes':'/dashboard/integracoes',new URL(BING_REDIRECT).origin);
  url.searchParams.set('bing',outcome);url.hash='bing';
  const response=NextResponse.redirect(url,303);response.headers.set('Cache-Control','private, no-store');response.headers.set('Referrer-Policy','no-referrer');response.cookies.set(BING_COOKIE,'',{...cookieOptions,maxAge:0});return response;
}
