import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
import {serverModuleHarness} from './helpers/server-module-harness';

it('mantém CPF e validação do WhatsApp sem enviar senha ao completar o perfil do Google',async()=>{
  const src=readFileSync('src/components/connectyhub-os/connecty-shell.tsx','utf8');
  const modal=src.slice(src.indexOf('function AccountCompletionModal('),src.indexOf('function AccountCompletionWhatsappCheck('));
  expect(modal).not.toMatch(/auth\.updateUser|type="password"|Criar senha|passwordSet/);
  expect(modal).toContain('phone-verification');
  const saveAccountCompletionProfile=vi.fn(async()=>({isComplete:false}));
  const ensureStarterOrganization=vi.fn();
  const {POST}=serverModuleHarness<typeof import('@/app/api/account/completion/route')>('src/app/api/account/completion/route.ts',{
    'next/server':{NextResponse},
    '@/lib/supabase/profile':{getCurrentWorkspace:async()=>({user:{id:'user',app_metadata:{provider:'google'}}}),ensureStarterOrganization},
    '@/lib/account/signup-completion':{saveAccountCompletionProfile},
    '@/lib/supabase/service':{createServiceClient:()=>({})},
    '@/lib/client-os/business-activity':{readBusinessActivity:()=>null,applyAccountActivity:vi.fn()}
  });
  const r=await POST(new NextRequest('https://example.org/api/account/completion',{method:'POST',body:JSON.stringify({passwordSet:true,document:'test-id'})}));
  expect(r.status).toBe(200);
  expect(saveAccountCompletionProfile).toHaveBeenCalledWith(expect.objectContaining({userId:'user',document:'test-id',passwordSet:false}));
  expect(ensureStarterOrganization).not.toHaveBeenCalled();
});

it('amarra as ações WhatsApp à empresa da URL, ao dono da empresa e ao administrador autenticado',async()=>{
  const org=randomUUID(),another=randomUUID();
  const runGatewayAction=vi.fn(()=>Response.json({ok:true}));
  const from=(table:string)=>{
    const q={select:()=>q,eq:(field:string,id:string)=>{
      expect(field).toBe('id');
      expect(id).toBe(table==='organizations'?org:'owner');
      return q;
    },maybeSingle:async()=>({data:table==='organizations'?{id:org,owner_id:'owner'}:{email:'owner@example.org'}})};
    return q;
  };
  let admin=false;
  const access=serverModuleHarness<typeof import('@/lib/development-access')>('src/lib/development-access.ts',{
    '@/lib/supabase/profile':{getCurrentWorkspace:async()=>({user:{id:'admin'},profile:{isPlatformAdmin:admin}})},
    '@/lib/security/same-origin-request':{isSameOriginRequest:()=>true},
    '@/lib/supabase/service':{createServiceClient:()=>({from})}
  });
  const {POST}=serverModuleHarness<typeof import('@/app/api/admin/desenvolvedores/whatsapp/route')>('src/app/api/admin/desenvolvedores/whatsapp/route.ts',{
    '@/lib/development-access':access,'@/lib/connectyhub-api/workspace-action':{runGatewayAction}
  });
  const request=(id:string)=>new NextRequest('https://example.org/api/admin/desenvolvedores/whatsapp?empresa='+id,{
    method:'POST',body:JSON.stringify({organizationId:another,action:'create_key'})
  });
  expect((await POST(request(org))).status).toBe(403);
  admin=true;
  expect((await POST(request(''))).status).toBe(400);
  expect(runGatewayAction).not.toHaveBeenCalled();
  expect((await POST(request(org))).status).toBe(200);
  expect(runGatewayAction).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({
    organization:{id:org,owner_id:'owner'},userId:'admin',email:'owner@example.org',canManage:true,
  }));
});
