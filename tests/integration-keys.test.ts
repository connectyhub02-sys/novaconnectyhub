import {beforeEach, expect, it, vi} from "vitest";
import {POST} from "@/app/api/dashboard/official-api/route";
import { officialApiScopes } from "@/lib/connectyhub-api/official-policy";
const state=vi.hoisted(()=>({workspace:vi.fn(),db:vi.fn(),insert:vi.fn(),audit:vi.fn()}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:state.workspace}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:state.db}));
vi.mock("@/lib/billing/access-control",()=>({}));
vi.mock("@/lib/ai-api/webhook-transport",()=>({}));
vi.mock("@/lib/security/same-origin-request",()=>({isSameOriginRequest:()=>true}));
vi.mock("@/lib/connectyhub-api/gateway",()=>({GatewayHttpError:class extends Error {
  constructor(public status:number,public code:string,message:string){super(message);}
}}));
beforeEach(()=>{
  vi.clearAllMocks();
  state.workspace.mockResolvedValue({user:{id:"issuer"},profile:{isPlatformAdmin:true}});
  state.db.mockReturnValue({from:(table:string)=>{
    const q={select:()=>q,neq:()=>q,eq:()=>q,order:()=>({data:[{id:"project",organization_id:"org",status:"active"}]}),
      maybeSingle:()=>({data:{enabled:true}}),insert:table==="connectyhub_api_keys"?state.insert:state.audit};
    return q;
  }});
  state.insert.mockResolvedValue({});
  state.audit.mockResolvedValue({});
});
const issue=(options:object={})=>{
  const origin=new URL(process.env.NEXT_PUBLIC_APP_URL||process.env.APP_URL||"https://www.connectyhub.com.br").origin;
  return POST(new Request(origin+"/api/dashboard/official-api?admin=1",{method:"POST",headers:{origin},
    body:JSON.stringify({action:"create_key",client_id:"project",...options})}));
};
it("rejects company admins, empty or mixed keys and read-only escalation",async()=>{
  state.workspace.mockResolvedValueOnce({profile:{isPlatformAdmin:false}});
  expect((await issue()).status).toBe(403);
  for(const integration_scopes of [[],["bing:read","meta:read"],["youtube:publish"],["google:tagmanager:publish"]])
    expect((await issue({integration_scopes,read_only:true})).status).toBe(400);
  expect(state.insert).not.toHaveBeenCalled();
});
it("creates a dedicated key bound to the selected project, auditing only permissions",async()=>{
  const response=await issue({integration_scopes:["bing:read"],organization_id:"other"});
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  const secret=(await response.json()).secret;
  expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({scopes:["bing:read"],organization_id:"org",client_id:"project",created_by:"issuer"}));
  expect(state.audit).toHaveBeenCalledWith(expect.objectContaining({metadata:{organization_id:"org",scopes:["bing:read"]}}));
  expect(JSON.stringify([state.insert.mock.calls,state.audit.mock.calls])).not.toContain(secret);
});
it("does not change the default legacy key",async()=>{
  expect((await issue()).status).toBe(200);
  expect(state.insert).toHaveBeenCalledWith(expect.objectContaining({scopes:[...officialApiScopes]}));
});
