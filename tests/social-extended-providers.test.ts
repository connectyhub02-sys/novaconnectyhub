import {afterEach,describe,expect,it,vi} from 'vitest';
import * as crypto from 'node:crypto';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as policy from '../src/lib/social/policy';
import type {SocialConfig} from '../src/lib/social/providers';
import type {ExtendedProgress} from '../src/lib/social/extended-publishing';
const config:SocialConfig={provider:'x',clientId:'client',clientSecret:'secret',redirectUri:'https://example.com/api/dashboard/social/x/callback'};
afterEach(()=>vi.unstubAllEnvs());
function provider(responses:unknown[]=[]) {
  const fetch=vi.fn(async()=>{const value=responses.shift()??{};return value instanceof Response?value:Response.json(value);});
  const mod=serverModuleHarness<typeof import('../src/lib/social/extended-providers')>('src/lib/social/extended-providers.ts',{'./policy':policy,'node:crypto':crypto},[],{fetch,URLSearchParams});
  return {mod,fetch};
}
describe('new social authorizations',()=>{
  it('binds X PKCE to secret state and excludes client secrets from authorization URLs',()=>{
    vi.stubEnv('CREDENTIAL_ENCRYPTION_KEY','test-encryption-key');
    const {mod}=provider(),a=new URL(mod.extendedAuthorizationUrl(config,'state-a',false)),b=new URL(mod.extendedAuthorizationUrl(config,'state-b',false));
    expect(a.searchParams.get('code_challenge_method')).toBe('S256');
    expect(a.searchParams.get('code_challenge')).not.toBe(b.searchParams.get('code_challenge'));
    expect(a.href).not.toContain('secret');
    expect(a.href).not.toContain(mod.socialPkceVerifier('state-a'));
    expect(a.searchParams.get('scope')).toContain('media.write');
  });
  it('rejects an incomplete X grant and missing offline renewal',async()=>{
    vi.stubEnv('CREDENTIAL_ENCRYPTION_KEY','test-key');
    const {mod}=provider([{access_token:'private',expires_in:7200,scope:'tweet.read'}]);
    await expect(mod.exchangeExtendedTokens(config,'code',undefined,'state')).rejects.toThrow('incompleta');
  });
  it('uses granted Threads permissions rather than assuming the requested scopes',async()=>{
    const {mod}=provider([{access_token:'short',user_id:'1'},{access_token:'long',expires_in:500000},{data:{is_valid:true,user_id:'1',scopes:['threads_basic']}}]);
    await expect(mod.exchangeExtendedTokens({...config,provider:'threads'},'code')).rejects.toThrow('Autorize');
  });
  it('preserves the full numeric Threads user ID through exchange and verification',async()=>{
    const id='17841405793187219';
    const {mod}=provider([new Response('{"access_token":"short","user_id":17841405793187219}'),{access_token:'long',expires_in:500000},{data:{is_valid:true,user_id:id,scopes:['threads_basic','threads_content_publish','threads_manage_insights']}}]);
    expect((await mod.exchangeExtendedTokens({...config,provider:'threads'},'code')).subject).toBe(id);
  });
  it('does not accept a different Threads user after preserving numeric precision',async()=>{
    const {mod}=provider([new Response('{"access_token":"short","user_id":17841405793187219}'),{access_token:'long',expires_in:500000},{data:{is_valid:true,user_id:'17841405793187220',scopes:['threads_basic','threads_content_publish']}}]);
    await expect(mod.exchangeExtendedTokens({...config,provider:'threads'},'code')).rejects.toThrow('inválido');
  });
  it('reports provider failures without including tokens or provider messages',async()=>{
    const {mod}=provider([new Response(JSON.stringify({error:{code:190,message:'secret-token'}}),{status:400})]);
    const error=await mod.extendedJson('https://graph.threads.com/v1.0/debug_token?input_token=secret-token').catch(e=>e);
    expect(error).toMatchObject({httpStatus:400,providerCode:190,operation:'token_debug'});
    expect(error.message).not.toContain('secret-token');
  });
  it('gates X cost separately from OAuth readiness and scopes pilots by exact organization',()=>{
    const mod=serverModuleHarness<typeof import('../src/lib/social/provider-availability')>('src/lib/social/provider-availability.ts');
    vi.stubEnv('X_OAUTH_ENABLED','true');vi.stubEnv('X_API_CONSUMPTION_ENABLED','false');
    expect(mod.socialProviderAvailability('x','org').enabled).toBe(false);
    vi.stubEnv('THREADS_OAUTH_ORGANIZATIONS','one-org');vi.stubEnv('THREADS_OAUTH_ENABLED','false');
    expect(mod.socialProviderAvailability('threads','one-org').enabled).toBe(true);
    expect(mod.socialProviderAvailability('threads','org').enabled).toBe(false);
  });
  it('never funds customer X requests even with global enablement or a customer pilot',()=>{
    const mod=serverModuleHarness<typeof import('../src/lib/social/provider-availability')>('src/lib/social/provider-availability.ts');
    vi.stubEnv('X_ADMIN_ORGANIZATION_ID','internal');
    vi.stubEnv('X_OAUTH_ENABLED','true');vi.stubEnv('X_OAUTH_ORGANIZATIONS','customer');vi.stubEnv('X_API_CONSUMPTION_ENABLED','true');
    expect(mod.socialProviderAvailability('x','customer').enabled).toBe(false);
    expect(mod.socialProviderAvailability('x','internal').enabled).toBe(true);
    vi.stubEnv('X_API_CONSUMPTION_ENABLED','false');
    expect(mod.socialProviderAvailability('x','internal').enabled).toBe(false);
    vi.stubEnv('X_API_CONSUMPTION_ENABLED','true');vi.stubEnv('X_ADMIN_ORGANIZATION_ID','');
    expect(mod.socialProviderAvailability('x','internal').enabled).toBe(false);
  });
  it('keeps unapproved TikTok customer access closed while preserving the authorized pilot',()=>{
    const mod=serverModuleHarness<typeof import('../src/lib/social/provider-availability')>('src/lib/social/provider-availability.ts');
    vi.stubEnv('TIKTOK_OAUTH_ENABLED','false');vi.stubEnv('TIKTOK_OAUTH_ORGANIZATIONS','internal');
    expect(mod.socialProviderAvailability('tiktok','customer').enabled).toBe(false);
    expect(mod.socialProviderAvailability('tiktok','internal').enabled).toBe(true);
    expect(mod.socialProviderAvailability('youtube','customer').enabled).toBe(true);
  });
  it('shows pending customer networks while reserving X for the admin shell',()=>{
    expect(policy.socialProviders.filter(p=>policy.socialNetworkVisible(p,'client'))).toEqual(['youtube','tiktok','threads','linkedin']);
    expect(policy.socialNetworkVisible('x','admin')).toBe(true);
  });
});
describe('publication recovery',()=>{
  class PublishError extends Error {}
  const media={url:'https://media.example/video.mp4',size:20} as never;
  function publisher(responses:Response[]=[]) {
    const fetch=vi.fn(async()=>responses.shift()??Response.json({}));
    const mod=serverModuleHarness<typeof import('../src/lib/social/extended-publishing')>('src/lib/social/extended-publishing.ts',{'./publishers':{PublishError},'./media':{socialVideoRange:async()=>Buffer.from('media'),photoBytes:async()=>Buffer.from('photo')},'./extended-providers':{linkedinHeaders:()=>({})}},[],{fetch,URLSearchParams,Uint8Array});
    return {mod,fetch};
  }
  it('never retries the final post after an ambiguous sending phase',async()=>{
    for(const network of ['threads','x','linkedin'] as const){
      const {mod,fetch}=publisher();
      await expect(mod.advanceExtendedDelivery({provider:network,token:'private',accountId:'1',caption:'test',title:'test',media,progress:{phase:'sending',mediaId:'1'},save:async()=>{}})).rejects.toThrow('incerto');
      expect(fetch).not.toHaveBeenCalled();
    }
  });
  it('persists the Threads receipt before a permalink read can fail',async()=>{
    const {mod,fetch}=publisher([Response.json({status:'FINISHED'}),Response.json({id:'123'}),new Response('',{status:503})]);
    const progress:ExtendedProgress={mediaId:'container',phase:'processing'},save=vi.fn(async()=>{});
    const input={provider:'threads' as const,token:'private',accountId:'1',caption:'test',title:'test',media,progress,save};
    await expect(mod.advanceExtendedDelivery(input)).rejects.toThrow();
    expect(progress.postId).toBe('123');
    const calls=fetch.mock.calls.length;
    expect((await mod.advanceExtendedDelivery(input)).id).toBe('123');
    expect(fetch.mock.calls).toHaveLength(calls);
  });
  const photos=['https://s/0.jpg','https://s/1.jpg'],photo={token:'private',caption:'Legenda',title:'Título',media:null,photos,save:async()=>{}};
  const sent=(fetch:ReturnType<typeof vi.fn>,i:number)=>JSON.parse(String((fetch.mock.calls[i] as unknown as [string,{body:string}])[1].body));
  it('posts a carousel to X in order and resumes without sending a photo twice',async()=>{
    const {mod,fetch}=publisher([Response.json({data:{id:'11'}}),new Response('{}',{status:429})]),progress:ExtendedProgress={},input={...photo,provider:'x' as const,accountId:'1',progress};
    await expect(mod.advanceExtendedDelivery(input)).rejects.toThrow('429'); expect(progress.photoIds).toEqual(['11']);
    fetch.mockImplementationOnce(async()=>Response.json({data:{id:'22'}})).mockImplementationOnce(async()=>Response.json({data:{id:'99'}}));
    expect(await mod.advanceExtendedDelivery(input)).toMatchObject({done:true,id:'99'}); expect(fetch).toHaveBeenCalledTimes(4);
    expect(sent(fetch,2)).toMatchObject({media_category:'tweet_image'}); expect(sent(fetch,3)).toEqual({text:'Legenda',media:{media_ids:['11','22']}});
  });
  it('waits for each Threads photo before joining them in one carousel',async()=>{
    const {mod,fetch}=publisher([Response.json({id:'a'}),Response.json({id:'b'}),Response.json({status:'IN_PROGRESS'}),Response.json({status:'FINISHED'}),Response.json({status:'FINISHED'}),Response.json({id:'car'}),Response.json({status:'FINISHED'}),Response.json({id:'post'}),new Response('',{status:503})]),progress:ExtendedProgress={},input={...photo,provider:'threads' as const,accountId:'1',progress};
    expect((await mod.advanceExtendedDelivery(input)).done).toBe(false); expect((await mod.advanceExtendedDelivery(input)).done).toBe(false);
    expect(sent(fetch,0)).toEqual({media_type:'IMAGE',image_url:photos[0],is_carousel_item:true}); expect(sent(fetch,5)).toEqual({media_type:'CAROUSEL',children:'a,b',text:'Legenda'});
    expect(await mod.advanceExtendedDelivery(input)).toEqual({done:true,id:'post',url:null});
  });
  it('sends every photo to the LinkedIn Page as one post',async()=>{
    const start=(n:number)=>Response.json({value:{image:`urn:li:image:${n}`,uploadUrl:`https://www.linkedin.com/dms-uploads/${n}`}}),ok=()=>new Response(null,{status:201});
    const {mod,fetch}=publisher([start(1),ok(),start(2),ok(),Response.json({status:'AVAILABLE'}),Response.json({status:'AVAILABLE'}),new Response('{}',{status:201,headers:{'x-restli-id':'urn:li:share:7'}})]),progress:ExtendedProgress={},input={...photo,provider:'linkedin' as const,accountId:'urn:li:organization:5',progress};
    expect((await mod.advanceExtendedDelivery(input)).done).toBe(false);
    expect(await mod.advanceExtendedDelivery(input)).toMatchObject({done:true,id:'urn:li:share:7'});
    expect(sent(fetch,6).content).toEqual({multiImage:{images:[{id:'urn:li:image:1',altText:'Título'},{id:'urn:li:image:2',altText:'Título'}]}});
  });
  it('rejects signed upload redirects outside the observed LinkedIn endpoint',()=>{
    const {mod}=publisher();
    expect(()=>mod.linkedinUploadUrl('http://127.0.0.1/dms-uploads/x')).toThrow();
    expect(()=>mod.linkedinUploadUrl('https://linkedin.com.evil.example/dms-uploads/x')).toThrow();
    expect(mod.linkedinUploadUrl('https://www.linkedin.com/dms-uploads/x?sig=value')).toContain('/dms-uploads/');
  });
});
