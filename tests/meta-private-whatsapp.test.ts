import { serverModuleHarness } from "./helpers/server-module-harness";
import * as bridge from "@/lib/meta/private-whatsapp";
import * as human from "@/lib/whatsapp/human-handoff";
import {beforeEach,describe,it,expect,vi} from "vitest";
import { whatsappOffer, whatsappRequest, codeFor, hash, companyNumber } from "@/lib/meta/private-whatsapp";
import { deliveryPlan } from "@/lib/meta/private-delivery";
import { defaultWhatsappBehaviorConfig } from "@/lib/whatsapp/agent-behavior";
import { GET,HEAD } from "@/app/r/whatsapp/[token]/route";
import { claimStoreWhatsappHandoff } from "@/lib/push/store-visitor";
import { stripStoreHandoffCode,readStoreHandoffCode } from "@/lib/push/store-handoff-code";
import { describeJourneyStep } from "@/lib/tracking/site-visitors-view";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/voice/tts",()=>({}));
vi.mock("@/lib/tracking/tracked-links",()=>({getPublicAppUrl:()=>"https://example.test"}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>client}));
vi.mock("@/lib/push/store-push",()=>({}));
vi.mock("@/lib/tracking/site-visitors",()=>({}));
const insert=vi.fn();
const rpc=vi.fn();
type Row=Record<string,unknown>;
let accounts:Row[];
const valid={id:"instance",phone_number:"554788887777",organization_id:"store",status:"connected",metadata:{agent_id:"agent"},"metadata->>agent_id":"agent"};
const client={rpc,from(table:string){
  let rows:Row[]=table==="whatsapp_instances"?accounts:table==="conversation_messages"?
    [{id:"in",direction:"inbound",conversation_id:"thread",organization_id:"store"}]:[];
  const query={insert,select(){return query;},order(){return query;},limit(){return query;},
    eq(k:string,v:unknown){rows=rows.filter(r=>r[k]===v);return query;},
    then(resolve:(d:{data:Row[]})=>void){resolve({data:rows});}};
  return query;
}} as never;
beforeEach(()=>{
  accounts=[valid,{...valid,organization_id:"other"},{...valid,"metadata->>agent_id":"other"}];
  insert.mockReset().mockResolvedValue({error:null});
  rpc.mockReset();
});
const redirect=(token:string,headers?:Record<string,string>)=>GET(new Request("https://example.test/r/whatsapp/"+token+"?phone=123&lead=other",{headers}),{params:Promise.resolve({token})});
describe("private WhatsApp transition",()=>{
  it.each(["me chama no zap","quero falar no WhatsApp","meu Whats é (11) 98888-7777","prefiro pelo wpp","(11) 98888-7777","manda o link do WhatsApp"])("recognizes %s",text=>expect(whatsappRequest(text)).toBe(true));
  it.each(["sem whatsapp","não quero WhatsApp","Oi","WhatsApp parou","meu pix é 11988887777","como funciona a integração do WhatsApp?","já paguei"])("does not offer for %s",text=>expect(whatsappRequest(text)).toBe(false));
  for(const channel of ["instagram_direct","facebook_messenger"]){
    it("links "+channel+" with server-chosen agent and inbound proof only",async()=>{
      const offer=await whatsappOffer(client,"store","agent",{channel,messageId:"in",leadId:"lead",conversationId:"thread"},true);
      expect(offer.text).not.toMatch(/98888|ligar|te chamar/);
      const plan=await deliveryPlan(client,{org:"store",agentId:"agent",conversationId:"thread",runId:"run",
        meta:{...offer.metadata,social_approval_source:"agent_channel_configuration"},text:offer.text,
        behavior:{...defaultWhatsappBehaviorConfig,interactiveMessages:true,responseMode:"audio"}});
      expect(plan.buttons).toEqual([{title:"Falar no WhatsApp",type:"web_url",url:expect.stringMatching(/^https:\/\/example\.test\/r\/whatsapp\/[0-9a-f]{48}$/)}]);
      const token=String(plan.buttons[0].url).split("/").pop()!;
      expect(insert).toHaveBeenCalledWith({token_hash:hash(token),code_hash:hash(codeFor(token)),agent_id:"agent",organization_id:"store",
        instance_id:"instance",run_id:"run",source_lead:"lead",source_thread:"thread",source_channel:channel});
      rpc.mockResolvedValueOnce({data:{phone:valid.phone_number,channel}}).mockResolvedValueOnce({data:true});
      const result=await redirect(token);
      expect(result.status).toBe(302);
      expect(result.headers.get("cache-control")).toContain("no-store");
      const target=new URL(result.headers.get("location")!);
      expect(target.origin+target.pathname).toBe("https://wa.me/5547988887777");
      const message=target.searchParams.get("text")!;
      expect(readStoreHandoffCode(message)).toBe(codeFor(token));
      expect(stripStoreHandoffCode(message)).toContain(channel==="instagram_direct"?"Instagram":"Messenger");
      expect(stripStoreHandoffCode(message)).not.toContain(codeFor(token));
      expect(rpc).toHaveBeenCalledTimes(1);
      expect(rpc).toHaveBeenCalledWith("open_private_whatsapp",{p_hash:hash(token)});
      await claimStoreWhatsappHandoff(client,{organizationId:"store",conversationId:"waThread",leadId:"waLead",text:message});
      expect(rpc).toHaveBeenCalledWith("claim_private_whatsapp",{p_hash:hash(codeFor(token)),p_org:"store",p_thread:"waThread",p_lead:"waLead"});
    });
  }
  it("does not open a handoff for a preview, malformed token, or guessed number",async()=>{
    expect(HEAD().status).toBe(204);
    expect((await redirect("a".repeat(48),{"user-agent":"facebookexternalhit/1.1"})).status).toBe(204);
    expect((await redirect("a".repeat(48),{"sec-purpose":"prefetch"})).status).toBe(204);
    expect((await redirect("invalid")).status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValueOnce({data:null});
    expect((await redirect("a".repeat(48))).status).toBe(410);
    expect(companyNumber("https://other.com")).toBeNull();
  });
  it("prevents ambiguous, disconnected and API-only transfers",async()=>{
    for(const rows of [[valid,valid],[{...valid,status:"disconnected"}],[{...valid,connectyhub_api_visibility:"api_customer"}],[]]){
      accounts=rows;
      expect((await whatsappOffer(client,"store","agent",{},true)).metadata).not.toHaveProperty("private_whatsapp_instance");
    }
    expect(insert).not.toHaveBeenCalled();
  });
  it("distinguishes browser clicks from confirmed messages in the visitor file",()=>{
    const step=(event_type:string)=>describeJourneyStep({event_type,occurred_at:"now",title:null,payload:{page_path:"/loja"}});
    expect(step("public_page_view")?.detail).toBe("/loja");
    expect(step("store_whatsapp_clicked")?.title).toContain("Clicou");
    expect(step("store_whatsapp_handoff")?.title).toContain("Enviou");
  });
});

describe("handoff from a live private turn",()=>{
  for(const internal of [true,false])for(const channel of ["instagram_direct","facebook_messenger"]){
    it((internal?"admin ":"store ")+channel+" offers the correct agent without generating a promise to call",async()=>{
      const text="Quero falar no WhatsApp";
      const tables:Record<string,unknown>={
        agent_registry:{name:"Ana",metadata:{},status:"ready"},
        conversations:{lead_id:"lead",metadata:{}},leads:{metadata:{}},
        conversation_messages:[{direction:"inbound",text_content:text,id:"in",message_type:"text",occurred_at:new Date().toISOString()}],
        whatsapp_instances:[valid],platform_product_compliance_rules:[],
      };
      const scopes:unknown[][]=[];
      const c={from(table:string){
        const result={data:tables[table]};
        const q={select(){return q;},eq(k:string,v:unknown){scopes.push([table,k,v]);return q;},
          is(){return q;},in(){return q;},contains(){return q;},maybeSingle:async()=>result,order(){return q;},limit(){return q;},
          then(resolve:(value:unknown)=>void){resolve(result);}};
        return q;
      }};
      const {generateMetaAgentReply}=serverModuleHarness<typeof import("@/lib/meta/social-agent-generation")>(
        "src/lib/meta/social-agent-generation.ts",{
          "./social-product-compliance":await import("../src/lib/meta/social-product-compliance"),
          "./social-scope":{isInternalSocialCompany:async()=>internal},
          "./private-whatsapp":bridge,"@/lib/whatsapp/human-handoff":human,
          "@/lib/billing/trial":{assertBillableAccess:async()=>true},
          "@/lib/billing/contract-access":{assertContractAccess:async()=>true},
          "@/lib/whatsapp/agent-behavior":{normalizeWhatsappBehaviorSettings:()=>({agentEnabled:true,interactiveMessages:true})},
        });
      const result=await generateMetaAgentReply({client:c as never,org:"store",agentId:"agent",runId:"run",instruction:"",
        metadata:{channel,textContentPreview:text,leadId:"lead",conversationId:"thread",messageId:"in"}});
      expect(scopes).toContainEqual(["agent_registry","scope",internal?"platform":"organization"]);
      expect(scopes).toContainEqual(["whatsapp_instances","organization_id","store"]);
      expect(scopes).toContainEqual(["whatsapp_instances","metadata->>agent_id","agent"]);
      expect(result.metadata).toMatchObject({private_whatsapp_instance:"instance",private_whatsapp_button:true});
    });
  }
  it("does not merge or attribute a shared browser belonging to an unrelated private contact",async()=>{
    const history:Record<string,Row[]>={store_whatsapp_handoffs:[{visitor_cookie_id:"browser",session_cookie_id:null}],
      lead_web_identities:[{lead_id:"other"}],leads:[{id:"other",channel:"instagram_direct"}],lead_private_channels:[]};
    const c={rpc,from(table:string){
      const result={data:history[table]};
      const q={update(){return q;},eq(){return q;},is(){return q;},gte(){return q;},select(){return q;},
        maybeSingle:async()=>({data:result.data[0]}),then(resolve:(value:unknown)=>void){resolve(result);}};
      return q;
    }};
    const outcome=await claimStoreWhatsappHandoff(c as never,{organizationId:"store",leadId:"wa",conversationId:"thread",text:"Oi (atendimento ABCDEF)"});
    expect(outcome).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});
