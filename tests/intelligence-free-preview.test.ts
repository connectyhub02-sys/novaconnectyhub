import {it,expect,vi,beforeEach} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/providers/execute',()=>({executeProvider:vi.fn(async()=>({result:{cep:'01001-000'},warnings:[]})),isFreeConsultationProvider:(p:string)=>['viacep','brasilapi'].includes(p)}));
import {previewFreeConsultation} from '@/lib/intelligence/free-preview';
import {executeProvider} from '@/lib/intelligence/providers/execute';
function client(enabled=true,rateError=false){const insert=vi.fn(async(payload:unknown)=>({error:null,payload}));const chain={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:{enabled,contract_approved:true}}),insert};return {from:vi.fn(()=>chain),rpc:vi.fn(async()=>({error:rateError?{}:null})),insert};}
beforeEach(()=>vi.clearAllMocks());
it('never allows paid sources through the no-charge preview',async()=>{const c=client();await expect(previewFreeConsultation('web.search',{},'admin',c as never)).rejects.toThrow('FREE_SERVICE_REQUIRED');expect(c.rpc).not.toHaveBeenCalled();expect(executeProvider).not.toHaveBeenCalled();});
it('checks policy and rate before dispatch',async()=>{await expect(previewFreeConsultation('br.address.lookup',{cep:'01001000'},'admin',client(false) as never)).rejects.toThrow('PROVIDER_DISABLED');await expect(previewFreeConsultation('br.address.lookup',{cep:'01001000'},'admin',client(true,true) as never)).rejects.toThrow('RATE_LIMIT');expect(executeProvider).not.toHaveBeenCalled();});
it('returns real preview without wallet charge and audits only metadata',async()=>{const c=client();const result=await previewFreeConsultation('br.address.lookup',{cep:'01001000'},'admin',c as never);expect(result.sandbox).toBe(false);expect(result.creditsCharged).toBe(0);expect(c.rpc).toHaveBeenCalledTimes(2);expect(c.insert.mock.calls[0]?.[0]).not.toHaveProperty('input');});
