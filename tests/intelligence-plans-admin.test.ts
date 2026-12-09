import {beforeEach,expect,it,vi} from 'vitest';
import {NextResponse} from 'next/server';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/admin-auth',()=>({requirePlatformAdmin:vi.fn()}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc})}));
const {rpc}=vi.hoisted(()=>({rpc:vi.fn(async()=>({data:{id:'saved'},error:null}))}));
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {POST} from '@/app/api/admin/intelligence/plans/route';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('NEXT_PUBLIC_APP_URL','https://app.test');vi.mocked(requirePlatformAdmin).mockResolvedValue({userId:'admin',supabase:{} as never});});
const request=(origin:string)=>new Request('https://app.test/api/admin/intelligence/plans',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'plan',value:{code:'intelligence_new',serviceCodes:['local.cpf.validate']},expectedUpdatedAt:'2026-12-08T00:00:00Z'})});
it('rejects unauthenticated admin writes before storage',async()=>{vi.mocked(requirePlatformAdmin).mockResolvedValue(NextResponse.json({error:'unauthorized'},{status:401}));expect((await POST(request('https://app.test'))).status).toBe(401);expect(rpc).not.toHaveBeenCalled();});
it('rejects cross-origin writes',async()=>{expect((await POST(request('https://foreign.test'))).status).toBe(403);expect(rpc).not.toHaveBeenCalled();});
it('passes the authenticated actor and expected version to the atomic save',async()=>{expect((await POST(request('https://app.test'))).status).toBe(200);expect(rpc).toHaveBeenCalledWith('admin_save_intelligence_plan',{p_actor:'admin',p_value:{code:'intelligence_new',serviceCodes:['local.cpf.validate']},p_expected:'2026-12-08T00:00:00Z'});});

it('rejects retired services before any persistence',async()=>{
 const r=new Request('https://app.test/api/admin/intelligence/plans',{method:'POST',headers:{Origin:'https://app.test','Content-Type':'application/json'},body:JSON.stringify({action:'plan',value:{code:'intelligence_new',status:'draft',serviceCodes:['br.phone.carrier']}})});
 expect((await POST(r)).status).toBe(400);expect(rpc).not.toHaveBeenCalled();
});
