import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/track/route";
import { getAttendanceHistory } from "@/lib/client-os/leads-crm";
import { privateProductLinks } from "@/lib/meta/private-product-links";
import { createOrganizationTrackingToken } from "@/lib/tracking/organization-attribution";
import { buildPublicTrackingApiBody } from "@/lib/tracking/public-context";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({createClient: async () => ({auth:{getUser:async()=>({data:{user:null}})}})}));
vi.mock("@/lib/supabase/service", () => ({createServiceClient: () => db}));
vi.mock("@/lib/tracking/site-visitors", () => ({touchSiteVisitor: async () => {}}));
vi.mock("@/lib/tracking/ip-geo", () => ({lookupIpLocation: async () => null}));
vi.mock("@/lib/security/public-request-guard", () => ({validatePublicWriteRequest: () => ({ok:true})}));
vi.mock("@/lib/sales-catalog/public-commerce-access", () => ({isPublicCommerceAvailable: async () => true}));

type Row = Record<string,unknown>;
let tables: Record<string,Row[]>;
const db = {
  from(table:string) {
    const source=tables[table]??=[];
    let rows=source;
    let patch:Row|undefined;
    const q={
      select(){return this;}, order(){return this;}, limit(){return this;}, or(){return this;},
      eq(key:string,value:unknown){rows=rows.filter(r=>r[key]===value);return this;},
      neq(key:string,value:unknown){rows=rows.filter(r=>r[key]!==value);return this;},
      in(key:string,values:unknown[]){rows=rows.filter(r=>values.includes(r[key]));return this;},
      insert(value:Row){source.push({id:randomUUID(),occurred_at:new Date().toISOString(),...value});return this;},
      update(value:Row){patch=value;return this;},
      maybeSingle:async()=>({data:rows[0]??null,error:null}),
      then(cb:(v:unknown)=>void){if(patch)rows.forEach(row=>Object.assign(row,patch));cb({data:rows,error:null});},
    };
    return q;
  },
} as unknown as Parameters<typeof privateProductLinks>[0];

afterEach(()=>vi.unstubAllEnvs());
for(const channel of ["instagram_direct","facebook_messenger"]){
  it("carries a "+channel+" product visit into the matching phone-less lead archive",async()=>{
    const org=randomUUID(),leadId=randomUUID(),conversationId=randomUUID(),agentId=randomUUID(),id=randomUUID();
    const origin="https://store.example",secret=randomUUID();
    vi.stubEnv("NEXT_PUBLIC_APP_URL",origin);
    vi.stubEnv("TRACKING_PUBLIC_TOKEN_SECRET",secret);
    tables={
      organizations:[{id:org,slug:"loja"}],
      intelligence_memory:[{id,organization_id:org,scope:"organization",memory_type:"sales_catalog_item",
        title:"Camiseta",content:"",metadata:{status:"active",price:"60"}}],
      leads:[{id:leadId,organization_id:org,channel,status:"active",phone_number:null,metadata:{}}],
      conversations:[{id:conversationId,provider:"meta",channel,lead_id:leadId,organization_id:org,whatsapp_instance_id:null}],
    };
    const [button]=await privateProductLinks(db,{org,agentId,conversationId,meta:{leadId,channel,social_product_ids:[id]}});
    expect(tables.intelligence_events).toBeUndefined();
    const url=new URL(button.url);
    const page={...Object.fromEntries(url.searchParams),scope:"organization" as const,
      product_id:id,catalog_item_id:id,tracking_token:createOrganizationTrackingToken(org,secret)};
    const visitor=randomUUID(),session=randomUUID();
    for(const event_type of ["public_page_view","commerce.product_viewed"]){
      const request=new NextRequest(origin+"/api/track",{method:"POST",headers:{"content-type":"application/json","origin":origin},
        body:JSON.stringify({...buildPublicTrackingApiBody(page),event_type,visitor_cookie_id:visitor,session_cookie_id:session,
          metadata:{page_path:url.pathname,commerce_surface:"product",page_url:url.href}})});
      const res=await POST(request);
      expect(await res.json()).toMatchObject({ok:true,public_tracking:{organization_id:org,lead_id:leadId,
        conversation_id:conversationId,agent_id:agentId,product_id:id}});
    }
    expect(tables.lead_web_identities).toContainEqual(expect.objectContaining({identity_value:visitor,lead_id:leadId}));
    for(const admin of [true,false]){
      const history=await getAttendanceHistory({client:db,organizationId:admin?null:org,isPlatformAdmin:admin,
        leadId,conversationId:null,kind:"events",cursor:{}});
      expect(history?.trackingEvents.some(e=>e.type==="public_page_view")).toBe(true);
      expect(history?.activities.some(e=>e.type==="commerce.product_viewed" && e.title.includes("produto visualizado"))).toBe(true);
    }
  });
}
