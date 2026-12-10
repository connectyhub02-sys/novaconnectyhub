import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({loadConsultationCredentials:vi.fn(async()=>({APIBRASIL_BEARER_TOKEN:'vault-key'}))}));
import {getApiBrasilAccount} from '@/lib/intelligence/providers/apibrasil-account';
const fetcher=vi.fn();
beforeEach(()=>{vi.stubGlobal('fetch',fetcher);vi.clearAllMocks();});afterEach(()=>vi.unstubAllGlobals());
it('recognizes the real zero-balance 402 envelope without treating it as invalid credentials',async()=>{
 fetcher.mockResolvedValue(new Response('{"error":true,"balance":"0.000","message":"PRIVATE"}',{status:402}));
 expect(await getApiBrasilAccount('zero-key',true)).toEqual({balance:0,checkedAt:expect.any(String)});expect(fetcher.mock.calls[0][0]).toBe('https://gateway.apibrasil.io/api/v2/balance');
});
it('caches only sanitized account quota and separates credentials',async()=>{
 fetcher.mockImplementation(async()=>new Response('{"error":false,"balance":"10,500","token":"PRIVATE"}'));
 expect(await getApiBrasilAccount('key-a',true)).toEqual({balance:10.5,checkedAt:expect.any(String)});await getApiBrasilAccount('key-a');expect(fetcher).toHaveBeenCalledOnce();await getApiBrasilAccount('key-b');expect(fetcher).toHaveBeenCalledTimes(2);
});
it('never invents a zero balance from malformed or unauthorized responses',async()=>{
 for(const [body,status] of [['{"error":false}',200],['{"balance":"bad"}',200],['{"error":false,"balance":0}',401]] as const){fetcher.mockResolvedValueOnce(new Response(body,{status}));await expect(getApiBrasilAccount('invalid',true)).rejects.toThrow();}
});
