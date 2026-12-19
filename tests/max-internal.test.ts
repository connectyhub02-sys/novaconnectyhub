import {createHash,generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {describe,it,expect,vi} from 'vitest';
import * as api from '@/lib/max-internal';
import {serverModuleHarness} from './helpers/server-module-harness';

const pair=generateKeyPairSync('rsa',{modulusLength:2048});
const id=randomUUID();
const modulus=pair.publicKey.export({format:'jwk'}).n!;
const url='https://www.connectyhub.com.br/api/internal/max/context';
function request(stamp:number,extra:Record<string,string>={},suffix=''){
  const input=['connectyhub:max:1','POST','/api/internal/max/context',id,stamp].join('\n');
  return new Request(url+suffix,{method:'POST',headers:{
    'x-max-device':id,'x-max-stamp':String(stamp),
    'x-max-proof':sign('RSA-SHA256',Buffer.from(input),pair.privateKey).toString('base64url'),...extra
  }});
}
describe('Max interno',()=>{
 it('rejeita origem de navegador, troca de empresa, validade vencida e assinatura de outro aparelho',()=>{
   const now=Date.now();
   for(const req of [request(now,{origin:'https://www.connectyhub.com.br'}),request(now,{},'?empresa=other'),request(now-61000),request(now+61000)])expect(api.signedRequest(req,now)).toBeNull();
   const changed=api.signedRequest(request(now,{'x-max-device':randomUUID()}),now)!;
   expect(api.matchesProof(changed,modulus)).toBe(false);
   expect(api.matchesProof(api.signedRequest(request(now),now)!,modulus)).toBe(true);
 });
 it('envia os dois mapas sem dados de empresas e sem credenciais',()=>{
   const result=api.maxContext(id,new Date());
   expect(result.identity.scope).toBe('platform.catalog.read');
   expect(result.panels.some(p=>p.path==='/admin/max')).toBe(true);
   expect(result.panels.some(p=>p.path==='/dashboard/voz')).toBe(true);
   expect(result.panels.filter(p=>p.mode==='client').some(p=>p.path.startsWith('/dashboard/api-'))).toBe(false);
   for(const item of result.panels)expect(Object.keys(item).sort()).toEqual(['aliases','group','label','mode','path']);
 });
 it('exige administrador atual e consumo atômico da assinatura',async()=>{
   let admin=false,last=0,revoked=false;
   const from=vi.fn((table:string)=>{
     let update=false;
     const chain={
       select:()=>chain,eq:()=>chain,is:()=>chain,gt:()=>chain,lt:()=>chain,
       update:()=>{update=true;return chain},
       maybeSingle:async()=>{
         if(table==='profiles')return {data:admin?{id:'actor'}:null};
         if(revoked)return {data:null};
         if(!update)return {data:{actor_id:'actor',public_modulus:modulus}};
         if(last++)return {data:null};
         return {data:{id}};
       }
     };return chain;
   });
   const route=serverModuleHarness<typeof import('@/app/api/internal/max/context/route')>('src/app/api/internal/max/context/route.ts',{
     '@/lib/max-internal':api,'@/lib/supabase/service':{createServiceClient:()=>({from})}
   });
   expect((await route.POST(new Request(url,{method:'POST'}))).status).toBe(401);
   expect(from).not.toHaveBeenCalled();
   const req=request(Date.now());
   expect((await route.POST(req)).status).toBe(401);
   admin=true;
   expect((await route.POST(req)).status).toBe(200);
   expect((await route.POST(req)).status).toBe(401);
   revoked=true;
   expect((await route.POST(request(Date.now()+1))).status).toBe(401);
   expect(new Set(from.mock.calls.map(([name])=>name))).toEqual(new Set(['max_internal_identity','profiles']));
 });
});

describe("Controle por computador",()=>{
  it("aceita o material público de vínculo, sem confiar no perfil informado",()=>{
    expect(api.parseMaxEnrollment(JSON.stringify({device:id,modulus,full_access:true}))).toEqual({id,public_modulus:modulus});
    expect(api.parseMaxEnrollment(JSON.stringify({device:id,modulus:"invalid"}))).toBeNull();
  });
  it("separa preços, créditos, infraestrutura, consulta e envio social",()=>{
    const restricted={operations_enabled:true,allowed_actions:["resource:leads","plans","social_overview"]};
    expect(api.maxAllows(restricted,"resources","plans")).toBe(true);
    expect(api.maxAllows(restricted,"resources","leads")).toBe(true);
    expect(api.maxAllows(restricted,"resources","payments")).toBe(false);
    for(const action of ["capacity","grant","social_publish","block_access","confirm"]){
      expect(api.maxAllows(restricted,action)).toBe(false);
      expect(api.maxAllows({...restricted,full_access:true},action)).toBe(true);
      expect(api.maxAllows({operations_enabled:false,full_access:true},action)).toBe(false);
    }
  });
});

describe('Max na Escola, nos agentes e no tráfego',()=>{
  const parse=(input:Record<string,unknown>)=>{
    const body=JSON.stringify(input);
    return api.parseMaxOperation(body,createHash('sha256').update(body).digest('base64url'));
  };
  it('aceita as novas operações com os campos esperados',()=>{
    expect(parse({action:'school',activityId:'corretor_imoveis'})).not.toBeNull();
    expect(parse({action:'school_save',roleId:'support',activityId:'pizzaria_delivery',status:'training',skills:[],knowledge:'x'})).not.toBeNull();
    expect(parse({action:'agents_watch'})).not.toBeNull();
    expect(parse({action:'meta_ads',query:'campaigns'})).not.toBeNull();
    expect(parse({action:'meta_campaign',op:'create_paused',executionId:randomUUID()})).not.toBeNull();
    expect(parse({action:'google_ads'})).not.toBeNull();
    expect(parse({action:'catalog'})).not.toBeNull();
    expect(parse({action:'catalog_save',roleId:'blog',level:'pleno',minPlan:'pro',monthlyCreditCap:300,priceBrlMonth:49})).not.toBeNull();
    expect(parse({action:'catalog_save',kind:'package',slug:'editorial',minPlan:'pro',monthlyCreditCap:600})).not.toBeNull();
  });
  it('recusa ativar campanha, situação inválida e Escola por empresa',()=>{
    expect(parse({action:'meta_campaign',op:'activate',executionId:randomUUID()})).toBeNull();
    expect(parse({action:'school_save',roleId:'support',activityId:'pizzaria_delivery',status:'publicado'})).toBeNull();
    expect(parse({action:'school',organizationId:randomUUID()})).toBeNull();
    expect(parse({action:'meta_ads',query:'delete'})).toBeNull();
    expect(parse({action:'catalog_save',roleId:'blog',level:'master',minPlan:'pro',monthlyCreditCap:1})).toBeNull();
    expect(parse({action:'catalog_save',roleId:'blog',level:'pleno',minPlan:'trial',monthlyCreditCap:1})).toBeNull();
  });
  it('lista as permissões novas para o painel Max interno',()=>{
    for(const k of ['school','school_save','catalog','catalog_save','agents_watch','meta_campaign','google_ads'])expect(api.maxActions[k]).toBeTruthy();
  });
});
