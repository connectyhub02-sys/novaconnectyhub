import {expect,it,vi} from "vitest";
import {NextRequest} from "next/server";
import {serverModuleHarness} from "./helpers/server-module-harness";
import {officialAssetId} from "../src/lib/meta/whatsapp-policy";
class AccessError extends Error {constructor(public status:number){super("Acesso negado");}}
function fixture(denied=false){
 const filters:Array<[string,unknown]>=[],ranges:number[][]=[];const from=vi.fn(()=>{const q={select:()=>q,eq:(k:string,v:unknown)=>{filters.push([k,v]);return q;},order:()=>q,range:async(a:number,b:number)=>{ranges.push([a,b]);return{data:[{id:"row",kind:"survey"}],error:null};}};return q;});
 const route=serverModuleHarness<typeof import('../src/app/api/dashboard/integrations/meta/whatsapp/route')>('src/app/api/dashboard/integrations/meta/whatsapp/route.ts',{"next/server":{NextResponse:Response},"@/lib/meta/whatsapp-auth":{OfficialAccessError:AccessError,officialAccess:async()=>{if(denied)throw new AccessError(401);return{client:{from},organizationId:"authorized-org"};}},"@/lib/meta/whatsapp-policy":{officialAssetId}});
 return {route,filters,ranges,from};
}
it("authorizes report reads before querying data",async()=>{const f=fixture(true);expect((await f.route.GET(new NextRequest('https://app.test/api?responses=1'))).status).toBe(401);expect(f.from).not.toHaveBeenCalled();});
it("uses only the authorized organization, validates filters and avoids shared caching",async()=>{
 const f=fixture();const response=await f.route.GET(new NextRequest('https://app.test/api?responses=1&sender=123456&kind=survey&organizationId=foreign&offset=100'));
 expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(f.filters).toEqual([['organization_id','authorized-org'],['phone_number_id','123456'],['kind','survey']]);expect(f.ranges).toEqual([[100,199]]);
 for(const query of ['offset=-1','offset=1.5','kind=unknown','sender=invalid'])expect((await f.route.GET(new NextRequest(`https://app.test/api?responses=1&${query}`))).status).toBe(422);
});

it("scopes survey responses to a campaign in the authorized organization",async()=>{
 const f=fixture();const id="00000000-0000-4000-8000-000000000001";
 expect((await f.route.GET(new NextRequest(`https://app.test/api?responses=1&campaign=${id}`))).status).toBe(200);
 expect(f.filters).toContainEqual(['organization_id','authorized-org']);expect(f.filters).toContainEqual(['campaign_id',id]);
 expect((await f.route.GET(new NextRequest('https://app.test/api?responses=1&campaign=bad'))).status).toBe(422);
});
