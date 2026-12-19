import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GET, POST } from "@/app/api/v1/integrations/[service]/route";
import { integrationGuide, integrationOpenApi } from "@/lib/connectyhub-api/integration-documentation";
import { IntegrationApiDocs } from "@/components/connectyhub-os/integration-api-docs";
import { integrationRoutes, requiredIntegrationScopes, selectedIntegrationScopes, type IntegrationRoute } from "@/lib/connectyhub-api/integration-policy";
import { GET as guide } from "@/app/admin/documentacao/integracoes/guide.md/route";
import { GET as spec } from "@/app/admin/documentacao/integracoes/openapi.json/route";

const m = vi.hoisted(()=>({
  authenticate:vi.fn(), actor:vi.fn(), enabled:vi.fn(), rpc:vi.fn(), report:vi.fn(), approval:vi.fn(), save:vi.fn(),
  upload:vi.fn(),sync:vi.fn(),merchant:vi.fn(),insights:vi.fn(),from:vi.fn(), grant:vi.fn(), post:vi.fn(), admin:vi.fn(), token:vi.fn(), publishGtm:vi.fn(), lease:vi.fn(),
}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin-auth",()=>({requirePlatformAdmin:m.admin}));
vi.mock("@/lib/connectyhub-api/gateway",()=>({
  authenticateGatewayRequest:m.authenticate,
  GatewayHttpError:class extends Error { constructor(public status:number,public code:string,message:string){super(message);} },
  formatGatewayError:(e:Error & {status?:number;code?:string})=>({status:e.status??500,body:{error:{code:e.code,message:e.message}}}),
}));
vi.mock("@/lib/connectyhub-api/meta-actor",()=>({metaApiActor:m.actor}));
vi.mock("@/lib/connectyhub-api/official",()=>({officialApiProject:m.enabled}));
vi.mock("@/lib/billing/access-control",()=>({assertOrganizationFeatureAccess:m.grant}));
vi.mock("@/lib/meta/organic-publishing-access",()=>({assertOrganicPublishingAccess:m.grant}));
vi.mock("@/lib/billing/publishing-service-access",()=>({assertPublishingWrite:vi.fn(),assertPublishingContract:vi.fn()}));
vi.mock("@/lib/analytics/organization-analytics",()=>({organizationAnalyticsToken:m.token,organizationAnalyticsReport:m.report}));
vi.mock("@/lib/google/services-store",()=>({withServiceLease:m.lease}));
vi.mock("@/lib/google/tagmanager-service",()=>({publishGtm:m.publishGtm}));
vi.mock("@/lib/client-os/guided-oauth",()=>({}));
vi.mock("@/lib/google/merchant-platform",()=>({merchantServiceAuthorization:m.merchant}));
vi.mock("@/lib/google/merchant-service",()=>({syncMerchantProducts:m.sync}));
vi.mock("@/lib/bing/api",()=>({}));
vi.mock("@/lib/bing/storage",()=>({}));
vi.mock("@/lib/social/media",()=>({maxVideoBytes:16,uploadSocialVideo:m.upload}));
vi.mock("@/lib/social/provider-content",()=>({readProviderContent:m.post,readProviderInsights:m.insights,missingVideoReason:"missing"}));
vi.mock("@/lib/social/publishing",()=>({approveSocialPost:m.approval,saveSocialDraft:m.save}));
vi.mock("@/lib/inngest/client",()=>({inngest:{send:vi.fn()}}));

const db={rpc:m.rpc,from:m.from}, auth={client:db,apiClient:{organization_id:"org",id:"project"},apiKey:{id:"key"}};
const id="10000000-0000-4000-8000-000000000001";
const confirm={confirm:true,postId:id,revision:3,accountId:"account",connectionId:id};
function fakeRow(data:unknown) {
  const q={select:vi.fn(()=>q),eq:vi.fn(()=>q),maybeSingle:vi.fn(async()=>({data}))};
  m.from.mockReturnValue(q);
  return q;
}
beforeEach(()=>{
  vi.resetAllMocks();
  m.authenticate.mockResolvedValue(auth);
  m.actor.mockResolvedValue({userId:"issuer"});
  m.rpc.mockResolvedValue({data:{id:"operation",replay:false}});
  m.token.mockResolvedValue({token:"secret",integration:{id:"grant",updated_at:"a",metadata:{analytics_property_id:"123"}}});
});
function call(service:string,body?:object,key="example-key") {
  const method=body?"POST":"GET";
  const request=new Request("https://example.org/api/v1/integrations/"+service,{method,headers:{"Content-Type":"application/json","Idempotency-Key":key},body:body&&JSON.stringify(body)});
  return (body?POST:GET)(request,{params:Promise.resolve({service:service.split("?")[0]})});
}
it("separates new keys from existing Meta scopes and rejects ambiguous requests",async()=>{
  for(const bad of [[],["meta:read"],["youtube:publish"],["__proto__"],["x:publish"]])
    expect(()=>selectedIntegrationScopes(bad,true)).toThrow();
  expect(selectedIntegrationScopes(["bing:read","bing:read"],true)).toEqual(["bing:read"]);
  expect(requiredIntegrationScopes("merchant-sync")).toEqual(["google:merchant:sync","google:merchant:read"]);
  for (const path of ["x","threads","linkedin","tiktok","adsense","constructor"]) expect((await call(path)).status).toBe(404);
  expect((await call("analytics",{})).status).toBe(405);
  expect((await call("analytics?companyId=foreign")).status).toBe(400);
  expect((await call("bing?days=90&days=7")).status).toBe(400);
  expect((await call("youtube-draft",{targets:["x"]})).status).toBe(400);
  expect((await call("youtube-approve",confirm,"")).status).toBe(400);
  expect(m.rpc).not.toHaveBeenCalled();
});
it("uses the project, org, billing guard and selected GA4 grant and suppresses credentials",async()=>{
  const q=fakeRow({status:"connected",updated_at:"a"});
  m.report.mockResolvedValue({views:31});
  const res=await call("analytics");
  expect(await res.json()).toEqual({ok:true,data:{views:31}});
  expect(res.headers.get("Cache-Control")).toContain("no-store");
  expect(m.authenticate).toHaveBeenCalledWith(expect.any(Request),["google:analytics:read"]);
  expect(m.enabled).toHaveBeenCalledWith(auth);
  expect(m.grant).toHaveBeenCalledWith({client:db,organizationId:"org",featureCode:"google_ads_analytics"});
  expect(m.report).toHaveBeenCalledWith("secret","123");
  expect(q.eq).toHaveBeenCalledWith("organization_id","org");
  expect(m.rpc).toHaveBeenCalledWith("claim_meta_api_operation",expect.objectContaining({p_org:"org",p_client:"project",p_write:false}));
});
it("blocks excluded assets and drops a report when the selection changes",async()=>{
  m.token.mockResolvedValueOnce({token:"secret",integration:{metadata:{analytics_property_id:"123",resource_exclusions:{analytics:["123"]}}}});
  expect((await call("analytics")).status).toBe(409);
  expect(m.report).not.toHaveBeenCalled();
  fakeRow({status:"connected",updated_at:"changed"});
  expect((await call("analytics")).status).toBe(409);
});
it("rejects changed targets, stale revisions and cross-network drafts",async()=>{
  const q=fakeRow({revision:3,state:"draft",draft:{targets:["youtube","instagram"]}});
  expect((await call("youtube-approve",confirm)).status).toBe(409);
  expect(q.eq).toHaveBeenCalledWith("organization_id","org");
  fakeRow({revision:4,state:"draft",draft:{targets:["youtube"]}});
  expect((await call("youtube-approve",confirm)).status).toBe(409);
  expect(m.approval).not.toHaveBeenCalled();
});
it("only queues the confirmed channel and replays without another approval",async()=>{
  fakeRow({revision:3,state:"draft",draft:{targets:["youtube"]}});
  const res=await call("youtube-approve",confirm);
  expect(res.status).toBe(200);
  const result=await res.json();
  expect(result.data.state).toBe("queued");
  expect(m.approval).toHaveBeenCalledWith(db,"org","issuer",id,3,undefined,[{target:"youtube",accountId:"account",connectionId:id}]);
  m.rpc.mockResolvedValueOnce({data:{id:"operation",replay:true,result}});
  expect(await (await call("youtube-approve",confirm)).json()).toEqual(result);
  expect(m.approval).toHaveBeenCalledTimes(1);
});
it("enforces shared rate limits before the provider and sanitizes errors",async()=>{
  m.rpc.mockResolvedValueOnce({error:{message:"rate_limited"}});
  expect((await call("youtube")).status).toBe(429);
  expect(m.post).not.toHaveBeenCalled();
  m.post.mockRejectedValueOnce(Error("private-provider-token"));
  const res=await call("youtube");
  expect(res.status).toBe(422);
  expect(await res.text()).not.toContain("private-provider-token");
});
it("does not publish a different GTM version",async()=>{
  vi.stubEnv("GOOGLE_TAGMANAGER_OAUTH_VERIFIED","true");
  try {
    m.lease.mockImplementation((_db,_org,_service,task)=>task({organization_id:"org",service:"tagmanager",account_path:"accounts/123",config:{containerPath:"accounts/123/containers/456",versionPath:"v2",fingerprint:"new",ids:["G-ABCDEF"]}}));
    expect((await call("tagmanager-publish",{confirm:true,versionPath:"v1",fingerprint:"old"})).status).toBe(409);
    expect(m.publishGtm).not.toHaveBeenCalled();
  } finally {vi.unstubAllEnvs();}
});
it("keeps HTML, OpenAPI, guide and runtime scopes aligned for every method",async()=>{
  for (const name of Object.keys(integrationRoutes) as IntegrationRoute[]) {
    const [method,scope] = integrationRoutes[name];
    const html=renderToStaticMarkup(<IntegrationApiDocs selected={"integracoes/"+name}/>);
    expect(html).toContain(method+" /api/v1/integrations/"+name);
    expect(html).toContain(scope);
    expect(integrationGuide).toContain("## "+method+" /"+name+"\n");
    const op=integrationOpenApi.paths["/"+name][method.toLowerCase()];
    expect(op["x-scopes"]).toEqual(requiredIntegrationScopes(name));
    expect((await call(name,method==="GET"?{}:undefined)).status).toBe(405);
  }
  expect(Object.keys(integrationOpenApi.paths)).toHaveLength(15);
  for(const download of [guide,spec]) {
    m.admin.mockResolvedValueOnce(new Response(null,{status:403}));
    expect((await download()).status).toBe(403);
    const result=await download();
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(await result.text()).toContain("youtube-status");
  }
});

it("takes each documented operation through the scoped gateway",async()=>{
  for (const service of Object.keys(integrationRoutes) as IntegrationRoute[]) {
    m.enabled.mockRejectedValueOnce(Error("hidden connection details"));
    const res=await call(service,integrationRoutes[service][0]==="POST"?{}:undefined);
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("hidden");
    expect(m.authenticate).toHaveBeenLastCalledWith(expect.any(Request),requiredIntegrationScopes(service));
  }
  expect(m.rpc).not.toHaveBeenCalled();
});
it("checks MP4 size and channel before saving media, then creates a single-target draft",async()=>{
  const upload=(size:number)=>POST(new Request("https://example.org/api/v1/integrations/youtube-media",{
    method:"POST",body:"0000ftyp".padEnd(size,"0"),headers:{"Content-Type":"video/mp4","Idempotency-Key":"binary-test"},
  }),{params:Promise.resolve({service:"youtube-media"})});
  expect((await upload(17)).status).toBe(413);
  fakeRow({status:"reconnect"});
  expect((await upload(16)).status).toBe(409);
  expect(m.upload).not.toHaveBeenCalled();
  fakeRow({status:"connected",selected_account_id:"channel"});
  m.upload.mockResolvedValue({id});
  expect(await (await upload(16)).json()).toEqual({ok:true,data:{mediaId:id}});
  m.save.mockResolvedValue({id,revision:1});
  const res=await call("youtube-draft",{mediaId:id,title:"demo",caption:"",privacy:"private",synthetic:false,madeForKids:false});
  expect(res.status).toBe(200);
  expect(m.save).toHaveBeenCalledWith(db,"org","issuer",expect.objectContaining({targets:["youtube"]}));
});
it("returns no metrics for a video outside the channel",async()=>{
  m.insights.mockResolvedValue({ABCDEFGHIJK:{unavailableReason:"missing"}});
  expect((await call("youtube-insights?id=ABCDEFGHIJK")).status).toBe(404);
});
it("validates Merchant source and derives the store exclusively from the tenant",async()=>{
  vi.stubEnv("GOOGLE_MERCHANT_OAUTH_VERIFIED","true");
  try {
    const args={confirm:true,account:"accounts/123",source:"accounts/123/dataSources/456"};
    const row={organization_id:"org",service:"merchant",account_path:args.account,config:{dataSource:args.source}};
    const persist=vi.fn();
    m.lease.mockImplementation((_db,_org,_service,task)=>task(row,persist));
    expect((await call("merchant-sync",{...args,source:"accounts/123/dataSources/789"})).status).toBe(409);
    expect(m.sync).not.toHaveBeenCalled();
    const q={select:()=>q,eq:()=>q,single:async()=>({data:{slug:"shop",status:"active",plan_code:"scale"}})};
    m.from.mockReturnValue(q);
    m.merchant.mockResolvedValue({token:"secret",integration:{scopes:["content"]}});
    m.sync.mockResolvedValue({sent:2,removed:0,pending:0,errors:[]});
    const res=await call("merchant-sync",args,"sync-test-02");
    expect(res.status).toBe(200);
    const site="https://www.connectyhub.com.br/loja/shop";
    expect(m.sync).toHaveBeenCalledWith(db,"secret",row,site,site);
    expect(persist).toHaveBeenCalledOnce();
  } finally {vi.unstubAllEnvs();}
});
