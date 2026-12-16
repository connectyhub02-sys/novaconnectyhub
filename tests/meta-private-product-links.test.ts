import { afterEach, describe, expect, it, vi } from "vitest";
import { parsePrivateTurn, privateProductSelection, type SocialMessage } from "../src/lib/meta/private-turn";
import { privateProductLinks } from "../src/lib/meta/private-product-links";
import { deliveryPlan } from "../src/lib/meta/private-delivery";
import { defaultWhatsappBehaviorConfig } from "../src/lib/whatsapp/agent-behavior";
import { isPublicCommerceAvailable } from "../src/lib/sales-catalog/public-commerce-access";
import { DEFAULT_COMPLIANCE_SEED_RULE } from "../src/lib/compliance/product-compliance";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/voice/tts",()=>({}));
vi.mock("@/lib/sales-catalog/public-commerce-access",()=>({isPublicCommerceAvailable:vi.fn(async()=>true)}));
const id="11111111-1111-4111-8111-111111111111", other="22222222-2222-4222-8222-222222222222";
const products=[{title:"Camiseta azul",id},{title:"Camiseta verde",id:other}];
const pick=(row:Record<string,unknown>,input="Quanto custa?",history:SocialMessage[]=[])=>privateProductSelection(
  parsePrivateTurn(JSON.stringify({reply:"Custa R$ 60.",...row}),true,null),products,input,history);
