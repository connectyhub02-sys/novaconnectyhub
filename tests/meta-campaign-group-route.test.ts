import {expect,it,vi} from 'vitest';
import {NextRequest,NextResponse} from 'next/server';
import {campaignAttempts} from '../src/lib/meta/campaign-groups';
import {serverModuleHarness} from './helpers/server-module-harness';
class AccessError extends Error{constructor(public status:number){super('Denied');}}
function fixture(denied=false){
 const child={id:'recovery',phone_number_id:'12345',template_snapshot:{id:'child-template'}};
 const parent={id:'original',phone_number_id:'12345',template_snapshot:{id:'original-template'},recoveries:[child]};
 const rpc=vi.fn(async()=>({data:{campaigns:[parent],total:1,page:2,pageSize:12},error:null}));
 const images=vi.fn(async(_client:unknown,_connection:unknown,templates:{id:string}[])=>templates.map(t=>({...t,image:'stored-'+t.id})));
 const route=serverModuleHarness<typeof import('../src/app/api/dashboard/integrations/meta/whatsapp/route')>('src/app/api/dashboard/integrations/meta/whatsapp/route.ts',{
  'next/server':{NextResponse},'@/lib/meta/campaign-groups':{campaignAttempts},
  '@/lib/meta/whatsapp-auth':{OfficialAccessError:AccessError,officialAccess:async()=>{if(denied)throw new AccessError(401);return{client:{rpc},organizationId:'owned',actorId:'user'};}},
  '@/lib/meta/whatsapp-cloud':{officialConnection:async()=>({phone_number_id:'12345'})},
  '@/lib/meta/template-media':{attachTemplateImages:images},
  '@/lib/meta/account-capacity':{officialAccountCapacity:async()=>[]},
 },[],{Error});return{route,rpc,images};
}
it('loads grouped campaigns for the authorized tenant and hydrates nested review media',async()=>{
 const f=fixture(),r=await f.route.GET(new NextRequest('https://app.test/api?view=campaigns&page=2&organizationId=foreign'));
 expect(r.status).toBe(200);expect(f.rpc).toHaveBeenCalledWith('meta_whatsapp_campaign_group_page',{p_org:'owned',p_page:2,p_query:'',p_status:'',p_sender:''});
 const data=await r.json();expect(data.campaigns).toHaveLength(1);expect(data.campaigns[0].recoveries[0].template_snapshot.image).toBe('stored-child-template');
 expect(data.campaigns[0].template_snapshot.image).toBe('stored-original-template');expect(f.images).toHaveBeenCalledTimes(1);
 expect(r.headers.get('cache-control')).toBe('private, no-store');
});
it('authorizes access before any group or media query',async()=>{
 const f=fixture(true);expect((await f.route.GET(new NextRequest('https://app.test/api?view=campaigns&page=1'))).status).toBe(401);
 expect(f.rpc).not.toHaveBeenCalled();expect(f.images).not.toHaveBeenCalled();
});
