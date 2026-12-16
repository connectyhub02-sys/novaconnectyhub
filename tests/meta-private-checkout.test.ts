import { describe, it, beforeEach, expect, vi } from "vitest";
import { paymentChoice, quoteCart, readSelection, type Row } from "../src/lib/meta/private-cart";
import { privateCommerce, paymentButton, validateCommerceSend } from "../src/lib/meta/private-checkout";
import { queuePrivateReceipt } from "../src/lib/meta/private-receipts";
import { deliveryPlan, interactiveMessage } from "../src/lib/meta/private-delivery";
import { defaultWhatsappBehaviorConfig } from "../src/lib/whatsapp/agent-behavior";
import type { ClientSalesCatalogItem } from "../src/lib/sales-catalog/shared";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/voice/tts",()=>({}));
vi.mock("@/lib/sales-catalog/mercado-pago",()=>({
  normalizeCurrencyAmount:(n:unknown)=>n==null?null:Number(n),buildSalesCatalogCheckoutUrl:(id:string)=>"https://store.example/checkout/"+id,
}));
vi.mock("@/lib/client-os/sales-catalog",()=>({
  mapSalesCatalogItem:(row:Row)=>row,
  getOrganizationSalesCatalogSettings:async()=>({asaas:{enabledMethods:methods},
    automationSettings:{paymentStatusNotifications:notify},paymentMethods:[{id:"pix",enabled:true},{id:"card_link",enabled:true}]}),
}));
vi.mock("@/lib/sales-catalog/payment-sessions",()=>({createSalesCatalogPixPaymentSession:async (data:Row)=>defer(data)}));
vi.mock("@/lib/compliance/product-compliance",()=>({judgeProductsForCompliance:async()=>new Map(blocked?[["id",true]]:[])}));
vi.mock("../src/lib/meta/social-auto-send-guard",()=>({assertMetaAutomaticSendAllowed:async()=>{
  if(paused)throw Error("paused");return {behavior:defaultWhatsappBehaviorConfig};
}}));
vi.mock("../src/lib/meta/social-dispatcher",()=>({enqueueApprovedMetaSocialDispatch:async (input:Row)=>enqueue(input)}));

const pid="ab111111-1111-4111-8111-111111111111";
const cart=[{productId:pid,quantity:2}];
const defer=vi.fn(),enqueue=vi.fn();
let paused:boolean,blocked:boolean,notify:boolean,methods:string[],db:Record<string,Row[]>;
const product=()=>({id:pid,title:"Camiseta",tag:"tee",companyId:"org",organization_id:"org",scope:"organization",
  memory_type:"sales_catalog_item",metadata:{sales_destination:"connectyhub_checkout"},updated_at:"version",currency:"BRL",
  status:"active",price:"125.00",assignedAgentIds:[],salesDestination:"connectyhub_checkout",fulfillment:{mode:"physical"},
  inventory:{status:"in_stock",quantity:8},skus:[],attributes:[],offer:{},billingCycle:"one_time"});
