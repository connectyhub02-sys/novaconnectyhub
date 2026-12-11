import {beforeEach,expect,it,vi} from 'vitest';
import {NextResponse} from 'next/server';
vi.mock('server-only',()=>({}));
const {auth,sync,diagnose,rpc,account}=vi.hoisted(()=>({auth:vi.fn(),sync:vi.fn(),diagnose:vi.fn(),rpc:vi.fn(),account:vi.fn()}));
vi.mock('@/lib/supabase/admin-auth',()=>({requirePlatformAdmin:auth}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc})}));
vi.mock('@/lib/intelligence/apibrasil-store',()=>({getApiBrasilPortfolio:vi.fn(),refreshApiBrasilPortfolio:sync}));
vi.mock('@/lib/intelligence/providers/apibrasil-diagnostics',()=>({diagnoseApiBrasil:diagnose}));
vi.mock('@/lib/intelligence/providers/apibrasil-account',()=>({getApiBrasilAccount:account}));
import {POST} from '@/app/api/admin/intelligence/apibrasil/route';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('NEXT_PUBLIC_APP_URL','https://app.test');auth.mockResolvedValue({userId:'admin'});rpc.mockResolvedValue({error:null});diagnose.mockResolvedValue({connected:true,paidCalls:0});sync.mockResolvedValue({products:[]});});
const request=(action:string,origin='https://app.test')=>new Request('https://app.test/api/admin/intelligence/apibrasil',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action,tool:'apibrasil.sms.send',bearer:'ignored'})});
it('refuses unauthenticated and foreign-origin calls before any supplier operation',async()=>{
 auth.mockResolvedValueOnce(NextResponse.json({}, {status:401}));expect((await POST(request('diagnose'))).status).toBe(401);
 expect((await POST(request('sync','https://foreign.test'))).status).toBe(403);expect(sync).not.toHaveBeenCalled();expect(diagnose).not.toHaveBeenCalled();
});
it('runs only fixed homologation diagnostics and refuses arbitrary tool dispatch',async()=>{
 expect((await POST(request('execute'))).status).toBe(400);expect((await POST(request('diagnose'))).status).toBe(200);expect(diagnose).toHaveBeenCalledWith('admin',undefined);expect(sync).not.toHaveBeenCalled();
});
it('rate-limits admin supplier metadata calls and records the authenticated sync actor',async()=>{
 rpc.mockResolvedValueOnce({error:{message:'rate limit'}});expect((await POST(request('sync'))).status).toBe(429);expect(sync).not.toHaveBeenCalled();
 expect((await POST(request('sync'))).status).toBe(200);expect(sync).toHaveBeenCalledWith('admin');
});

it('exposes sanitized supplier funding only to the authenticated administrator without running a query',async()=>{
 account.mockResolvedValue({balance:12.5,checkedAt:'2026-12-10'});
 const r=await POST(request('account'));expect(r.status).toBe(200);expect(await r.json()).toEqual({account:{balance:12.5,checkedAt:'2026-12-10'}});
 expect(account).toHaveBeenCalledWith(undefined,true);expect(diagnose).not.toHaveBeenCalled();expect(sync).not.toHaveBeenCalled();
 auth.mockResolvedValueOnce(NextResponse.json({}, {status:401}));expect((await POST(request('account'))).status).toBe(401);expect(account).toHaveBeenCalledTimes(1);
});
