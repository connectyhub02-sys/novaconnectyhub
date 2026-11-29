import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { BingError, bingRows, trafficPoints, dimensionRows, type BingReport, type BingSite } from './model';

export const BING_REDIRECT = 'https://www.connectyhub.com.br/api/dashboard/integrations/bing/callback';
export const BING_SCOPE = 'webmaster.read';
export type BingConfig = {clientId:string;clientSecret:string;redirectUri:string};
export type BingTokens = {accessToken:string;refreshToken:string;expiresAt:string};
export async function bingConfig(client:SupabaseClient):Promise<BingConfig> {
  const names=['BING_CLIENT_ID','BING_CLIENT_SECRET'];
  const result=await client.from('integration_credentials').select('env_name,encrypted_value').eq('scope','platform').is('organization_id',null).eq('integration_id','bing-webmaster').in('env_name',names).order('updated_at',{ascending:false});
  if(result.error) throw new BingError('Não foi possível consultar a configuração do Bing.',503);
  const values=new Map<string,string>();
  for(const row of result.data??[]) if(!values.has(row.env_name)) values.set(row.env_name,decryptCredentialValue(row.encrypted_value));
  const clientId=values.get('BING_CLIENT_ID')||process.env.BING_CLIENT_ID;
  const clientSecret=values.get('BING_CLIENT_SECRET')||process.env.BING_CLIENT_SECRET;
  if(!clientId||!clientSecret) throw new BingError('A conexão Bing está aguardando configuração do aplicativo.',503);
  return {clientId,clientSecret,redirectUri:BING_REDIRECT};
}
export function bingAuthorizeUrl(config:BingConfig,state:string) {
  const url=new URL('https://www.bing.com/webmasters/oauth/authorize');
  url.search=new URLSearchParams({response_type:'code',client_id:config.clientId,redirect_uri:config.redirectUri,scope:BING_SCOPE,state}).toString();
  return url.toString();
}
export async function bingExchange(config:BingConfig,input:{code:string}|{refreshToken:string}):Promise<BingTokens> {
  const refreshing='refreshToken' in input;
  const body=new URLSearchParams({client_id:config.clientId,client_secret:config.clientSecret,redirect_uri:config.redirectUri,
    ...(refreshing?{grant_type:'refresh_token',refresh_token:input.refreshToken}:{grant_type:'authorization_code',code:input.code})});
  const response=await fetch('https://www.bing.com/webmasters/oauth/token',{method:'POST',body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  const data=await response.json().catch(()=>null);
  // Only schema/status metadata, never token values or provider descriptions.
  if(!response.ok||typeof data?.access_token!=='string'||(!refreshing&&!data?.refresh_token)||!Number(data?.expires_in)) console.warn('bing_token_response_shape',{status:response.status,grant:refreshing?'refresh':'code',keys:data&&typeof data==='object'?Object.keys(data).filter(k=>/^[a-z_]+$/.test(k)):[],errorCode:typeof data?.error==='string'&&/^[a-z_]+$/.test(data.error)?data.error:undefined});
  if(!response.ok||typeof data?.access_token!=='string') throw new BingError(response.status===400||response.status===401?'A autorização Bing expirou ou foi recusada. Reconecte esta empresa.':'O Bing não respondeu à renovação. Tente novamente.',response.status===400||response.status===401?422:502);
  const refreshToken=typeof data.refresh_token==='string'?data.refresh_token:refreshing?input.refreshToken:'';
  const expires=Number(data.expires_in);
  if(!refreshToken||!Number.isFinite(expires)||expires<=0) throw new BingError('O Bing retornou uma autorização incompleta. Reconecte.',502);
  // Bing documents access_token/expires_in/refresh_token/token_type, but not a
  // scope echo in this response. Request only webmaster.read; the callback
  // verifies GetUserSites before saving, and the API adapter allows only reads.
  return {accessToken:data.access_token,refreshToken,expiresAt:new Date(Date.now()+expires*1000).toISOString()};
}
export async function bingRead(token:string,method:'GetUserSites'|'GetRankAndTrafficStats'|'GetQueryStats'|'GetPageStats',site?:string) {
  const url=new URL(`https://www.bing.com/webmaster/api.svc/json/${method}`);
  if(site) url.searchParams.set('siteUrl',site);
  const response=await fetch(url,{headers:{Authorization:`Bearer ${token}`,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  const data=await response.json().catch(()=>null);
  if(!response.ok || data?.ErrorCode || data?.d?.ErrorCode) throw new BingError(response.status===401||response.status===403?'O Bing recusou o acesso. Confira a autorização e o site desta empresa.':response.status===429?'Limite de consultas do Bing atingido. Tente mais tarde.':'Não foi possível consultar este relatório no Bing.',response.status===429?429:502);
  return bingRows(data);
}
export async function bingSites(token:string):Promise<BingSite[]> {
  const rows=await bingRead(token,'GetUserSites');
  return rows.filter(r=>typeof r.Url==='string'&&/^https?:\/\//.test(r.Url)).map(r=>({url:r.Url as string,verified:r.IsVerified===true}));
}
export async function bingReport(token:string,site:string,range:{from:string;to:string}):Promise<BingReport> {
  const results=await Promise.allSettled([bingRead(token,'GetRankAndTrafficStats',site),bingRead(token,'GetQueryStats',site),bingRead(token,'GetPageStats',site)]);
  if(results.every(r=>r.status==='rejected')) throw new BingError('O Bing não disponibilizou os relatórios deste site. Confira o acesso ou tente novamente.',502);
  const daily=results[0].status==='fulfilled'?trafficPoints(results[0].value,range):[];
  const clicks=daily.length?daily.reduce((n,r)=>n+r.clicks,0):null,impressions=daily.length?daily.reduce((n,r)=>n+r.impressions,0):null;
  return {...range,generatedAt:new Date().toISOString(),daily,clicks,impressions,ctr:impressions?100*(clicks??0)/impressions:impressions===0?0:null,
    queries:results[1].status==='fulfilled'?dimensionRows(results[1].value,range):[],pages:results[2].status==='fulfilled'?dimensionRows(results[2].value,range):[],
    warnings:results.flatMap((r,i)=>r.status==='rejected'?[`${['Evolução diária','Consultas','Páginas'][i]} indisponível no Bing.`]:[])};
}
