import {describe,it,expect} from 'vitest';
import {commerceDatabase} from './helpers/commerce-database';
import {serverModuleHarness} from './helpers/server-module-harness';
import type * as Reconciliation from '../src/lib/ai-api/reconciliation';

describe('Reservation recovery sweep',()=>{
  it('passes review-only cases and keeps processing when earlier rows disappear',async()=>{
    const at='2026-01-01T00:00:00.000Z';
    const rows=Array.from({length:203},(_,i)=>({id:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`,updated_at:at,status:'uncertain',execution_kind:'generation',result_snapshot:null,reserved_credits:2}));
    const db=commerceDatabase({ai_requests:rows});const seen:string[]=[];
    const api=serverModuleHarness<typeof Reconciliation>('src/lib/ai-api/reconciliation.ts',{
      './gateway':{rpc:async(_client:unknown,name:string,args:{p_request:string})=>{
        expect(name).toBe('release_stale_ai_reservation');seen.push(args.p_request);
        if(seen.length<=100)return {released:false,reason:'evidence_requires_review'};
        const row=db.tables.ai_requests.find(r=>r.id===args.p_request)!;row.status='failed';row.reserved_credits=0;
        return {released:true,credits:2};
      }},
    });
    expect(await api.releaseStaleAiReservations(db.client as never)).toEqual({released:103,credits:206,review:100});
    expect(new Set(seen).size).toBe(203);
  });
  it('does not silently report success when a release fails and still examines other rows',async()=>{
    const rows=['a','b'].map(id=>({id,updated_at:'2026-01-01T00:00:00.000Z',status:'uncertain',execution_kind:'generation',result_snapshot:null,reserved_credits:2}));
    const db=commerceDatabase({ai_requests:rows});let calls=0;
    const api=serverModuleHarness<typeof Reconciliation>('src/lib/ai-api/reconciliation.ts',{'./gateway':{rpc:async()=>{calls++;if(calls===1)throw new Error('connection lost');return {released:true,credits:2};}}});
    await expect(api.releaseStaleAiReservations(db.client as never)).rejects.toThrow('1 falhas; 1 liberadas');
    expect(calls).toBe(2);
  });
});