const rpc=vi.fn(async (_name:string,p:Row)=>{
  db.sales_catalog_orders.push({id:"preview",lead_id:"lead",organization_id:"org",conversation_id:"thread",
    metadata:{channel:p.p_channel,agent_id:"agent",private_receipt_id:"receipt"},total:"250.00",
    source:"meta_private",status:"pending_payment",payment_status:"pending",latest_payment_session_id:"session"});
  db.sales_catalog_payment_sessions.push({id:"session",provider:"asaas",currency:"BRL",order_id:"preview",amount:"250.00",
    status:"created",organization_id:"org",method:p.p_method});
  return {data:p.p_preview};
});
const client={rpc,from(table:string){
  let rows=db[table];
  if(!rows)throw Error("unexpected table "+table);
  const q={
    select(){return q;},order(){return q;},
    eq(key:string,value:unknown){rows=rows.filter(r=>r[key]===value);return q;},
    in(key:string,values:unknown[]){rows=rows.filter(r=>values.includes(r[key]));return q;},
    limit(n:number){rows=rows.slice(0,n);return q;},
    maybeSingle(){return {data:rows[0]??null};},
    insert(row:Row){if(db[table].some(r=>r.id===row.id))return {error:{code:"23505"}};db[table].push(row);return {error:null};},
    then(resolve:(v:{data:Row[]})=>void){resolve({data:rows});},
  };return q;
}} as never;
type Input=Parameters<typeof privateCommerce>[0];
const ticket={order_id:"preview",org_id:"org",receipt_id:"receipt"};
const stamp=()=>new Date().toISOString();
function context(channel:Input["channel"],text:string):Input {
  const providerChatId=channel+":page:user";
  const meta={channel,leadId:"lead",conversationId:"thread",messageId:"in",providerChatId,externalAccountId:"page",externalUserId:"user"};
  const row={id:"in",direction:"inbound" as const,message_type:"text",text_content:text,provider_chat_id:providerChatId,
    occurred_at:stamp(),payload:{},provider_message_id:"mid",provider:"meta",lead_id:"lead",organization_id:"org",conversation_id:"thread"};
  db.conversation_messages=[row];
  db.conversations=[{id:"thread",organization_id:"org",lead_id:"lead",channel,provider_chat_id:providerChatId,provider:"meta"}];
  return {client,org:"org",thread:"thread",agent:"agent",lead:"lead",channel,meta,history:[row],
    cart,interactive:true,template:"generic_sales"};
}
async function accept(channel:Input["channel"],choice:string){
  const input=context(channel,"Quero duas camisetas");
  const preview=await privateCommerce(input);
  expect(preview?.text).toContain("250,00");
  expect(preview?.text).toContain("frete");
  expect(rpc).not.toHaveBeenCalled();
  const prev={...input.meta,...preview!.meta,meta_dispatch_status:"sent",social_approval_source:"agent_channel_configuration"};
  db.agent_runs=[{id:"preview",organization_id:"org",agent_id:"agent",run_status:"completed",metadata:prev}];
  const next=context(channel,choice);
  next.history.push({...next.history[0],direction:"outbound",id:"summary",payload:{agent_id:"agent",agent_run_id:"preview"}});
  next.cart=[];
  return next;
}
function paid(){
  Object.assign(db.sales_catalog_orders[0],{status:"paid",payment_status:"confirmed"});
  Object.assign(db.sales_catalog_payment_sessions[0],{status:"approved",provider_payment_id:"external"});
}
beforeEach(()=>{
  methods=["pix","credit_card"];paused=false;blocked=false;notify=true;
  defer.mockReset();enqueue.mockReset();rpc.mockClear();
  db={agent_runs:[],intelligence_memory:[product()],sales_catalog_payment_integrations:[{provider:"asaas",organization_id:"org",status:"connected"}],
    leads:[{id:"lead",organization_id:"org",metadata:{}}],sales_catalog_orders:[],sales_catalog_payment_sessions:[]};
});

