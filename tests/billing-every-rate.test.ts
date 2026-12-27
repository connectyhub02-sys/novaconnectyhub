import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({})}));
import {catalogProviderCost,loadEveryRate} from '@/lib/billing/admin-catalog';

it('lê todas as tarifas quando passam de uma página do banco',async()=>{
  const all=Array.from({length:1061},(_,i)=>({id:String(i)})),ranges:number[][]=[];
  const query={select:()=>query,order:()=>query,range:async(a:number,b:number)=>{ranges.push([a,b]);return {data:all.slice(a,b+1),error:null};}};
  const result=await loadEveryRate({from:()=>query} as never);
  expect(result.data).toHaveLength(1061);expect(ranges).toEqual([[0,999],[1000,1999]]);
});

afterEach(()=>vi.restoreAllMocks());
const now=Date.parse('2026-12-27'),rate=(over:object)=>({id:'r',cost_center_id:'c',model_id:'m',plan_code:null,unit:'character',provider_cost_per_unit:'0.0006',active:true,effective_from:null,effective_to:null,metadata:{},...over}) as never;
it('tarifa vencida ligada a outra vencida não derruba o Financeiro',()=>{
  const source=rate({id:'s',effective_to:'2026-12-20'}),old=rate({effective_to:'2026-12-20',metadata:{provider_cost_source_rate_id:'s'}});
  expect(catalogProviderCost(old,[source,old],now)).toEqual({providerCostPerUnit:0.0006});
});
it('tarifa em vigor usa o custo da origem e, sem origem, aparece com o próprio custo e fica registrada',()=>{
  const log=vi.spyOn(console,'error').mockImplementation(()=>{}),source=rate({id:'s',provider_cost_per_unit:'0.0009'}),current=rate({metadata:{provider_cost_source_rate_id:'s'}});
  expect(catalogProviderCost(current,[source,current],now)).toMatchObject({providerCostPerUnit:0.0009});expect(log).not.toHaveBeenCalled();
  expect(catalogProviderCost(current,[current],now)).toEqual({providerCostPerUnit:0.0006});expect(log).toHaveBeenCalledOnce();
});
