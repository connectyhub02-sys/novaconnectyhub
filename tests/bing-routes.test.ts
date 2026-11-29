import { beforeEach,expect,it,vi } from 'vitest';
import { NextRequest } from 'next/server';
vi.mock('server-only',()=>({}));
const m=vi.hoisted(()=>({access:vi.fn(),feature:vi.fn(),config:vi.fn(),exchange:vi.fn(),sites:vi.fn(),report:vi.fn(),connection:vi.fn(),token:vi.fn(),audit:vi.fn(),client:{from:vi.fn()}}));
vi.mock('@/lib/social/access',()=>({socialAccess:m.access}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>m.client}));
vi.mock('@/lib/billing/access-control',()=>({assertOrganizationFeatureAccess:m.feature}));
vi.mock('@/lib/security/credentials-crypto',()=>({encryptCredentialValue:()=> 'encrypted'}));
vi.mock('@/lib/bing/api',()=>({BING_REDIRECT:'https://www.connectyhub.com.br/api/dashboard/integrations/bing/callback',bingConfig:m.config,bingExchange:m.exchange,bingSites:m.sites,bingReport:m.report,bingAuthorizeUrl:()=> 'https://www.bing.com/webmasters/oauth/authorize'}));
vi.mock('@/lib/bing/storage',()=>({bingConnection:m.connection,bingToken:m.token,bingAudit:m.audit}));
import { bingGET,bingPOST,bingCallback,bingStateHash,BING_COOKIE } from '@/lib/bing/routes';
import { BingError } from '@/lib/bing/model';
const state='a'.repeat(64),origin='https://www.connectyhub.com.br';
let consumed=false,actor='user',org='org',expired=false,saved:unknown,filters:Record<string,unknown>[],pendingHash=bingStateHash(state);
function query(table:string){
 const conditions:Record<string,unknown>={};let update:Record<string,unknown>|null=null;
 const result=()=>{filters.push({...conditions,table});if(table==='bing_oauth_attempts'){
  if(consumed||expired)return {data:null,error:null};
  if(update){consumed=true;return {data:{state_hash:state},error:null};}
  return {data:{organization_id:org,actor_id:actor,shell:'client'},error:null};
 }
 if(table==='bing_connections'){if(conditions.pending_state_hash&&conditions.pending_state_hash!==pendingHash)return {data:null,error:null};saved=update;return {data:{organization_id:'org'},error:null};}
 return {data:null,error:null};};
 const q={select:()=>q,insert:()=>q,upsert:()=>q,update:(v:Record<string,unknown>)=>{update=v;return q;},eq:(k:string,v:unknown)=>{conditions[k]=v;return q;},is:(k:string,v:unknown)=>{conditions[k]=v;return q;},gt:()=>q,maybeSingle:async()=>result(),then:(fn:(v:unknown)=>unknown)=>Promise.resolve(result()).then(fn)};return q;
}
beforeEach(()=>{
 vi.clearAllMocks();process.env.NEXT_PUBLIC_APP_URL=origin;
 consumed=false;actor='user';org='org';expired=false;saved=null;filters=[];pendingHash=bingStateHash(state);
 m.client.from.mockImplementation(query);
 m.access.mockImplementation(async(shell,requested,write)=>{if(requested&&requested!=='org')throw new BingError('wrong org',403);return {client:m.client,organizationId:'org',company:{name:'Client'},workspace:{user:{id:'user'}},canManage:true,shell,write};});
 m.feature.mockResolvedValue({});m.config.mockResolvedValue({});m.connection.mockResolvedValue({organization_id:'org',status:'connected',site_url:'https://own.test',revision:'revision'});
 m.token.mockResolvedValue({token:'private',connection:{revision:'revision',site_url:'https://own.test'}});m.sites.mockResolvedValue([{url:'https://own.test',verified:true}]);m.report.mockResolvedValue({clicks:1});m.exchange.mockResolvedValue({accessToken:'private',refreshToken:'private-refresh',expiresAt:'2027-01-01'});
});
const callback=(cookie=state,extra='code=private-code')=>new NextRequest(`${origin}/api/dashboard/integrations/bing/callback?state=${state}&${extra}`,{headers:{cookie:`${BING_COOKIE}=${cookie}`}});
const post=(action:string,site?:string,headers:Record<string,string>={origin})=>new Request(`${origin}/api/dashboard/integrations/bing?companyId=org`,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({action,site})});
it('rejects foreign tenant before reading credentials',async()=>{expect((await bingGET(new Request(`${origin}/api/dashboard/integrations/bing?companyId=foreign`))).status).toBe(403);expect(m.token).not.toHaveBeenCalled();});
it('requires authentication',async()=>{m.access.mockRejectedValue(new BingError('auth',401));expect((await bingGET(new Request(origin))).status).toBe(401);expect(m.connection).not.toHaveBeenCalled();});
it('enforces feature access before provider calls',async()=>{m.feature.mockRejectedValue(new BingError('plan',403));expect((await bingGET(new Request(origin))).status).toBe(403);expect(m.token).not.toHaveBeenCalled();});
it('does not list other sites for members or accept a site override',async()=>{m.access.mockResolvedValue({client:m.client,organizationId:'org',company:{name:'Own'},canManage:false});const r=await bingGET(new Request(`${origin}?report=1&site=foreign`));expect(r.status).toBe(200);expect(m.sites).not.toHaveBeenCalled();expect(m.report).toHaveBeenCalledWith('private','https://own.test',expect.anything());expect(await r.text()).not.toContain('private');});
it('rejects missing or foreign Origin on writes',async()=>{expect((await bingPOST(post('disconnect',undefined,{}))).status).toBe(403);expect((await bingPOST(post('disconnect',undefined,{origin:'https://evil.test'}))).status).toBe(403);expect(saved).toBeNull();});
it('rejects an unverified or foreign site',async()=>{expect((await bingPOST(post('select','https://foreign.test'))).status).toBe(403);m.sites.mockResolvedValue([{url:'https://own.test',verified:false}]);expect((await bingPOST(post('select','https://own.test'))).status).toBe(403);expect(saved).toBeNull();});
it('saves site scoped to organization and grant revision',async()=>{expect((await bingPOST(post('select','https://own.test'))).status).toBe(200);expect(filters).toContainEqual(expect.objectContaining({organization_id:'org',revision:'revision',status:'connected'}));});
it('disconnect clears only this organization grant and pending flow',async()=>{expect((await bingPOST(post('disconnect'))).status).toBe(200);expect(saved).toMatchObject({encrypted_tokens:null,pending_state_hash:null,status:'disconnected'});expect(filters).toContainEqual(expect.objectContaining({organization_id:'org'}));});
it('requires matching browser cookie',async()=>{await bingCallback(callback('b'.repeat(64)));expect(m.exchange).not.toHaveBeenCalled();});
it.each(['actor','org','expired','consumed'])('rejects invalid callback context %s',async which=>{if(which==='actor')actor='other';if(which==='org')org='other';if(which==='expired')expired=true;if(which==='consumed')consumed=true;await bingCallback(callback());expect(m.exchange).not.toHaveBeenCalled();});
it('consumes the state once and never auto-selects a site',async()=>{const r=await bingCallback(callback());expect(r.headers.get('location')).toBe(`${origin}/dashboard/integracoes?bing=connected#bing`);expect(saved).toMatchObject({site_url:null,encrypted_tokens:'encrypted'});await bingCallback(callback());expect(m.exchange).toHaveBeenCalledTimes(1);expect(r.headers.get('referrer-policy')).toBe('no-referrer');});
it('preserves old grant if consent is denied',async()=>{const r=await bingCallback(callback(state,'error=access_denied'));expect(r.headers.get('location')).toContain('bing=denied');expect(saved).toBeNull();expect(m.exchange).not.toHaveBeenCalled();});
it('does not restore a grant after disconnect or a newer authorization',async()=>{pendingHash='newer';const r=await bingCallback(callback());expect(r.headers.get('location')).toContain('bing=failed');expect(saved).toBeNull();});
it('retains site selector when only the report is unavailable',async()=>{m.report.mockRejectedValue(new BingError('unavailable',502));const data=await (await bingGET(new Request(`${origin}?report=1`))).json();expect(data.sites).toHaveLength(1);expect(data.report).toBeNull();});
it('discards reports when grant changes during the request',async()=>{m.connection.mockResolvedValueOnce({status:'connected',site_url:'https://own.test'}).mockResolvedValueOnce({revision:'new'});const data=await(await bingGET(new Request(`${origin}?report=1`))).json();expect(data.report).toBeNull();expect(data.sites).toEqual([]);});
