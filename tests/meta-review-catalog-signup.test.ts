import { expect,it,vi,afterEach } from "vitest";
import { NextRequest,NextResponse } from "next/server";
import { serverModuleHarness } from "./helpers/server-module-harness";

afterEach(()=>vi.unstubAllEnvs());
function setup(catalogReview:boolean){
 const insert=vi.fn(async()=>({error:null}));
 const client={from:()=>({insert})};
 class OfficialAccessError extends Error{constructor(message:string,public status:number){super(message);}}
 const route=serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/meta/whatsapp/signup/route")>("src/app/api/dashboard/integrations/meta/whatsapp/signup/route.ts",{
  "next/server":{NextResponse},
  "@/lib/meta/whatsapp-auth":{OfficialAccessError,officialAccess:async()=>({client,catalogReview,actorId:"user",organizationId:"test"})},
  "@/lib/meta/whatsapp-cloud":{officialSettings:async()=>({appId:"app",signupConfigId:"default",graphVersion:"v1"})},
  "@/lib/meta/oauth-state":{createMetaOAuthState:()=>"state",hashMetaOAuthState:()=>"hash"},
  "@/lib/meta/whatsapp-signup-mode":{officialSignupMode:()=>"cloud"}
 },[],{process});
 return (action="start",wabaId?:string)=>route.POST(new NextRequest("https://example.com/api/dashboard/integrations/meta/whatsapp/signup",{method:"POST",body:JSON.stringify({action,wabaId})}));
}
it("does not request catalog access from ordinary accounts",async()=>{
 vi.stubEnv("META_REVIEW_TEST_WABA","demo");
 vi.stubEnv("META_REVIEW_LOGIN_CONFIG_ID","review");
 expect(await (await setup(false)()).json()).toMatchObject({configId:"default"});
 expect(await (await setup(true)()).json()).toMatchObject({configId:"review"});
 expect((await setup(true)("finish","another")).status).toBe(403);
 vi.stubEnv("META_REVIEW_LOGIN_CONFIG_ID",undefined);
 expect((await setup(true)()).status).toBe(422);
});
