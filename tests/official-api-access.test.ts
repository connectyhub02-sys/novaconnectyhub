import {expect,it,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import * as crypto from "node:crypto";
import * as policy from "../src/lib/connectyhub-api/official-policy";
import * as whatsappPolicy from "../src/lib/meta/whatsapp-policy";
import * as authenticationPolicy from "../src/lib/meta/authentication-policy";
class GatewayHttpError extends Error {constructor(public status:number,public code:string,message:string){super(message);}}
function fixture({enabled=true,grant=true,foreignKey=false,replay=false}={}) {
 const updates:unknown[]=[];
 const db={from(table:string){const filters:Record<string,unknown>={};const q={select:()=>q,eq:(k:string,v:unknown)=>{filters[k]=v;return q;},update:(v:unknown)=>{updates.push(v);return q;},maybeSingle:async()=>({data:table==="connectyhub_official_api_projects"?{enabled}:table==="connectyhub_official_api_grants"?grant&&filters.phone_number_id==="123456"?{phone_number_id:"123456"}:null:null,error:null}),single:async()=>({data:{owner_id:"owner"},error:null}),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(resolve)};return q;},rpc:vi.fn(async()=>({data:{id:"11111111-1111-4111-8111-111111111111",replay,status:"accepted",result:replay?{id:"old",status:"accepted"}:null},error:null}))};
 const auth={client:db,apiClient:{id:"project",organization_id:"org"},apiKey:{id:"key",organization_id:foreignKey?"foreign":"org"}};
 const authenticate=vi.fn(async()=>auth),send=vi.fn(async()=>({id:"message",status:"accepted"})),lookup=vi.fn(async()=>({organization_id:"org",phone_number_id:"123456",webhook_subscribed:true,permissions:["whatsapp_business_management","whatsapp_business_messaging"]}));
 const mod=serverModuleHarness<typeof import("../src/lib/connectyhub-api/official")>("src/lib/connectyhub-api/official.ts",{
  "node:crypto":crypto,"@/lib/meta/whatsapp-policy":whatsappPolicy,"@/lib/meta/authentication-policy":authenticationPolicy,"./gateway":{authenticateGatewayRequest:authenticate,GatewayHttpError,recordUsageEvent:async()=>{}},"./official-policy":policy,"./official-request":{limitedOfficialBody:async(request:Request)=>new Uint8Array(await request.arrayBuffer())},
  "@/lib/meta/whatsapp-cloud":{officialConnection:lookup,sendOfficialMessage:send,MetaCloudError:class extends Error{},createOfficialTemplate:async()=>({id:"template",status:"PENDING"})},"@/lib/meta/whatsapp-payment":{assertOfficialPaymentReady:async()=>{}},
 },[],{TextDecoder,process:{env:{CREDENTIAL_ENCRYPTION_KEY:"test-only"}}});
 return {mod,auth:auth as never,authenticate,send,lookup,db,updates};
}
it("refuses disabled projects and ungranted numbers before reading provider credentials",async()=>{
 for(const config of [{enabled:false},{grant:false},{foreignKey:true}]){const f=fixture(config);await expect(f.mod.officialApiConnection(f.auth,"123456")).rejects.toMatchObject({status:403});expect(f.lookup).not.toHaveBeenCalled();}
 const f=fixture();await expect(f.mod.officialApiConnection(f.auth,"999999")).rejects.toMatchObject({status:403});expect(f.lookup).not.toHaveBeenCalled();
});
it("scopes sends to the key's project and never accepts organization overrides",async()=>{
 const f=fixture();const request=new Request("https://example.test/api/v1/whatsapp/messages",{method:"POST",headers:{"Idempotency-Key":"request-123456"},body:JSON.stringify({connection_id:"123456",organization_id:"foreign",type:"text",to:"5511999990000",text:"Olá"})});
 await f.mod.officialApiRequest(request,"messages");expect(f.authenticate).toHaveBeenCalledWith(request,["whatsapp:messages:send"]);expect(f.db.rpc).toHaveBeenCalledWith("claim_official_api_operation",expect.objectContaining({p_org:"org",p_client:"project",p_key:"key"}));expect(f.send).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({organization_id:"org"}),expect.anything(),expect.anything(),expect.anything());
});
it("idempotent replays do not reexecute transport",async()=>{
 const f=fixture({replay:true});const result=await f.mod.officialApiRequest(new Request("https://example.test/api/v1/whatsapp/messages",{method:"POST",headers:{"Idempotency-Key":"request-123456"},body:JSON.stringify({connection_id:"123456",type:"text",to:"5511999990000",text:"Olá"})}),"messages");
 expect(result).toMatchObject({id:"old",status:"accepted"});expect(f.send).not.toHaveBeenCalled();
});
