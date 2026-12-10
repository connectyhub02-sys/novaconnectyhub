import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {callApiBrasilHttp,ApiBrasilRejectedError} from '@/lib/intelligence/providers/apibrasil-http';
const fetcher=vi.fn(),dispatch=vi.fn(),id='12345678-1234-1234-1234-123456789012';
const request={path:'/consulta/cep/credits',payload:{tipo:'cep',cep:'01001000',homolog:false}};
beforeEach(()=>{vi.stubGlobal('fetch',fetcher);vi.clearAllMocks();});
afterEach(()=>vi.unstubAllGlobals());
it('uses a fixed HTTPS destination and the persisted request ID without retry',async()=>{
 fetcher.mockResolvedValue(new Response(JSON.stringify({error:false,tax:0.04,data:{cep:{cep:'01001000'}}})));
 await callApiBrasilHttp(request,'test-token',id,dispatch);
 expect(fetcher).toHaveBeenCalledExactlyOnceWith('https://gateway.apibrasil.io/api/v2/consulta/cep/credits',expect.objectContaining({method:'POST',redirect:'error',headers:expect.objectContaining({'Idempotency-Key':id,Authorization:'Bearer test-token'}),body:JSON.stringify(request.payload)}));expect(dispatch).toHaveBeenCalledOnce();
});
it('rejects foreign destinations and missing idempotency before dispatch',async()=>{
 await expect(callApiBrasilHttp({...request,path:'https://evil.test'},'key',id,dispatch)).rejects.toThrow('NOT_IMPLEMENTED');
 await expect(callApiBrasilHttp(request,'key','',dispatch)).rejects.toThrow('IDEMPOTENCY');expect(dispatch).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();
});
it('releases only definitive unbilled rejections and never leaks supplier payload',async()=>{
 fetcher.mockResolvedValue(new Response(JSON.stringify({error:true,tax:'0,000',message:'SECRET ACCOUNT DATA'}),{status:402}));
 const error=await callApiBrasilHttp(request,'key',id,dispatch).catch(e=>e);
 expect(error).toBeInstanceOf(ApiBrasilRejectedError);expect(error.message).toBe('INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT');expect(fetcher).toHaveBeenCalledOnce();
});
it('does not release ambiguous errors, charged errors, truncated or oversized responses',async()=>{
 for(const response of [new Response('{"error":true,"tax":"0,04"}',{status:402}),new Response('{"error":true}',{status:200}),new Response('not json'),new Response('x'.repeat(2_000_001))]){
  fetcher.mockResolvedValueOnce(response);const error=await callApiBrasilHttp(request,'key',id,dispatch).catch(e=>e);expect(error).not.toBeInstanceOf(ApiBrasilRejectedError);expect(error.message).toContain('UNCERTAIN');
 }
 expect(fetcher).toHaveBeenCalledTimes(4);
});
it('does not retry a timed-out paid dispatch',async()=>{fetcher.mockRejectedValue(Error('timeout'));await expect(callApiBrasilHttp(request,'key',id,dispatch)).rejects.toThrow('timeout');expect(fetcher).toHaveBeenCalledOnce();});
