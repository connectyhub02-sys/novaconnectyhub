import {describe,it,expect,vi} from "vitest";
import {NextRequest,NextResponse} from "next/server";
import {serverModuleHarness} from "./helpers/server-module-harness";
import * as policy from "@/lib/google/services-policy";
import {randomUUID} from "node:crypto";
function setup(platform=false){
 const save=vi.fn(), build=vi.fn((input: {config:{scopes:string[]}})=>{void input;return "https://accounts.google.com/authorize";});
 const query={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),maybeSingle:vi.fn().mockResolvedValue({data:{scopes:["https://www.googleapis.com/auth/analytics.readonly"],metadata:{selected_customer_id:"2011480762"},status:"connected"}})};
 const route=serverModuleHarness<typeof import("../src/app/api/dashboard/integrations/google/connect/route")>("src/app/api/dashboard/integrations/google/connect/route.ts",{
 "node:crypto":{randomUUID},"next/server":{NextResponse},"@/lib/google/services-policy":policy,
 "@/lib/google/business-profile":{businessAvailable:(platform:boolean)=>platform,businessScope:"https://www.googleapis.com/auth/business.manage"},
 "@/lib/meta/company-access":{getMetaWorkspace:async()=>({profile:{isPlatformAdmin:platform},user:{id:"owner"}}),requireMetaCompanyAccess:async()=>({id:"own",role:"owner",slug:platform?"connectyhub-platform-whatsapp":"store",planCode:platform?"internal":"starter"})},
 "@/lib/billing/trial":{assertBillableAccess:async()=>{}},"@/lib/client-os/dashboard-route-scope":{resolveDashboardCompanyId:()=>"own"},"@/lib/supabase/service":{createServiceClient:()=>({from:()=>query})},
 "@/lib/client-os/guided-oauth":{getAppBaseUrl:()=>"https://example.test",loadGoogleGuidedOAuthConfig:async()=>({scopes:["https://www.googleapis.com/auth/adwords"]}),upsertGuidedOAuthConnection:save,buildGoogleAuthorizationUrl:build,readOAuthReturnReason:()=>"error"}
 });return {route,save,build};
}
describe("incremental optional Google authorization",()=>{
 it("adds only the chosen service and preserves existing grants/settings",async()=>{
  const s=setup();await s.route.GET(new NextRequest("https://example.test/connect?service=adsense&returnTo=google_hub"));
  expect(s.build.mock.calls[0][0].config.scopes).toEqual(["https://www.googleapis.com/auth/analytics.readonly","https://www.googleapis.com/auth/adsense.readonly"]);
  expect(s.save.mock.calls[0][0]).toMatchObject({status:"connected",metadata:{selected_customer_id:"2011480762",oauth_service:"adsense"}});
 });
 it("blocks sensitive unverified service for clients before replacing OAuth state",async()=>{
  vi.stubEnv("GOOGLE_MERCHANT_OAUTH_VERIFIED","false");try{const s=setup();const response=await s.route.GET(new NextRequest("https://example.test/connect?service=merchant&returnTo=google_hub"));expect(response.headers.get("location")).toContain("google_service_review_pending");expect(s.save).not.toHaveBeenCalled();}finally{vi.unstubAllEnvs();}
 });
 it("adds business.manage only for enabled organizations, preserving the existing grant",async()=>{
  const admin=setup(true),client=setup(false);
  const req=()=>new NextRequest("https://example.test/connect?service=business&returnTo=google_hub");
  expect((await client.route.GET(req())).headers.get("Location")).toContain("google_service_review_pending");
  expect(client.save).not.toHaveBeenCalled();
  await admin.route.GET(req());
  expect(admin.build.mock.calls[0][0].config.scopes).toEqual(["https://www.googleapis.com/auth/analytics.readonly","https://www.googleapis.com/auth/business.manage"]);
 });
 it("allows the internal pilot without enabling it for customers",async()=>{
  const s=setup(true);await s.route.GET(new NextRequest("https://example.test/connect?service=tagmanager"));expect(s.build).toHaveBeenCalled();expect(s.save.mock.calls[0][0].metadata.oauth_service).toBe("tagmanager");
 });
});
