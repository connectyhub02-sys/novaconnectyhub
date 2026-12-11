import {it,expect,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import type * as Module from '../src/lib/meta/campaign-capacity';
import type {AccountCapacity} from '../src/lib/meta/account-capacity-policy';
const account=():AccountCapacity=>({id:'business:123',identified:true,limit:250,unlimited:false,blocked:false,limitReached:false,observedRecipients:249,pendingRecipients:0,availableEstimate:1,observedAt:null,usageAt:null,issues:[],errors:[],numbers:[{id:'phone1',label:'One',quality:'GREEN',state:'AVAILABLE'},{id:'phone2',label:'Two',quality:'GREEN',state:'AVAILABLE'}]});
const load=vi.fn(async()=>[account()]);
const mod=serverModuleHarness<typeof Module>('src/lib/meta/campaign-capacity.ts',{'./account-capacity':{officialAccountCapacity:load}});
it('waits on exhausted or unknown capacity, but keeps other account restrictions manual',()=>{
 const now=Date.parse('2026-12-10T17:00:00Z');
 expect(mod.capacityPause(account(),0,now)).toBeNull();
 const wait=mod.capacityPause({...account(),availableEstimate:0,blocked:true,limitReached:true,nextObservedReleaseAt:'2026-12-10T17:20:00Z'},0,now)!;
 expect(wait).toMatchObject({auto_resume:true,pause_code:'meta_capacity_wait',retry_after:'2026-12-10T17:20:00.000Z'});
 expect(mod.capacityPause({...account(),availableEstimate:0,nextObservedReleaseAt:'2026-12-10T17:20:00Z'},8,now)?.retry_after).toBe('2026-12-10T17:20:00.000Z');
 expect(mod.capacityPause(undefined,0,now)).toMatchObject({auto_resume:true,pause_code:'meta_capacity_check'});
 expect(mod.capacityPause({...account(),blocked:true},0,now)).toMatchObject({auto_resume:false,pause_code:'meta_account_restricted'});
 expect(mod.capacityPause({...account(),availableEstimate:0,nextObservedReleaseAt:'2026-12-09T17:20:00Z'},0,now)?.retry_after).toBe('2026-12-10T17:05:00.000Z');
});
it('shares the same conservative capacity budget between numbers in a business and reads once per batch',async()=>{
 load.mockClear();const gate=mod.campaignCapacityGate({} as never);
 const first=await gate('org','phone1');expect(first.pause).toBeNull();first.reserve();
 expect((await gate('org','phone2')).pause?.pause_code).toBe('meta_capacity_wait');
 expect(load).toHaveBeenCalledTimes(1);
 expect((await gate('org','unknown')).pause?.pause_code).toBe('meta_capacity_check');
});
it('waits for the full capacity forecast instead of waking every hour',()=>{
 const now=Date.parse('2026-12-11T15:27:00Z'),forecast='2026-12-11T23:01:20Z';
 for(const attempts of [0,2,8]){
  const wait=mod.capacityPause({...account(),availableEstimate:0,nextObservedReleaseAt:forecast},attempts,now)!;
  expect(wait).toMatchObject({auto_resume:true,pause_code:'meta_capacity_wait',retry_after:'2026-12-11T23:01:20.000Z'});
 }
 // An estimate is still a gate: recheck at the deadline, and wait again if still full.
 expect(mod.capacityPause({...account(),availableEstimate:0,nextObservedReleaseAt:forecast},2,Date.parse(forecast))?.retry_after).toBe('2026-12-11T23:06:20.000Z');
 expect(mod.capacityPause({...account(),availableEstimate:1},2,Date.parse(forecast))).toBeNull();
});
it('fails closed when account lookup is unavailable',async()=>{
 load.mockRejectedValueOnce(new Error('network'));const gate=mod.campaignCapacityGate({} as never);
 expect((await gate('org','phone1')).pause).toMatchObject({auto_resume:true,pause_code:'meta_capacity_check'});
});
