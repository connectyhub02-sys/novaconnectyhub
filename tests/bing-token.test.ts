import { beforeEach,expect,it,vi } from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/security/credentials-crypto',()=>({decryptCredentialValue:(v:string)=>v,encryptCredentialValue:()=> 'encrypted-new'}));
const m=vi.hoisted(()=>({exchange:vi.fn(),config:vi.fn()}));
vi.mock('@/lib/bing/api',()=>({bingExchange:m.exchange,bingConfig:m.config}));
import { bingToken } from '@/lib/bing/storage';
let row:Record<string,unknown>,claim:boolean,save:boolean,filters:unknown[][];
function client(){const q={select:()=>q,eq:(...args:unknown[])=>{filters.push(args);return q;},maybeSingle:async()=>({data:row,error:null}),update:()=>({eq:(...args:unknown[])=>{filters.push(args);return update;}})};const update={eq:(...args:unknown[])=>{filters.push(args);return update;},select:()=>update,maybeSingle:async()=>({data:save?{organization_id:'org'}:null,error:null}),then:(fn:(v:unknown)=>unknown)=>Promise.resolve({error:null}).then(fn)};return {from:()=>q,rpc:vi.fn(async()=>({data:claim,error:null}))};}
beforeEach(()=>{vi.clearAllMocks();claim=true;save=true;filters=[];row={organization_id:'org',status:'connected',encrypted_tokens:JSON.stringify({accessToken:'old',refreshToken:'refresh'}),expires_at:'2020-01-01',revision:'version'};m.exchange.mockResolvedValue({accessToken:'new',refreshToken:'rotated',expiresAt:'2027-01-01'});m.config.mockResolvedValue({});});
it('uses only the requested organization encrypted grant',async()=>{row.expires_at='2099-01-01';const result=await bingToken(client() as never,'org');expect(result.token).toBe('old');expect(filters).toContainEqual(['organization_id','org']);expect(m.exchange).not.toHaveBeenCalled();});
it('does not use a disconnected token or a platform fallback',async()=>{row.status='disconnected';await expect(bingToken(client() as never,'org')).rejects.toThrow('Conecte');expect(m.exchange).not.toHaveBeenCalled();});
it('does not refresh when another worker has the lease',async()=>{claim=false;await expect(bingToken(client() as never,'org')).rejects.toThrow('atualizada');expect(m.exchange).not.toHaveBeenCalled();});
it('renews behind a lease and persists with organization plus revision',async()=>{const c=client();expect((await bingToken(c as never,'org')).token).toBe('new');expect(c.rpc).toHaveBeenCalledWith('claim_bing_refresh',expect.objectContaining({p_organization_id:'org',p_revision:'version'}));expect(filters).toContainEqual(['revision','version']);expect(filters).toContainEqual(['status','connected']);});
it('does not return a refreshed token when disconnected during the request',async()=>{save=false;await expect(bingToken(client() as never,'org')).rejects.toThrow('mudou');});
