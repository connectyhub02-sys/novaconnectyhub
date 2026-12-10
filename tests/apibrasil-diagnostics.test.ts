import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mocks=vi.hoisted(()=>({updates:vi.fn(),audit:vi.fn(),call:vi.fn()}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:()=>({update:(value:unknown)=>({eq:async()=>{mocks.updates(value);return {error:null};}}),insert:async(value:unknown)=>{mocks.audit(value);return {error:null};}})})}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({loadConsultationCredentials:async()=>({APIBRASIL_BEARER_TOKEN:'test-secret'})}));
vi.mock('@/lib/intelligence/providers/apibrasil-account',()=>({getApiBrasilAccount:async()=>({balance:0,checkedAt:'2026-12-10'})}));
vi.mock('@/lib/intelligence/providers/apibrasil-http',()=>({callApiBrasilHttp:mocks.call,ApiBrasilRejectedError:class extends Error{}}));
import {diagnoseApiBrasil} from '@/lib/intelligence/providers/apibrasil-diagnostics';
beforeEach(()=>{vi.clearAllMocks();});
it('checks all four reviewed shapes with fixed homologation data and stores no credential or result',async()=>{
 const data=[{cep:{cep:'01001000'}},{data:[]},{data:{cnpj:{cnpj:'00000000000000',empresa:{razao_social:'FICTICIA'}}}},{matches:[],no_matches:[]}];
 data.forEach(value=>mocks.call.mockResolvedValueOnce({error:false,homolog:true,api_limit_for:'homolog',tax:'0,000',data:value}));
 const result=await diagnoseApiBrasil('admin');
 expect(result.checks.map(c=>c.status)).toEqual(['passed','passed','passed','passed']);
 expect(result.account.balance).toBe(0);
 for(const call of mocks.call.mock.calls)expect(call[0].payload.homolog).toBe(true);
 expect(mocks.updates).toHaveBeenCalledTimes(4);
 expect(JSON.stringify(mocks.updates.mock.calls)+JSON.stringify(mocks.audit.mock.calls)).not.toMatch(/test-secret|FICTICIA|00000000000000/);
});
it('stops on a billable envelope instead of continuing or declaring the service verified',async()=>{
 mocks.call.mockResolvedValueOnce({error:false,homolog:true,tax:'0,040',data:{cep:{cep:'01001000'}}});
 const result=await diagnoseApiBrasil('admin');
 expect(result.checks.map(c=>c.status)).toEqual(['error']);
 expect(mocks.call).toHaveBeenCalledOnce();
});
