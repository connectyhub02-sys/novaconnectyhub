import { expect,it,vi } from "vitest";
vi.mock("server-only",()=>({}));
import * as crypto from "node:crypto";
import * as geo from "../src/lib/tracking/ip-geo";
import * as visitor from "../src/lib/tracking/request-visitor";
import * as robots from "../src/lib/tracking/site-visitors";
import { serverModuleHarness } from "./helpers/server-module-harness";
const key="10000000-0000-4000-8000-000000000001",destination="https://checkout.invalid/path?sig=exact%2Fbytes#fragment";
function fixture(){
 const rpc=vi.fn(async()=>({data:destination,error:null}));const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{target_url:destination},error:null})};
 const route=serverModuleHarness<typeof import("../src/app/w/[key]/route")>("src/app/w/[key]/route.ts",{"node:crypto":crypto,"@/lib/supabase/service":{createServiceClient:()=>({rpc,from:()=>q})},"@/lib/tracking/request-visitor":visitor,"@/lib/tracking/site-visitors":robots,"@/lib/tracking/ip-geo":{...geo,lookupIpNetwork:(ip:string|null)=>ip==="8.8.8.8"?{asn:15169,organization:"Google LLC",datacenter:true}:null}},[],{Response});
 return{rpc,route,context:{params:Promise.resolve({key})}};
}
it("redirects to the stored URL unchanged and never accepts query overrides or sends lead identity",async()=>{
 const f=fixture();const r=await f.route.GET(new Request(`https://app.invalid/w/${key}?target=https://evil.invalid&lead_id=foreign`,{headers:{"user-agent":"Mozilla/5.0"}}),f.context);
 expect(r.status).toBe(302);expect(r.headers.get("location")).toBe(destination);expect(r.headers.get("referrer-policy")).toBe("no-referrer");expect(f.rpc).toHaveBeenCalledExactlyOnceWith("record_whatsapp_link_click",{p_link:key,p_visitor:expect.stringMatching(/^[a-f0-9]{64}$/),p_device:"computador",p_file:expect.objectContaining({visitor_cookie_id:expect.any(String),device_type:"desktop"})});expect(r.headers.get("set-cookie")).toContain("connecty_visitor_id=");
});
it("does not count HEAD requests or identified link previews as human clicks",async()=>{
 const f=fixture();await f.route.HEAD(new Request(`https://app.invalid/w/${key}`),f.context);
 await f.route.GET(new Request(`https://app.invalid/w/${key}`,{headers:{"user-agent":"facebookexternalhit/1.1"}}),f.context);
 await f.route.GET(new Request(`https://app.invalid/w/${key}`,{headers:{"sec-purpose":"prefetch"}}),f.context);
 expect(f.rpc).not.toHaveBeenCalled();
});
it("rejects invalid keys and reports storage failure without inventing a successful click",async()=>{
 const f=fixture();expect((await f.route.GET(new Request("https://app.invalid"),{params:Promise.resolve({key:"bad"})})).status).toBe(404);
 f.rpc.mockResolvedValue({data:null,error:{code:"offline"}} as never);expect((await f.route.GET(new Request(`https://app.invalid/w/${key}`),f.context)).status).toBe(503);
});
it("opens the visitor's file with the basics and keeps the same browser for a year",async()=>{
 const f=fixture(),ask=(headers:Record<string,string>)=>f.route.GET(new Request(`https://www.connectyhub.com.br/w/${key}`,{headers:{host:"www.connectyhub.com.br","user-agent":"Mozilla/5.0 (Linux; Android 10; K) Chrome/159.0 Mobile Safari/537.36","x-forwarded-for":"138.94.0.1, 10.0.0.1",...headers}}),f.context);
 const r=await ask({cookie:"connecty_visitor_id=abcdef12-3456; connecty_session_id=ses_12345678"}),file=(f.rpc.mock.calls[0] as unknown as [string,{p_device:string;p_file:Record<string,unknown>}])[1];
 expect(file).toMatchObject({p_device:"android",p_file:{visitor_cookie_id:"abcdef12-3456",session_cookie_id:"ses_12345678",ip_address:"138.94.0.1",device_type:"mobile",browser:"chrome",os:"android"}});
 expect(r.headers.get("set-cookie")).toContain("connecty_visitor_id=abcdef12-3456; Path=/; Max-Age=31536000; SameSite=Lax; Secure; Domain=.connectyhub.com.br");
});
it("counts the tap but keeps no file of who refused, and does not count robots of cloud servers",async()=>{
 const f=fixture(),ask=(headers:Record<string,string>)=>f.route.GET(new Request(`https://app.invalid/w/${key}`,{headers:{"user-agent":"Mozilla/5.0",...headers}}),f.context);
 const refused=await ask({cookie:"connecty_tracking_disabled=true"});
 expect(f.rpc).toHaveBeenCalledExactlyOnceWith("record_whatsapp_link_click",expect.objectContaining({p_file:null}));expect(refused.headers.get("set-cookie")).toBeNull();
 expect((await ask({"x-forwarded-for":"8.8.8.8"})).status).toBe(302);expect(f.rpc).toHaveBeenCalledTimes(1);
});
