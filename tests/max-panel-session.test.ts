import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as max from '@/lib/max-internal';

const id=randomUUID();
function setup(admin:boolean){
  const session=vi.fn().mockResolvedValue({user:{id:admin?'actor':'client'},profile:{isPlatformAdmin:admin},
    organization:{id:'branch',name:'Filial'},accountOrganization:{id:'payer'}});
  const access=vi.fn().mockResolvedValue({adminUserId:'actor',targetUserId:'client',expiresAt:'2099-01-01T00:00:00Z'});
  const conditions:Record<string,unknown>={};
  const db={from:(name:string)=>{
    const chain={
      select:()=>chain,
      eq:(key:string,value:unknown)=>{conditions[name+'.'+key]=value;return chain},
      gt:(key:string,value:unknown)=>{conditions[name+'.'+key]=value;return chain},
      is:(key:string,value:unknown)=>{conditions[name+'.'+key]=value;return chain},
      maybeSingle:async()=>({data:conditions[name+'.id']===(name==='profiles'?'actor':id)?{id}:null})
    };
    return chain;
  }};
  const {GET}=serverModuleHarness<typeof import('@/app/api/internal/max/panel/route')>('src/app/api/internal/max/panel/route.ts',{
    '@/lib/max-internal':max,'@/lib/admin-assisted-access':{getAdminAssistedAccess:access},
    '@/lib/supabase/profile':{getCurrentWorkspace:session},'@/lib/supabase/service':{createServiceClient:()=>db}
  });
  const run=(device:string=id,site='same-origin')=>GET(new Request('https://www.connectyhub.com.br/api/internal/max/panel',
    {headers:{'x-max-panel-device':device,'sec-fetch-site':site}}));
  return {run,session,conditions,access};
}
describe('Sessão do painel interno do Max',()=>{
  it('exige vínculo válido e não expõe dados de login',async()=>{
    const {run,session,conditions,access}=setup(true);
    expect((await run(id,'cross-site')).status).toBe(403);
    expect((await run('')).status).toBe(403);
    expect(session).not.toHaveBeenCalled();
    expect((await run(randomUUID())).status).toBe(403);
    const result=await run();
    expect(await result.json()).toEqual({mode:'admin',company:'ConnectyHub',organizationId:null,accountId:null,expiresAt:null});
    expect(result.headers.get('cache-control')).toContain('no-store');
    expect(access).not.toHaveBeenCalled();
    expect(conditions).toMatchObject({'profiles.is_platform_admin':true,'max_internal_identity.actor_id':'actor',
      'max_internal_identity.operations_enabled':true,'max_internal_identity.revoked_at':null,'max_internal_identity.expires_at':expect.any(String)});
    session.mockResolvedValue(null);
    expect((await run()).status).toBe(403);
  });
  it('separa a filial selecionada da conta e exige assistência ativa do mesmo administrador',async()=>{
    const {run,access}=setup(false);
    expect(await (await run()).json()).toMatchObject({mode:'client',organizationId:'branch',accountId:'payer'});
    for(const grant of [null,{adminUserId:'actor',targetUserId:'other',expiresAt:'2099-01-01'},
      {adminUserId:'other',targetUserId:'client',expiresAt:'2099-01-01'},
      {adminUserId:'actor',targetUserId:'client',expiresAt:'2024-01-01'}]){
      access.mockResolvedValue(grant);
      expect((await run()).status).toBe(403);
    }
  });
});
