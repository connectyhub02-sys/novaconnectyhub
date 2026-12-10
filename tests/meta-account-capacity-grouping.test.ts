import {it,expect,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
vi.mock('server-only',()=>({}));
vi.mock('../src/lib/meta/number-insights',()=>({officialNumberInsights:vi.fn(async(_client,c)=>({business:{id:c.waba_id==='third'?'222':'111',can_send_message:'AVAILABLE'},number:{quality_rating:'GREEN',whatsapp_business_manager_messaging_limit:'TIER_250'},health:{can_send_message:'AVAILABLE'},observedAt:'2026-12-10T16:00:00Z',issues:[],errors:{}}))}));
import {officialAccountCapacity} from '../src/lib/meta/account-capacity';
it('shares one allowance between different WABAs in one portfolio without merging another portfolio',async()=>{
 const rows=[{phone_number_id:'a',waba_id:'first',status:'connected'},{phone_number_id:'b',waba_id:'second',status:'connected'},{phone_number_id:'old',waba_id:'first',status:'disconnected'},{phone_number_id:'c',waba_id:'third',status:'connected'}];
 const eq=vi.fn(async()=>({data:rows})),rpc=vi.fn(async()=>({data:{observedRecipients:10,pendingRecipients:0,observedAt:'2026-12-10T16:00:01Z',nextObservedReleaseAt:'2026-12-10T21:00:00Z'}}));
 const client={from:()=>({select:()=>({eq})}),rpc} as unknown as SupabaseClient;
 const accounts=await officialAccountCapacity(client,'tenant');
 expect(eq).toHaveBeenCalledWith('organization_id','tenant');expect(accounts).toHaveLength(2);
 expect(accounts[0]).toMatchObject({id:'business:111',limit:250,availableEstimate:240,nextObservedReleaseAt:'2026-12-10T21:00:00Z'});expect(accounts[0].numbers).toHaveLength(2);
 expect(rpc).toHaveBeenCalledWith('meta_account_capacity_usage',{p_org:'tenant',p_phones:['a','b','old']});
 expect(rpc).toHaveBeenCalledWith('meta_account_capacity_usage',{p_org:'tenant',p_phones:['c']});
});
