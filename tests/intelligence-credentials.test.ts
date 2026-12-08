import {it,expect,vi,afterEach} from 'vitest';
vi.mock('server-only',()=>({}));
import {loadConsultationCredentials} from '@/lib/intelligence/providers/credentials';
import {encryptCredentialValue} from '@/lib/security/credentials-crypto';
function client(data:unknown[],error:unknown=null){const chain={select:vi.fn(()=>chain),eq:vi.fn(()=>chain),is:vi.fn(()=>chain),in:vi.fn(()=>chain),order:vi.fn(async()=>({data,error}))};return {chain,from:vi.fn(()=>chain)};}
afterEach(()=>vi.unstubAllEnvs());
it('reads only platform credentials and prefers encrypted vault values to environment',async()=>{
 vi.stubEnv('CREDENTIAL_ENCRYPTION_KEY','test-only');vi.stubEnv('SERPAPI_API_KEY','environment-test');const c=client([{env_name:'SERPAPI_API_KEY',encrypted_value:encryptCredentialValue('vault-test')}]);
 expect((await loadConsultationCredentials('serpapi',c as never)).SERPAPI_API_KEY).toBe('vault-test');expect(c.chain.eq).toHaveBeenCalledWith('scope','platform');expect(c.chain.eq).toHaveBeenCalledWith('integration_id','serpapi');expect(c.chain.is).toHaveBeenCalledWith('organization_id',null);
});
it('fails closed for unreadable stored credentials rather than using masked preview or environment',async()=>{vi.stubEnv('SERPAPI_API_KEY','environment-test');const c=client([{env_name:'SERPAPI_API_KEY',encrypted_value:'invalid',value_preview:'masked'}]);await expect(loadConsultationCredentials('serpapi',c as never)).rejects.toThrow('DECRYPT_FAILED');});
it('uses environment only when no stored key exists',async()=>{vi.stubEnv('SERPAPI_API_KEY','environment-test');expect((await loadConsultationCredentials('serpapi',client([]) as never)).SERPAPI_API_KEY).toBe('environment-test');});
it('fails closed on database error',async()=>{await expect(loadConsultationCredentials('serpapi',client([],{message:'error'}) as never)).rejects.toThrow('STORE_UNAVAILABLE');});
