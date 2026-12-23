import {beforeEach,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const m=vi.hoisted(()=>({access:vi.fn(),rates:vi.fn()}));
vi.mock("@/lib/billing/contract-access",()=>({assertContractAccess:m.access}));
vi.mock("@/lib/billing/metered-usage",async original=>({...await original<any>(),resolveActiveBillingRates:m.rates}));
import {runMeteredMetaGeneration} from "../src/lib/meta/ai-generation";
import type {SupabaseClient} from "@supabase/supabase-js";
let stored:Record<string,any>|null,reserveFails:boolean,settleFails:boolean,debited:number;
function client(){return {from:()=>{let patch:any,insert:any;const filters:[string,unknown][]=[];const q:any={select:()=>q,eq:(k:string,v:unknown)=>{filters.push([k,v]);return q;},neq:(k:string,v:unknown)=>{filters.push([`!${k}`,v]);return q;},insert:(v:unknown)=>{insert=v;return q;},update:(v:unknown)=>{patch=v;return q;},maybeSingle:()=>q,single:()=>q,then:(resolve:any)=>{if(insert)stored={...insert,status:"preparing"};const match=stored&&filters.every(([k,v])=>k.startsWith("!")?stored![k.slice(1)]!==v:stored![k]===v);if(match&&patch)Object.assign(stored!,patch);return Promise.resolve({data:match?structuredClone(stored):null,error:null}).then(resolve);}};return q;},rpc:async(name:string,p:any)=>{if(name==="reserve_meta_ai"){if(reserveFails)return {error:{}};stored!.status="processing";return {error:null};}if(p.p_failed){stored!.status="failed";return {error:null};}if(settleFails)return {error:{}};if(stored!.status!=="completed"){debited+=stored!.settlement.charge;stored!.charge_credits=stored!.settlement.charge;stored!.usage_event_id="usage-one";stored!.status="completed";}return {error:null};}} as unknown as SupabaseClient;}
const input=()=>({client:client(),org:"customer",user:"assisted-admin",id:"request",feature:"ai_traffic_manager",model:"gemini-test",apiKey:"test",body:{},inputTokens:100,maxOutput:100,identity:{prompt:"teste"}});
beforeEach(()=>{stored=null;reserveFails=false;settleFails=false;debited=0;vi.clearAllMocks();m.access.mockResolvedValue({plan_code:"starter",billing_organization_id:"customer",allowed:true});m.rates.mockResolvedValue([{unit:"input_token",providerCostPerUnit:.001,connectyPricePerUnit:1,minimumChargeCredits:0},{unit:"output_token",providerCostPerUnit:.002,connectyPricePerUnit:2,minimumChargeCredits:0}]);vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({usageMetadata:{promptTokenCount:10,candidatesTokenCount:5,thoughtsTokenCount:2},candidates:[{content:{parts:[{text:"Resposta"}]}}]}),{status:200})));});
it("bills a customer even when the initiator is an assisted admin, once per request",async()=>{const a=await runMeteredMetaGeneration(input());const b=await runMeteredMetaGeneration(input());expect(a.chargeCredits).toBe(24);expect(b.usageEventId).toBe(a.usageEventId);expect(debited).toBe(24);expect(stored?.billing_organization_id).toBe("customer");expect(stored?.settlement.billingMode).toBe("customer_billable");expect(fetch).toHaveBeenCalledTimes(1);});
it("does not invoke AI without reservation or directional tariffs",async()=>{reserveFails=true;await expect(runMeteredMetaGeneration(input())).rejects.toThrow(/Saldo/);expect(fetch).not.toHaveBeenCalled();stored=null;reserveFails=false;m.rates.mockResolvedValue([]);await expect(runMeteredMetaGeneration(input())).rejects.toThrow(/Tarifa/);expect(fetch).not.toHaveBeenCalled();});
it("recovers a stored provider result without another provider call after settlement failure",async()=>{settleFails=true;await expect(runMeteredMetaGeneration(input())).rejects.toThrow(/conferência/);expect(stored?.status).toBe("uncertain");settleFails=false;const result=await runMeteredMetaGeneration(input());expect(result.chargeCredits).toBe(24);expect(debited).toBe(24);expect(fetch).toHaveBeenCalledTimes(1);});

it("includes every carousel image in the existing media tariff",async()=>{
 m.rates.mockResolvedValue([{unit:"input_token",providerCostPerUnit:0,connectyPricePerUnit:1,minimumChargeCredits:0},{unit:"output_token",providerCostPerUnit:0,connectyPricePerUnit:2,minimumChargeCredits:0},{unit:"media",providerCostPerUnit:0,connectyPricePerUnit:2,minimumChargeCredits:0}]);
 const r=await runMeteredMetaGeneration({...input(),mediaCount:3});expect(r.chargeCredits).toBe(30);expect(debited).toBe(30);
});

it("charges an image by its own price card and keeps the file out of the record",async()=>{
 m.rates.mockResolvedValue([]);
 vi.stubGlobal("fetch",vi.fn(async()=>new Response(JSON.stringify({usageMetadata:{promptTokenCount:100,candidatesTokenCount:1000,candidatesTokensDetails:[{modality:"IMAGE",tokenCount:1000}]},candidates:[{content:{parts:[{inlineData:{mimeType:"image/png",data:"PESADO"}}]}}]}),{status:200})));
 const price=(credits:number)=>({id:"r",cost:credits/10,credits});
 const run=()=>runMeteredMetaGeneration({...input(),card:{prices:{input:price(.01),output:price(.02),image_output:price(.05)},reserve:{input:200,image_output:2000,output:100}},
  compact:async d=>{(d.candidates as {content:{parts:{inlineData:{data:string}}[]}}[])[0].content.parts[0].inlineData.data="";return {...d,connecty_media:{id:"m1"}};}});
 const r=await run();expect(r.chargeCredits).toBe(51);expect(JSON.stringify(stored)).not.toContain("PESADO");
 expect(((await run()).data as {connecty_media:{id:string}}).connecty_media.id).toBe("m1");expect(debited).toBe(51);expect(fetch).toHaveBeenCalledTimes(1);
});
