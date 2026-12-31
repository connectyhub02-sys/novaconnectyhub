import { expect,it } from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
it.each([['sending',undefined,'uncertain'],['processing','456','processing']] as const)('handles Facebook %s without losing the receipt',async(phase,id,expected)=>{
 const delivery={id:'delivery',organization_id:'own',post_id:'post',target:'facebook',progress:{facebookVideo:{phase,id}},lease_id:'lease',attempts:1,created_at:new Date().toISOString()};
 const writes:Record<string,unknown>[]=[];
 const client={rpc:async()=>({data:[delivery]}),from:(table:string)=>{
  const query={select:()=>query,eq:()=>query,update:(v:Record<string,unknown>)=>{writes.push(v);return query;},single:async()=>({data:{draft:{facebookFormat:'video'},state:'approved'}}),maybeSingle:async()=>({data:{id:table}})};return query;
 }};
 class PublishError extends Error{}
 const publishing=serverModuleHarness<typeof import('../src/lib/social/publishing')>('src/lib/social/publishing.ts',{'./post-comments': { keepPostComments: async () => undefined },
 '@/lib/supabase/service':{createServiceClient:()=>client},
 '@/lib/meta/organic-publishing-access':{assertOrganicPublishingAccess:async()=>{}},
 '@/lib/billing/contract-access':{assertContractAccess:async()=>{}},
 './publishing-policy':{parseSocialDraft:(x:unknown)=>x,videoBlocks:()=>[],destinationMediaId:()=> 'media'},
 './media':{socialMedia:async()=>({check:{}})},
 './publishers':{PublishError,advanceSocialDelivery:async()=>{throw Error('Interrupted');}},
 });
 expect(await publishing.processSocialDeliveries()).toEqual([{id:'delivery',status:expected}]);
 expect(writes.at(-1)).toMatchObject({status:expected,progress:delivery.progress});
});