const ctx={org:"org",conversationId:"chat",agentId:"agent",meta:{
  channel:"instagram_direct",messageId:"in",leadId:"lead",social_product_ids:[id],
}};
function setup(patch:Record<string,unknown>={},lead="lead",rules:Record<string,unknown>[]|null=[]){
  vi.stubEnv("NEXT_PUBLIC_APP_URL","https://shop.example");
  const tables:Record<string,Record<string,unknown>[]>={
    platform_product_compliance_rules:rules??[],
    conversations:[{id:"chat",organization_id:"org",lead_id:lead}],
    conversation_messages:[{organization_id:"org",conversation_id:"chat",direction:"inbound",message_type:"text",text_content:"Quanto custa?",id:"in"}],
    organizations:[{id:"org",slug:"minha-loja"}],
    intelligence_memory:products.map(p=>({...p,organization_id:"org",scope:"organization",memory_type:"sales_catalog_item",
      content:"",metadata:{status:"active",price:"60",...patch}})),
  };
  return {from(table:string){
    let rows=tables[table]??[];
    const q={select(){return this;},order(){return this;},limit(){return this;},
      eq(key:string,val:unknown){rows=rows.filter(r=>r[key]===val);return this;},
      in(key:string,vals:unknown[]){rows=rows.filter(r=>vals.includes(r[key]));return this;},
      maybeSingle:async()=>({data:rows[0]}),then(cb:(v:unknown)=>void){
        cb(table==="platform_product_compliance_rules" && rules===null ? {data:null,error:{message:"offline"}} : {data:rows});
      }};
    return q;
  }} as unknown as Parameters<typeof privateProductLinks>[0];
}
afterEach(()=>vi.unstubAllEnvs());
describe("Product links in private social replies",()=>{
  it("uses only exact catalog references and respects refusals and a recent delivery",()=>{
    expect(pick({productIds:[id,id],url:"https://fake.example"})).toEqual([id]);
    expect(pick({productIds:["fake"],productPhoto:"Camiseta azul"})).toEqual([]);
    expect(pick({productPhoto:"Camiseta azul"})).toEqual([id]);
    expect(pick({reply:"Camiseta verde R$ 60 e Camiseta azul R$ 60."}).sort()).toEqual([id,other]);
    expect(pick({productIds:[id]},"sem link, por favor")).toEqual([]);
    const base={text_content:null,message_type:"text",provider_message_id:null,provider_chat_id:null};
    const history:SocialMessage[]=[{...base,id:"in",direction:"inbound",occurred_at:"2026-12-16T00:05Z",payload:null},
      {...base,id:"out",direction:"outbound",occurred_at:"2026-12-16T00:01Z",payload:{product_link_ids:[id]}}];
    expect(pick({productIds:[id]},"E o prazo?",history)).toEqual([]);
    expect(pick({productIds:[id]},"Manda o link de novo",history)).toEqual([id]);
  });
  for(const channel of ["instagram_direct","facebook_messenger"]){
    it("links the explanation to the same store and lead and keeps the question as text on "+channel,async()=>{
      const plan=await deliveryPlan(setup(),{...ctx,meta:{...ctx.meta,channel},runId:"run",
        behavior:{...defaultWhatsappBehaviorConfig,responseMode:"text",interactiveMessages:true,splitMessages:true},
        text:"A camiseta azul custa R$ 60.\n\nQual tamanho você usa?"});
      expect(plan.parts.map(p=>p.buttons)).toEqual([true,false]);
      expect(plan.buttons).toEqual([{title:"Ver produto",type:"web_url",url:expect.any(String)}]);
      const url=new URL(String(plan.buttons[0].url));
      expect(url.origin+url.pathname).toBe("https://shop.example/loja/minha-loja/produto/"+id);
      expect(Object.fromEntries(url.searchParams)).toMatchObject({organization_id:"org",lead_id:"lead",conversation_id:"chat",
        agent_id:"agent",tracking_source:"sales_catalog_product",utm_medium:channel==="instagram_direct"?"direct":"messenger"});
      expect(url.searchParams.has("lead_phone")).toBe(false);
    });
  }
  it("keeps audio and labels two distinct product pages in the order presented",async()=>{
    const plan=await deliveryPlan(setup(),{...ctx,meta:{...ctx.meta,social_product_ids:[other,id]},runId:"audio",
      behavior:{...defaultWhatsappBehaviorConfig,responseMode:"audio",audioVoiceId:"voice",interactiveMessages:true},
      text:"As duas cores estão disponíveis."});
    expect(plan.parts[0].audio).toBe(true);
    expect(plan.parts.at(-1)).toMatchObject({buttons:true,productIds:[other,id],text:"Veja as duas opções na loja."});
    expect(plan.buttons.map(b=>b.title)).toEqual(["Camiseta verde","Camiseta azul"]);
    expect(plan.buttons.map(b=>new URL(String(b.url)).pathname.split("/").at(-1))).toEqual([other,id]);
  });
  for(const channel of ["instagram_direct","facebook_messenger"]){
    it("uses the latest saved switch, including for the original seed rule on "+channel,async()=>{
      const rule={...DEFAULT_COMPLIANCE_SEED_RULE,is_enabled:false};
      const db=setup({title:"Item fictício "+rule.keywords[0]},"lead",[rule]);
      const input={...ctx,meta:{...ctx.meta,channel}};
      expect(await privateProductLinks(db,input)).toHaveLength(1);
      rule.is_enabled=true;
      expect(await privateProductLinks(db,input)).toEqual([]);
      rule.is_enabled=false;
      expect(await privateProductLinks(db,input)).toHaveLength(1);
    });
  }
  it("honors another active block and distinguishes a failed lookup from no active rules",async()=>{
    const block={country_code:"ALL",is_enabled:true,action:"block_all",keywords:["azul"]};
    expect(await privateProductLinks(setup({},"lead",[block]),ctx)).toEqual([]);
    expect(await privateProductLinks(setup({},"lead",null),ctx)).toEqual([]);
    expect(await privateProductLinks(setup({},"lead",[]),ctx)).toHaveLength(1);
  });
  it("does not link unavailable, reassigned or foreign items",async()=>{
    for(const patch of [{status:"archived"},{stock_status:"out_of_stock"},{inventory:{quantity:0,allow_backorder:false}},
      {assigned_agent_ids:["different"]}]){
      expect(await privateProductLinks(setup(patch),ctx)).toEqual([]);
    }
    expect(await privateProductLinks(setup({},"newLead"),ctx)).toEqual([]);
    expect(await privateProductLinks(setup(),{...ctx,org:"other"})).toEqual([]);
    vi.mocked(isPublicCommerceAvailable).mockResolvedValueOnce(false);
    expect(await privateProductLinks(setup(),ctx)).toEqual([]);
  });
});
