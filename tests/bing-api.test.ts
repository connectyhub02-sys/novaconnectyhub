import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only',()=>({}));
import { bingDate,bingRange,dimensionRows,trafficPoints } from '@/lib/bing/model';
import { bingAuthorizeUrl,bingExchange,bingReport,bingSites } from '@/lib/bing/api';
const config={clientId:'id',clientSecret:'secret',redirectUri:'https://www.connectyhub.com.br/api/dashboard/integrations/bing/callback'};
beforeEach(()=>vi.unstubAllGlobals());
describe('Bing protocol and reports',()=>{
 it('requests read only and carries state without the secret',()=>{const u=new URL(bingAuthorizeUrl(config,'nonce'));expect(u.searchParams.get('scope')).toBe('webmaster.read');expect(u.searchParams.get('state')).toBe('nonce');expect(u.toString()).not.toContain('secret');});
 it('refreshes using form encoding and preserves refresh token when not rotated',async()=>{
  const f=vi.fn<typeof fetch>(async()=>Response.json({access_token:'access',expires_in:3600}));vi.stubGlobal('fetch',f);
  const token=await bingExchange(config,{refreshToken:'refresh'});expect(token.refreshToken).toBe('refresh');
  const init=f.mock.calls[0][1] as RequestInit;expect((init.body as URLSearchParams).get('grant_type')).toBe('refresh_token');expect(init.redirect).toBe('error');
 });
 it('does not expose provider errors containing tokens',async()=>{vi.stubGlobal('fetch',async()=>Response.json({error:'private-secret'},{status:400}));await expect(bingExchange(config,{code:'code'})).rejects.toThrow('expirou ou foi recusada');});
 it('accepts documented tokens without depending on an undocumented scope echo',async()=>{
  for(const scope of [undefined,'','provider-specific']) {
   vi.stubGlobal('fetch',async()=>Response.json({access_token:'access',refresh_token:'refresh',expires_in:3600,token_type:'bearer',scope}));
   expect(await bingExchange(config,{code:'code'})).toMatchObject({accessToken:'access',refreshToken:'refresh'});
  }
  expect(new URL(bingAuthorizeUrl(config,'nonce')).searchParams.get('scope')).toBe('webmaster.read');
 });
 it('lists sites without exposing verification secrets',async()=>{const f=vi.fn<typeof fetch>(async()=>Response.json({d:[{Url:'https://client.test/',IsVerified:true,AuthenticationCode:'private'}]}));vi.stubGlobal('fetch',f);expect(await bingSites('access')).toEqual([{url:'https://client.test/',verified:true}]);const init=f.mock.calls[0][1] as RequestInit;expect(init.headers).toMatchObject({Authorization:'Bearer access'});});
 it('rejects malformed upstream envelopes rather than showing a false empty account',async()=>{vi.stubGlobal('fetch',async()=>Response.json({oops:[]}));await expect(bingSites('token')).rejects.toThrow('inválido');});
 it('keeps unavailable totals null while allowing partial reports',async()=>{
  vi.stubGlobal('fetch',async(url:URL)=>String(url).includes('GetRank')?new Response('',{status:503}):Response.json({d:[]}));
  const report=await bingReport('token','https://site.test',{from:'2026-11-01',to:'2026-11-29'});expect(report.clicks).toBeNull();expect(report.warnings).toHaveLength(1);
 });
 it('parses Microsoft dates and filters the chosen period without filling missing days',()=>{
  expect(bingDate('/Date(1793491200000-0700)/')).toBe('2026-11-01');expect(bingDate('invalid')).toBeNull();
  expect(trafficPoints([{Date:'2026-11-01',Clicks:0,Impressions:15},{Date:'2026-10-01',Clicks:4,Impressions:80}],{from:'2026-11-01',to:'2026-11-29'})).toEqual([{date:'2026-11-01',clicks:0,impressions:15}]);
 });
 it('weights position by impressions and excludes missing metrics',()=>{
  expect(dimensionRows([{Date:'2026-11-01',Query:'a',Clicks:1,Impressions:10,AvgImpressionPosition:2},{Date:'2026-11-02',Query:'a',Clicks:0,Impressions:30,AvgImpressionPosition:6},{Date:'2026-11-02',Query:'b',Impressions:2}],{from:'2026-11-01',to:'2026-11-29'})).toEqual([{label:'a',clicks:1,impressions:40,position:5}]);
 });
 it('limits supported periods',()=>{expect(bingRange('7',new Date('2026-11-29T10:00:00Z'))).toEqual({from:'2026-11-23',to:'2026-11-29'});expect(bingRange('500',new Date('2026-11-29T10:00:00Z')).from).toBe('2026-11-02');});
});
