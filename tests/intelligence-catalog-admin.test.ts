import {beforeEach,expect,it,vi} from 'vitest';
import {NextResponse} from 'next/server';
vi.mock('server-only',()=>({}));
const {auth,rpc,catalog,internal}=vi.hoisted(()=>({auth:vi.fn(),rpc:vi.fn(),catalog:vi.fn(),internal:vi.fn()}));
vi.mock('@/lib/supabase/admin-auth',()=>({requirePlatformAdmin:auth}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc})}));
vi.mock('@/lib/intelligence/managed-catalog',()=>({getManagedCatalog:catalog}));
vi.mock('@/lib/intelligence/internal-use',()=>({executeInternalConsultation:internal}));
import {POST} from '@/app/api/admin/intelligence/catalog/route';
import {POST as execute} from '@/app/api/admin/intelligence/execute/route';
import {customerService,customerText,saleCredits,serviceEconomics} from '@/lib/intelligence/catalog-presentation';
import {resolveConsultationCatalog} from '@/lib/intelligence/availability';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('NEXT_PUBLIC_APP_URL','https://app.test');auth.mockResolvedValue({userId:'admin'});rpc.mockResolvedValue({error:null});catalog.mockResolvedValue({products:[{key:'service:web.search',serviceCode:'web.search'}],services:[{code:'web.search',provider:'serpapi'}]});internal.mockResolvedValue({internalUse:true});});
const req=(body:object,origin='https://app.test')=>new Request('https://app.test/api/admin/intelligence/catalog',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
const edit={key:'service:web.search',cost:.1,operationalCost:.01,saleBrl:.5,targetMargin:50,updatedAt:null,rateUpdatedAt:'version',policyUpdatedAt:'policy'};
it('blocks customer and cross-origin pricing and internal execution',async()=>{
 auth.mockResolvedValue(NextResponse.json({}, {status:403}));expect((await POST(req(edit))).status).toBe(403);expect((await execute(req({}))).status).toBe(403);expect(catalog).not.toHaveBeenCalled();expect(internal).not.toHaveBeenCalled();
 auth.mockResolvedValue({userId:'admin'});expect((await POST(req(edit,'https://foreign.test'))).status).toBe(403);expect((await execute(req({},'https://foreign.test'))).status).toBe(403);
});
it('resolves supplier server-side and preserves optimistic versions',async()=>{
 expect((await POST(req({...edit,providerId:'fake',serviceCode:'fake',enabled:true}))).status).toBe(200);
 expect(rpc).toHaveBeenCalledWith('admin_save_intelligence_product',{p_actor:'admin',p_value:{...edit,serviceCode:'web.search',providerId:'serpapi'}});
 rpc.mockResolvedValue({error:{message:'INTELLIGENCE_CONFIGURATION_CONFLICT'}});expect((await POST(req(edit))).status).toBe(409);
});
it('rejects unknown products and invalid types before writing',async()=>{
 expect((await POST(req({...edit,key:'unknown'}))).status).toBe(400);expect((await POST(req({...edit,cost:'1'}))).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
});
it('customer projection removes private vendor fields, links, costs and names',()=>{
 for(const service of resolveConsultationCatalog([],[],{free:false,paid:false})){
  const publicService=customerService(service);
  expect(publicService).not.toHaveProperty('provider');expect(publicService).not.toHaveProperty('supplierDocs');expect(publicService).not.toHaveProperty('supplierPriceNote');expect(publicService).not.toHaveProperty('basePriceBrl');
  expect(publicService.name+' '+publicService.description).not.toMatch(/APIBrasil|BrasilAPI|ViaCEP|BigDataCorp|SerpApi|Twilio|ZeroBounce|Serpro/i);
 }
 expect(customerText('Empresa · APIBrasil')).toBe('Empresa');
 expect(saleCredits(7.23)).toBe(723);expect(serviceEconomics(2.42,0,7.23).contribution).toBeCloseTo(4.81);expect(serviceEconomics(null,0,7.23).contribution).toBeNull();
});