describe("social checkout",()=>{
  for(const channel of ["instagram_direct","facebook_messenger"] as const)for(const method of ["pix","card"] as const){
    it(channel+" / "+method+" quotes, checks out and acknowledges a verified payment once",async()=>{
      const next=await accept(channel,method==="pix"?"Pix":"Cartão de crédito");
      const reply=await privateCommerce(next);
      expect(rpc).toHaveBeenCalledTimes(1);
      expect(defer).toHaveBeenCalledWith(expect.objectContaining({orderId:"preview",preferredMethod:method,deferProvider:true}));
      const meta={...next.meta,...reply?.meta};
      const plan=await deliveryPlan(client,{org:"org",conversationId:"thread",runId:"checkout",agentId:"agent",
        meta,text:reply!.text,behavior:{...defaultWhatsappBehaviorConfig,interactiveMessages:true,responseMode:"audio"}});
      expect(plan.parts).toHaveLength(1);
      expect(plan.parts[0]).toMatchObject({buttons:true,audio:false});
      expect(interactiveMessage(plan.parts[0].text,plan.buttons).attachment.payload.buttons).toEqual([
        {type:"web_url",title:method==="pix"?"Pagar com Pix":"Pagar com cartão",url:"https://store.example/checkout/session?payment_method="+method}]);
      expect(await queuePrivateReceipt(client,ticket)).toBe(false);
      paid();
      await expect(paymentButton(client,"org",meta,"agent")).rejects.toThrow();
      expect(await queuePrivateReceipt(client,ticket)).toBe(true);
      expect(await queuePrivateReceipt(client,ticket)).toBe(false);
      expect(enqueue).toHaveBeenCalledTimes(1);
      const outgoing=enqueue.mock.calls[0][0].metadata;
      expect(outgoing).toMatchObject({channel,externalUserId:"user",private_order:"preview",private_receipt:true});
      await validateCommerceSend(client,"org",outgoing,"agent","receipt");
      db.sales_catalog_orders[0].payment_status="refunded";
      await expect(validateCommerceSend(client,"org",outgoing,"agent","receipt")).rejects.toThrow();
    });
  }
  it("switches method on the same checkout with no second order or charge",async()=>{
    const input=await accept("instagram_direct","pix");
    const result=await privateCommerce(input);
    Object.assign(db.agent_runs[0].metadata as Row,result?.meta);
    input.history[0].text_content="Cartão";
    const next=await privateCommerce(input);
    expect(next?.meta).toMatchObject({private_session:"session",private_method:"card"});
    expect(defer).toHaveBeenCalledOnce();expect(rpc).toHaveBeenCalledOnce();
  });
  it("requires a recent, delivered quote before opening a checkout",async()=>{
    const input=await accept("instagram_direct","pix");
    input.history[1].occurred_at=new Date(Date.now()-31*60_000).toISOString();
    await privateCommerce(input);
    input.history[1].occurred_at=stamp();
    Object.assign(db.agent_runs[0].metadata as Row,{meta_dispatch_status:"sending"});
    await privateCommerce(input);
    expect(rpc).not.toHaveBeenCalled();
    expect(defer).not.toHaveBeenCalled();
  });
  it("stops checkout and receipt while a human is handling the thread",async()=>{
    const input=await accept("facebook_messenger","pix");
    paused=true;
    await expect(privateCommerce(input)).rejects.toThrow("paused");
    expect(rpc).not.toHaveBeenCalled();
    paused=false;
    await privateCommerce(input);
    paid();
    paused=true;
    await expect(queuePrivateReceipt(client,ticket)).rejects.toThrow("paused");
    expect(enqueue).not.toHaveBeenCalled();
    paused=false;
    expect(await queuePrivateReceipt(client,ticket)).toBe(true);
  });
  it("rechecks the recipient before dispatch even after provider approval",async()=>{
    const input=await accept("instagram_direct","cartão");
    await privateCommerce(input);
    paid();
    expect(await queuePrivateReceipt(client,ticket)).toBe(true);
    const outgoing=enqueue.mock.calls[0][0].metadata;
    db.conversations[0].provider_chat_id="instagram_direct:page:other";
    await expect(validateCommerceSend(client,"org",outgoing,"agent","receipt")).rejects.toThrow();
  });
  it("does not trust a stale total or an unavailable method",async()=>{
    const input=await accept("instagram_direct","pode ser pix");
    db.intelligence_memory[0].price="130.00";
    expect((await privateCommerce(input))?.text).toContain("260,00");
    methods=["credit_card"];
    db.intelligence_memory[0].price="125.00";
    expect((await privateCommerce(input))?.text).not.toContain("Pix");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("rejects stock, variant, tenant and compliance conflicts",async()=>{
    const input=context("instagram_direct","Quero comprar");
    for(const patch of [{inventory:{quantity:1}},{skus:[{status:"active"},{status:"active"}]},
      {organization_id:"other"},{assignedAgentIds:["else"]},{status:"archived"},{salesDestination:"appointment"}]){
      db.intelligence_memory=[{...product(),...patch}];
      expect((await privateCommerce(input))?.meta).not.toHaveProperty("private_quote");
    }
    db.intelligence_memory=[product()];blocked=true;
    expect((await privateCommerce(input))?.meta).not.toHaveProperty("private_quote");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("ignores question, denial, postback, claimed payment and cross-channel history",async()=>{
    const input=await accept("facebook_messenger","Pix");
    input.history[0].message_type="postback";await privateCommerce(input);
    input.history[0].message_type="text";
    for(const value of ["Pix?","não quero pagar no pix","já paguei","Pix ou cartão","meu pix é 123456"]){
      input.history[0].text_content=value;await privateCommerce(input);
    }
    input.history[0].text_content="Pix";input.meta.providerChatId="another";await privateCommerce(input);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("blocks unverified, mismatched, disabled, opted-out and expired receipts",async()=>{
    const input=await accept("instagram_direct","pix");await privateCommerce(input);
    paid();const session=db.sales_catalog_payment_sessions[0];
    for(const patch of [{status:"created"},{provider_payment_id:null},{amount:"1.00"},{organization_id:"else"}]){
      db.sales_catalog_payment_sessions=[{...session,...patch}];expect(await queuePrivateReceipt(client,ticket)).toBe(false);
    }
    db.sales_catalog_payment_sessions=[session];notify=false;
    expect(await queuePrivateReceipt(client,ticket)).toBe(false);notify=true;
    db.leads[0].metadata={social_opt_out:true};expect(await queuePrivateReceipt(client,ticket)).toBe(false);
    db.leads[0].metadata={};db.conversation_messages[0].occurred_at="2020-01-01";
    expect(await queuePrivateReceipt(client,ticket)).toBe(false);expect(enqueue).not.toHaveBeenCalled();
  });
  it("reads only quantities and product references, and never accepts amount or invented payment links",()=>{
    expect(readSelection([{...cart[0],price:1,url:"fake"}])).toEqual(cart);
    expect(readSelection([...cart,...cart])).toEqual([]);
    expect(readSelection([{...cart[0],quantity:-1}])).toEqual([]);
    expect(quoteCart(cart,[product() as unknown as ClientSalesCatalogItem],["pix"],false)).toBeNull();
    expect(paymentChoice("sim, no pix")).toBe("pix");
    expect(paymentChoice("pix?")).toBeNull();
  });
});
