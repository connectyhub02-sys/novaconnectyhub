import 'server-only';
import { randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { decryptCredentialValue, encryptCredentialValue } from '@/lib/security/credentials-crypto';
import { bingConfig, bingExchange, type BingTokens } from './api';
import { BingError } from './model';

export type BingConnection = { organization_id:string; status:string; encrypted_tokens:string|null; expires_at:string|null; site_url:string|null; revision:string; pending_state_hash:string|null; connected_at:string|null };
export async function bingConnection(client:SupabaseClient,org:string):Promise<BingConnection|null> {
  const result=await client.from('bing_connections').select('organization_id,status,encrypted_tokens,expires_at,site_url,revision,pending_state_hash,connected_at').eq('organization_id',org).maybeSingle();
  if(result.error) throw new BingError('Não foi possível consultar a conexão Bing.',503);
  return result.data;
}
export async function bingToken(client:SupabaseClient,org:string) {
  const row=await bingConnection(client,org);
  if(row?.status!=='connected'||!row.encrypted_tokens) throw new BingError('Conecte o Bing desta empresa.');
  let tokens:BingTokens;
  try { tokens=JSON.parse(decryptCredentialValue(row.encrypted_tokens)); } catch { throw new BingError('Reconecte o Bing desta empresa.'); }
  if(!tokens.accessToken||!tokens.refreshToken) throw new BingError('Reconecte o Bing desta empresa.');
  if(Date.parse(row.expires_at??'')>Date.now()+60000) return {token:tokens.accessToken,connection:row};
  const lease=randomUUID();
  const claim=await client.rpc('claim_bing_refresh',{p_organization_id:org,p_revision:row.revision,p_lease:lease});
  if(claim.error||claim.data!==true) throw new BingError('A conexão Bing está sendo atualizada. Tente novamente em instantes.',409);
  try {
    const refreshed=await bingExchange(await bingConfig(client),{refreshToken:tokens.refreshToken});
    const saved=await client.from('bing_connections').update({encrypted_tokens:encryptCredentialValue(JSON.stringify(refreshed)),expires_at:refreshed.expiresAt,refresh_lease:null,refresh_until:null,updated_at:new Date().toISOString()})
      .eq('organization_id',org).eq('revision',row.revision).eq('status','connected').eq('refresh_lease',lease).select('organization_id').maybeSingle();
    if(saved.error||!saved.data) throw new BingError('A conexão Bing mudou. Atualize a página.',409);
    return {token:refreshed.accessToken,connection:row};
  } finally {
    await client.from('bing_connections').update({refresh_lease:null,refresh_until:null}).eq('organization_id',org).eq('revision',row.revision).eq('refresh_lease',lease);
  }
}
export async function bingAudit(client:SupabaseClient,org:string,actor:string,action:string) {
  // Audit metadata contains no tokens, authorization codes, or site verification secrets.
  await client.from('maintenance_audit_logs').insert({actor_id:actor,event_type:`bing.${action}`,target_table:'bing_connections',target_id:org,metadata:{organization_id:org}});
}
