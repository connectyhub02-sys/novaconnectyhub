import * as contract from '@/lib/voice-api/contract';
import {describe,expect,it,vi} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {serverModuleHarness} from './helpers/server-module-harness';
import {groupPanelNavigation} from '@/lib/ui/panel-navigation';
const dir='src/app/admin/documentacao/';
const specs=readdirSync(dir,{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('route.ts'));
const org='d64fb322-f4ff-4eb2-b41d-97f5d8b6f178';
const request=(company:string,method='GET')=>new Request('https://panel.test/keys?empresa='+company,{method});
const control='@/lib/development-access';
type Controller={GET:(request:Request)=>Promise<Response>;POST:(request:Request)=>Promise<Response>};
describe('Central privada de desenvolvimento',()=>{
 it.each(specs)('bloqueia download anônimo e de cliente em %s',async file=>{
   for(const status of [401,403]){
    const handler=serverModuleHarness<Controller>(dir+file,{
     '@/lib/supabase/admin-auth':{requirePlatformAdmin:async()=>new Response(null,{status})}
    },[],{Response});
    const response=await handler.GET(request(org));
    expect(response.status).toBe(status);
    expect(await response.text()).toBe('');
   }
 });
 it.each(['ai','voz','consultas'])('bloqueia leituras e alterações de %s antes de ler o corpo',async key=>{
   const route=serverModuleHarness<Controller>('src/app/api/admin/desenvolvedores/'+key+'/route.ts',{
     [control]:{developmentAccess:async()=>new Response(null,{status:403})}
   },[],{Response});
   expect((await route.GET(request(org))).status).toBe(403);
   expect((await route.POST(request(org,'POST'))).status).toBe(403);
 });
 it.each(['connectyhub-api','official-api','official-api/meta'])('impede proprietário de empresa de administrar %s por URL antiga',async slug=>{
   const createServiceClient=vi.fn();
   class GatewayHttpError extends Error {
     constructor(readonly status:number,readonly code:string,message:string){super(message)}
   }
   const route=serverModuleHarness<Controller>('src/app/api/dashboard/'+slug+'/route.ts',{
     'next/server':{NextResponse:Response},
     '@/lib/supabase/profile':{getCurrentWorkspace:async()=>({profile:{isPlatformAdmin:false},organization:{id:org,role:'owner'}})},
     '@/lib/connectyhub-api/gateway':{GatewayHttpError},
     '@/lib/security/same-origin-request':{isSameOriginRequest:()=>true},
     '@/lib/supabase/service':{createServiceClient}
   });
   for(const method of ['GET','POST'] as const){
     const response=await route[method](new Request('https://panel.test/control?admin=1',{method}));
     expect(response.status).toBe(403);
   }
   expect(createServiceClient).not.toHaveBeenCalled();
 });
 it('exige perfil de plataforma e contexto explícito no servidor',async()=>{
   let platform=false,origin=false;
   const eq=vi.fn(()=>({maybeSingle:async()=>({data:{id:org}})}));
   const from=vi.fn(()=>({select:()=>({eq})}));
   const {developmentAccess}=serverModuleHarness<typeof import('@/lib/development-access')>('src/lib/development-access.ts',{
    '@/lib/supabase/profile':{getCurrentWorkspace:async()=>({profile:{isPlatformAdmin:platform},organization:{role:'owner'}})},
    '@/lib/supabase/service':{createServiceClient:()=>({from})},
    '@/lib/security/same-origin-request':{isSameOriginRequest:()=>origin}
   },[],{Response});
   expect(await developmentAccess(request(org))).toMatchObject({status:403});
   platform=true;
   expect(await developmentAccess(request(org,'POST'))).toMatchObject({status:403});
   origin=true;
   expect(await developmentAccess(request('invalid','POST'))).toMatchObject({status:400});
   expect(from).not.toHaveBeenCalled();
   expect(await developmentAccess(request(org,'POST'))).toMatchObject({org});
   expect(eq).toHaveBeenCalledWith('id',org);
 });
 it('recusa criar chave de Voz para um projeto de outra empresa',async()=>{
   const eq=vi.fn(()=>query);
   const query:Record<string,unknown>={eq,maybeSingle:async()=>({data:null,error:null})};
   const from=vi.fn(()=>({select:()=>query}));
   const createVoiceSecret=vi.fn();
   const route=serverModuleHarness<Controller>('src/app/api/admin/desenvolvedores/voz/route.ts',{
     [control]:{developmentAccess:async()=>({client:{from},org})},
     '@/lib/voice-api/auth':{createVoiceSecret},
     '@/lib/voice-api/contract':contract
   });
   const other='11111111-1111-4111-8111-111111111111';
   const result=await route.POST(new Request('https://panel.test/',{method:'POST',body:JSON.stringify({action:'create_key',project_id:other})}));
   expect(result.status).toBe(404);
   expect(eq.mock.calls).toEqual([['id',other],['organization_id',org]]);
   expect(createVoiceSecret).not.toHaveBeenCalled();
   expect(from).toHaveBeenCalledExactlyOnceWith('voice_projects');
 });
 it('bloqueia MCP de Voz por projeto sem interromper o catálogo REST',async()=>{
   const project={mcp_enabled:false};
   const voiceMcp=vi.fn(()=>Response.json({ok:true}));
   const route=serverModuleHarness<typeof import('@/lib/voice-api/routes')>('src/lib/voice-api/routes.ts',{
     './auth':{authenticateVoice:async()=>({project})},'./contract':contract,
     './catalog':{voiceModels:async()=>({models:[]})},'./mcp':{voiceMcp}
   },[],{TextDecoder});
   const mcp=()=>route.voiceRoute(new Request('https://panel.test/mcp',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),['mcp']);
   expect((await mcp()).status).toBe(403);
   expect(voiceMcp).not.toHaveBeenCalled();
   expect((await route.voiceRoute(request(org),['models'])).status).toBe(200);
   project.mcp_enabled=true;
   expect((await mcp()).status).toBe(200);
   expect(voiceMcp).toHaveBeenCalledOnce();
 });
 it('mantém Estúdio, Consultas e os projetos hospedados sem expor gestão técnica',()=>{
   const items=['voz','consultas','infraestrutura'].map(slug=>({label:slug,href:'/dashboard/'+slug}));
   const groups=groupPanelNavigation([{label:'Conta',items}],'client');
   expect(groups.flatMap(g=>g.items)).toHaveLength(3);
   expect(groups.map(g=>g.label)).not.toContain('Para desenvolvedores');
   const read=(file:string)=>readFileSync(file,'utf8');
   const dashboard='src/app/api/dashboard/';
   expect(read(dashboard+'voice/route.ts')).not.toMatch(/voice_api_keys|webhook_url|function POST/);
   expect(read(dashboard+'intelligence/route.ts')+read('src/lib/intelligence/panel.ts')).not.toMatch(/intelligence_api_keys|newConsultationKey/);
   expect(read('src/components/connectyhub-os/connecty-shell.tsx')).not.toContain('/dashboard/api-');
   for(const path of ['llms.txt/route.ts','llms-full.txt/route.ts','sitemap.ts']){
    expect(read('src/app/'+path)).not.toMatch(/docsCatalog|\/docs\/api|\/admin\/documentacao/);
   }
   expect(specs).toHaveLength(10);
 });
});
