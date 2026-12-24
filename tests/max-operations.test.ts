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


describe('escopo privado do Max',()=>{
 it('separa leituras, edição e publicação por dispositivo',()=>{
   const scope={operations_enabled:true,allowed_actions:['social_metrics','capacity']};
   expect(api.maxAllows(scope,'social_metrics')).toBe(true);
   expect(api.maxAllows(scope,'capacity')).toBe(true);
   for(const action of ['social_group','social_publish','social_draft','plans','grant','social_overview']){
     expect(api.maxAllows(scope,action)).toBe(false);
     expect(api.maxAllows({...scope,full_access:true},action)).toBe(true);
     expect(api.maxAllows({...scope,operations_enabled:false,full_access:true},action)).toBe(false);
   }
 });
 it('não aceita outra empresa nem edição de vídeo sem revisão',()=>{
   const postId=randomUUID(),revision=1;
   for(const input of [{action:'social_groups',organizationId:id},{action:'social_scan',organizationId:id},
     {action:'social_group',organizationId:id,members:[]},{action:'social_group_confirm',organizationId:id,members:[]},
     {action:'social_groups',groupId:'*'},{action:'social_scan',offset:-1},{action:'social_metrics',individual:'false'},
     {action:'social_metrics',network:'youtube',organizationId:id},{action:'social_publish',postId},
     {action:'social_draft',postId},{action:'social_draft',postId,revision,copy:'false'},
     {action:'social_draft',postId,revision,startSec:-1},{action:'social_confirm',postId,revision,organizationId:id}]){
     const body=JSON.stringify(input);
     expect(api.parseMaxOperation(body,digest(body))).toBeNull();
   }
   for(const input of [{action:'social_groups',groupId:id},{action:'social_groups',query:'passando o tempo'},
       {action:'social_scan',offset:20},{action:'social_metrics',network:'youtube'}, {action:'social_draft',postId,revision,copy:true},
       {action:'social_draft',mediaId:postId,title:'vídeo',targets:['linkedin']},{action:'social_publish',postId,revision}]){
     const body=JSON.stringify(input);
     expect(api.parseMaxOperation(body,digest(body))).toEqual(input);
   }
 });
});
describe('retirada de créditos pelo Max',()=>{
 const parse=(input:object)=>{const body=JSON.stringify(input);return api.parseMaxOperation(body,createHash('sha256').update(body).digest('base64url'));};
 it('exige empresa e quantidade exata ou ordem explícita para todo o saldo',()=>{
   const organizationId=randomUUID(),action='remove_credits';
   expect(parse({action,organizationId,amount:10.5})).toBeTruthy();
   expect(parse({action,organizationId,removeAll:true})).toBeTruthy();
   for(const bad of [{amount:10},{organizationId},{organizationId,amount:0},{organizationId,amount:-1},{organizationId,amount:'10'},{organizationId,amount:1,removeAll:true},{organizationId,removeAll:'true'}])
     expect(parse({action,...bad})).toBeNull();
 });
 it('respeita a permissão do dispositivo',()=>{
   expect(api.maxAllows({operations_enabled:true,allowed_actions:['grant']},'remove_credits')).toBe(false);
   expect(api.maxAllows({operations_enabled:true,allowed_actions:['remove_credits']},'remove_credits')).toBe(true);
 });
});
