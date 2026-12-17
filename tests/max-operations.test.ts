import {createHash,generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {describe,it,expect,vi} from 'vitest';
import * as api from '@/lib/max-internal';
import {serverModuleHarness} from './helpers/server-module-harness';

const keys=generateKeyPairSync('rsa',{modulusLength:2048});
const id=randomUUID();
const modulus=keys.publicKey.export({format:'jwk'}).n!;
const url='https://www.connectyhub.com.br/api/internal/max/context';
const digest=(body:string)=>createHash('sha256').update(body).digest('base64url');
function operation(input:unknown,change?:unknown){
  const stamp=Date.now();
  const hash=digest(JSON.stringify(input));
  const message=['connectyhub:max:2','POST','/api/internal/max/context',id,stamp,hash].join('\n');
  const body=JSON.stringify(change??input);
  return new Request(url,{method:'POST',body,headers:{
    'x-max-device':id,'x-max-stamp':String(stamp),'x-max-operation':hash,
    'content-length':String(Buffer.byteLength(body)),
    'x-max-proof':sign('RSA-SHA256',Buffer.from(message),keys.privateKey).toString('base64url')
  }});
}
describe('Operações privadas do Max',()=>{
 it('vincula o conteúdo completo à assinatura e separa o protocolo do catálogo',()=>{
   const req=operation({action:'balance',query:'André'});
   const proof=api.signedRequest(req,Date.now())!;
   expect(api.matchesProof(proof,modulus)).toBe(true);
   expect(api.matchesProof({...proof,operation:null},modulus)).toBe(false);
   expect(api.matchesProof({...proof,operation:digest('other')},modulus)).toBe(false);
 });
 it('impede consulta de relatório global como se fosse de uma única empresa e rejeita ações arbitrárias',()=>{
   for(const input of [{action:'sql'},{action:'dashboard',organizationId:randomUUID()},{action:'grant',organizationId:'*'}]){
     const body=JSON.stringify(input);
     expect(api.parseMaxOperation(body,digest(body))).toBeNull();
   }
 });
 it('o catálogo não basta para ler carteira, preparar crédito ou executar relatórios',async()=>{
   let enabled=false;
   const rpc=vi.fn(async()=>({data:{total:1},error:null}));
   const maxReport=vi.fn(async()=>({users:8}));
   const from=(table:string)=>{
     const chain={
       select:()=>chain,eq:()=>chain,is:()=>chain,gt:()=>chain,lt:()=>chain,update:()=>chain,
       maybeSingle:async()=>({data:table==='profiles'?{id:'actor'}:{id,actor_id:'actor',public_modulus:modulus,operations_enabled:enabled,full_access:true}})
     };return chain;
   };
   const {POST}=serverModuleHarness<typeof import('@/app/api/internal/max/context/route')>('src/app/api/internal/max/context/route.ts',{
     '@/lib/max-internal':api,'@/lib/supabase/service':{createServiceClient:()=>({from,rpc})},'@/lib/max-reports':{maxReport}
   });
   const input={action:'balance',query:'André'};
   for(const action of ['balance','grant','seo'])expect((await POST(operation({action}))).status).toBe(401);
   enabled=true;
   expect((await POST(operation(input,{action:'grant',amount:90}))).status).toBe(401);
   expect(rpc).not.toHaveBeenCalled();expect(maxReport).not.toHaveBeenCalled();
   const res=await POST(operation(input));
   expect(res.headers.get('cache-control')).toContain('no-store');
   expect(await res.json()).toMatchObject({device:id,action:'balance',result:{total:1}});
   expect(rpc).toHaveBeenCalledWith('max_internal_operation',expect.objectContaining({p_input:input,p_device:id}));
   expect((await POST(operation({action:'analytics'}))).status).toBe(200);
   expect(maxReport).toHaveBeenCalledTimes(1);
   const organizationId=randomUUID(),agentId=randomUUID(),receiptId=randomUUID();
   for(const control of [{action:'block_access',organizationId},{action:'unblock_access',organizationId},
     {action:'customer_state',organizationId},{action:'agent_power',organizationId,agentId,enabled:false},
     {action:'confirm_control',receiptId},{action:'control_receipt',receiptId}]){
     expect((await POST(operation(control))).status).toBe(200);
     expect(rpc).toHaveBeenLastCalledWith('max_internal_control',expect.objectContaining({p_input:control,p_device:id}));
   }
   for(const bad of [{action:'block_access'},{action:'agent_power',agentId,enabled:'false'},{action:'confirm_control',receiptId,organizationId}]){
     expect((await POST(operation(bad))).status).toBe(401);
   }
   for(const action of ['pricing','edit_price','confirm_price','price_receipt']){
     expect((await POST(operation({action,organizationId:randomUUID()}))).status).toBe(401);
     const payload=action==='confirm_price'||action==='price_receipt'?{action,receiptId}:{action};
     expect((await POST(operation(payload))).status).toBe(200);
     expect(rpc).toHaveBeenLastCalledWith('max_internal_prices',expect.objectContaining({p_input:payload,p_device:id}));
   }
   expect((await POST(operation({action:'panel_edit'}))).status).toBe(401);
 });
});
