import {it,expect,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import {isPublishingServicePath} from '../src/lib/billing/publishing-service-paths';
class ContractError extends Error{}
class BillingError extends Error{}
function setup(paid=false,contract=true){
 const rpc=vi.fn(async()=>({data:paid,error:null})),client={rpc};
 const complete=vi.fn(),billable=vi.fn(),check=vi.fn(async()=>{if(!contract)throw new ContractError('expired');});
 const mod=serverModuleHarness<typeof import('../src/lib/billing/publishing-service-access')>('src/lib/billing/publishing-service-access.ts',{
  './contract-access':{assertContractAccess:check,ContractAccessError:ContractError},'./trial':{assertBillableAccess:billable,BillingAccessError:BillingError},
  '@/lib/account/signup-completion':{assertOrganizationOwnerAccountComplete:complete},'@/lib/supabase/service':{createServiceClient:()=>client},
 });return{mod,client,complete,billable,check,rpc};
}
it('keeps SaaS checks unchanged and accepts only a paid publishing service fallback',async()=>{
 const normal=setup(false,true);await normal.mod.assertPublishingContract('org',normal.client as never);expect(normal.rpc).not.toHaveBeenCalled();
 const service=setup(true,false);await service.mod.assertPublishingContract('own',service.client as never);expect(service.rpc).toHaveBeenCalledWith('has_social_publishing_service',{p_org:'own'});expect(service.complete).toHaveBeenCalled();
 const unpaid=setup(false,false);await expect(unpaid.mod.assertPublishingContract('own',unpaid.client as never)).rejects.toThrow('expired');
});
it('does not turn an operational error into a product grant and preserves account completion',async()=>{
 const service=setup(true,false);service.check.mockRejectedValueOnce(Error('database'));await expect(service.mod.assertPublishingContract('own',service.client as never)).rejects.toThrow('database');
 service.billable.mockRejectedValueOnce(new BillingError('expired'));
 service.complete.mockRejectedValueOnce(Error('incomplete'));await expect(service.mod.assertPublishingWrite({organizationId:'own',client:service.client as never})).rejects.toThrow('incomplete');
});
it('does not grant an agent, campaigns, AI or other integration routes through the proxy exception',()=>{
 for(const p of ['/dashboard/agentes','/dashboard/redes-sociais/whatsapp','/api/dashboard/meta-campaigns','/api/dashboard/meta-creative','/api/dashboard/social/whatsapp-share','/api/dashboard/integrations/google/connect'])expect(isPublishingServicePath(p)).toBe(false);
 for(const p of ['/dashboard/redes-sociais/contas','/api/dashboard/social/youtube','/api/dashboard/social/tiktok/callback','/api/dashboard/social/uploads','/api/dashboard/meta-organic/media'])expect(isPublishingServicePath(p)).toBe(true);
});

it("uses the SaaS write path without looking up any separate purchase",async()=>{
 const s=setup();
 await s.mod.assertPublishingWrite({organizationId:"a",client:s.client as never});
 expect(s.billable).toHaveBeenCalledOnce();
 expect(s.rpc).not.toHaveBeenCalled();
});
it("falls back only after a billing denial for the same organization",async()=>{
 const s=setup(true);
 s.billable.mockRejectedValueOnce(Error("offline"));
 const write=()=>s.mod.assertPublishingWrite({organizationId:"b",client:s.client as never});
 await expect(write()).rejects.toThrow("offline");
 expect(s.rpc).not.toHaveBeenCalled();
 s.billable.mockRejectedValueOnce(new BillingError("expired"));
 await write();
 expect(s.rpc).toHaveBeenCalledWith("has_social_publishing_service",{p_org:"b"});
 expect(s.complete).toHaveBeenCalledOnce();
});
