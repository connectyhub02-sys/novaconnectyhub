import {beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/availability',()=>({assertConsultationServiceReady:vi.fn(async()=>{})}));
vi.mock('@/lib/intelligence/commercial',()=>({getPricedConsultationService:vi.fn(async(code:string)=>({...getIntelligenceService(code)!,priceVersion:'test-rate'}))}));
import {getIntelligenceService} from '@/lib/intelligence/catalog';
vi.mock('@/lib/intelligence/source-cache',()=>({readSourceCache:vi.fn(async()=>null),writeSourceCache:vi.fn(async()=>{})}));
vi.mock('@/lib/intelligence/access',()=>({assertConsultationAccess:vi.fn(async()=>{})}));
vi.mock('@/lib/intelligence/wallet',()=>({getIntelligenceWalletSummary:vi.fn(async()=>({discountPercent:0,serviceDiscounts:{},allowedServiceCodes:['br.company.lookup','local.cpf.validate']})),reserveIntelligenceCredits:vi.fn(async()=>{}),releaseIntelligenceReservation:vi.fn(async()=>{})}));
vi.mock('@/lib/intelligence/providers/execute',()=>({executeProvider:vi.fn(async(_service,_input,dispatch)=>{dispatch();return {result:{records:[]},warnings:[]};}),ProviderUncertainError:class extends Error{}}));
import {executeIntelligenceQuery} from '@/lib/intelligence/gateway';
import {executeProvider} from '@/lib/intelligence/providers/execute';
import {ApiBrasilRejectedError} from '@/lib/intelligence/providers/apibrasil-http';
import {reserveIntelligenceCredits,releaseIntelligenceReservation} from '@/lib/intelligence/wallet';
type Saved={id:string;fingerprint:string;status:string;response_cipher?:string;expires_at:string};
let saved:Saved|undefined;
const client={rpc:vi.fn(async(name:string,args:Record<string,unknown>)=>{
 if(name==='claim_intelligence_request'){
  if(saved?.fingerprint&&saved.fingerprint!==args.p_fingerprint)return {error:{message:'INTELLIGENCE_IDEMPOTENCY_CONFLICT'}};
  const fresh=!saved;saved??={id:'00000000-0000-0000-0000-000000000001',fingerprint:String(args.p_fingerprint),status:'processing',expires_at:'2099-01-01'};return {data:{...saved,fresh},error:null};
 }
 if(name==='complete_intelligence_request'&&saved){saved.status='completed';saved.response_cipher=String(args.p_response);}return {data:null,error:null};
}),from:vi.fn(()=>{const chain={update:()=>chain,eq:()=>chain,then:(resolve:(x:unknown)=>unknown)=>resolve({error:null})};return chain;})};
const request={walletOrganizationId:'own',executorOrganizationId:'own',serviceCode:'br.company.lookup',channel:'api' as const,input:{cnpj:'11222333000181'},idempotencyKey:'stable',maxCredits:25};
beforeEach(()=>{saved=undefined;vi.clearAllMocks();vi.stubEnv('CREDENTIAL_ENCRYPTION_KEY','synthetic-test-only');});
it('replays encrypted results without re-dispatching or reserving again',async()=>{
 const a=await executeIntelligenceQuery(request,client as never);const b=await executeIntelligenceQuery(request,client as never);
 expect(b).toEqual(a);expect(executeProvider).toHaveBeenCalledTimes(1);expect(reserveIntelligenceCredits).toHaveBeenCalledTimes(1);expect(saved?.response_cipher).toMatch(/^v1:/);
});
it('rejects a changed payload under the same key before any second provider call',async()=>{
 await executeIntelligenceQuery(request,client as never);
 await expect(executeIntelligenceQuery({...request,input:{cnpj:'different'}},client as never)).rejects.toThrow('INTELLIGENCE_IDEMPOTENCY_CONFLICT');expect(executeProvider).toHaveBeenCalledTimes(1);
});
it('holds funds after dispatched timeout and refuses blind retry',async()=>{
 vi.mocked(executeProvider).mockImplementationOnce(async(_s,_i,dispatch)=>{dispatch();throw new Error('timeout');});
 await expect(executeIntelligenceQuery(request,client as never)).rejects.toThrow('INTELLIGENCE_REQUEST_PENDING');
 expect(releaseIntelligenceReservation).toHaveBeenCalledWith(expect.any(String),'uncertain',{},client);
 await expect(executeIntelligenceQuery(request,client as never)).rejects.toThrow('INTELLIGENCE_REQUEST_PENDING');expect(executeProvider).toHaveBeenCalledTimes(1);
});
it('releases customer credits after a definitive unbilled supplier refusal',async()=>{
 vi.mocked(executeProvider).mockImplementationOnce(async(_s,_i,dispatch)=>{dispatch();throw new ApiBrasilRejectedError('INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT');});
 await expect(executeIntelligenceQuery(request,client as never)).rejects.toThrow('INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT');
 expect(releaseIntelligenceReservation).toHaveBeenCalledWith(expect.any(String),'released',{},client);
 expect(client.rpc).not.toHaveBeenCalledWith('complete_intelligence_request',expect.anything());
});
it('rejects a foreign paying wallet and honors the approved maximum before reserving',async()=>{
 await expect(executeIntelligenceQuery({...request,executorOrganizationId:'foreign'},client as never)).rejects.toThrow('INTELLIGENCE_PAYER_LINK_REQUIRED');
 await expect(executeIntelligenceQuery({...request,maxCredits:1},client as never)).rejects.toThrow('INTELLIGENCE_PRICE_CHANGED');
 expect(executeProvider).not.toHaveBeenCalled();expect(reserveIntelligenceCredits).not.toHaveBeenCalled();
});
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
import {getPricedConsultationService} from '@/lib/intelligence/commercial';
it('denies a service outside purchased packages before reserving or dispatching',async()=>{
 vi.mocked(getIntelligenceWalletSummary).mockResolvedValueOnce({allowedServiceCodes:['local.cpf.validate'],serviceDiscounts:{}} as never);
 await expect(executeIntelligenceQuery(request,client as never)).rejects.toThrow('INTELLIGENCE_SERVICE_NOT_INCLUDED');
 expect(reserveIntelligenceCredits).not.toHaveBeenCalled();expect(executeProvider).not.toHaveBeenCalled();
});
it('uses a changed database tariff and protects the accepted spending cap',async()=>{
 vi.mocked(getPricedConsultationService).mockResolvedValueOnce({...getIntelligenceService(request.serviceCode)!,baseCredits:30,priceVersion:'new-rate'});
 await expect(executeIntelligenceQuery(request,client as never)).rejects.toThrow('INTELLIGENCE_PRICE_CHANGED');
 expect(reserveIntelligenceCredits).not.toHaveBeenCalled();expect(executeProvider).not.toHaveBeenCalled();
});
