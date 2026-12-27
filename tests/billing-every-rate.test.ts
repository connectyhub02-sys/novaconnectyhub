import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({})}));
import {loadEveryRate} from '@/lib/billing/admin-catalog';

it('lê todas as tarifas quando passam de uma página do banco',async()=>{
  const all=Array.from({length:1061},(_,i)=>({id:String(i)})),ranges:number[][]=[];
  const query={select:()=>query,order:()=>query,range:async(a:number,b:number)=>{ranges.push([a,b]);return {data:all.slice(a,b+1),error:null};}};
  const result=await loadEveryRate({from:()=>query} as never);
  expect(result.data).toHaveLength(1061);expect(ranges).toEqual([[0,999],[1000,1999]]);
});
