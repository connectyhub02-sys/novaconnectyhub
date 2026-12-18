import {beforeEach,it,vi,expect} from "vitest";
import {randomUUID} from "node:crypto";
import {studioImage,studioInput,extractStudioImage} from "@/lib/client-os/studio-image";
const test=vi.hoisted(()=>({
  billing:vi.fn(), auth:vi.fn(), key:vi.fn(), start:vi.fn(), settle:vi.fn(), fail:vi.fn(), reserve:vi.fn(), provider:vi.fn(),
}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/ai-api/model-service",()=>({assertAiModelAvailable:vi.fn()}));
vi.mock("@/lib/ai-api/gateway",()=>({
  AiApiError:class extends Error{constructor(public code:string,public status:number,text:string){super(text)}},
  rpc:vi.fn(),authorizeAiKey:test.auth,record:(obj:unknown)=>obj??{}
}));
vi.mock("@/lib/billing/trial",()=>({getOrganizationBillingAccess:test.billing}));
vi.mock("@/lib/billing/metered-usage",()=>({resolveActiveBillingRates:async()=>[]}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>({from:(name:string)=>({
  select(){return this},eq(){return this},in(){return this},order(){return {data:rates}},
  maybeSingle(){return name==="office_image_keys"?test.key():null},
  single(){return {data:{id:"key",model_id:"flash-2.5-image"}}}
})})}));
vi.mock("@/lib/ai-api/files",()=>({resolveAiFileParts:async()=>[]}));
vi.mock("@/lib/ai-api/provider-http",()=>({aiProviderRequest:test.provider}));
vi.mock("@/lib/ai-api/operation-ledger",()=>({beginAiOperation:test.start,reserveAiOperation:test.reserve,failAiOperation:test.fail,settleAiOperation:test.settle}));
const rates=["input","output","image_output"].map(meter=>({id:meter,meter,model_id:"flash-2.5-image",provider_cost:0.01,credit_price:0.02,effective_from:"2025-01-01"}));
const scope={org:"one",actor:"first",plan:"scale",shell:"client" as const,canManage:true};
const body={action:"quote",prompt:"Uma pizza na mesa de madeira",format:"carousel"};
const auth={project:{id:"project",organization_id:"one",max_output_tokens:2048},key:{id:"key"},billing:{planCode:"scale"}};
const output={candidates:[{content:{parts:[{inlineData:{mimeType:"image/png",data:"abcd"}}]}}],connectyhub:{request_id:"receipt",credits:11}};
beforeEach(()=>{
  vi.clearAllMocks();
  test.billing.mockResolvedValue({planCode:"scale",state:"paid_active"});
  test.auth.mockResolvedValue(auth);test.key.mockResolvedValue({data:{key_id:"key"}});
  test.provider.mockResolvedValue({totalTokens:21});
});
it("rejects invalid media and restricts generation to images",()=>{
  expect(()=>studioInput({...body,photo:"https://example.test"},"model",4096)).toThrow();
  expect(studioInput(body,"model",4096).generationConfig).toMatchObject({maxOutputTokens:2048,responseModalities:["TEXT","IMAGE"]});
  expect(extractStudioImage(output)).toMatchObject({requestId:"receipt",credits:11,image:{type:"image/png"}});
  expect(extractStudioImage({})).toHaveProperty("image",null);
});
it("does not reserve or generate during quotation and rejects swapped inputs",async()=>{
  const result=await studioImage(scope,body);
  expect(result).toHaveProperty("reservation");
  expect(test.start).not.toHaveBeenCalled();
  expect(test.reserve).not.toHaveBeenCalled();
  await expect(studioImage(scope,{...body,...result,id:randomUUID(),prompt:"outra descrição",action:"generate"})).rejects.toThrow(/reserva/);
  expect(test.start).not.toHaveBeenCalled();
});
it("checks the binding and the company before sending any content",async()=>{
  test.key.mockResolvedValueOnce({data:null});
  await expect(studioImage(scope,body)).rejects.toThrow(/habilitar/);
  await expect(studioImage({...scope,org:"other"},body)).rejects.toThrow();
  expect(test.provider).not.toHaveBeenCalled();
});
it("recovers a completed receipt without a second generation and rejects a larger reservation",async()=>{
  const q=await studioImage(scope,body);
  const input={...body,...q,action:"generate",id:randomUUID()};
  test.start.mockResolvedValueOnce({replay:output});
  expect(await studioImage(scope,input)).toMatchObject({requestId:"receipt",credits:11});
  const req=test.start.mock.calls[0][1] as Request;
  expect(req.headers.get("idempotency-key")).toBe("studio:first:"+input.id);
  test.start.mockResolvedValueOnce({model:{id:"flash-2.5-image",family:"image",providerId:"test",capabilities:["image_output"],methods:["generateContent"],inputCapacity:8192},prices:{input:{credits:1,cost:1},output:{credits:1,cost:1},image_output:{credits:1,cost:1}}});
  await expect(studioImage(scope,input)).rejects.toThrow(/reserva mudou/);
  expect(test.reserve).not.toHaveBeenCalled();
  expect(test.fail).toHaveBeenCalled();
  expect(test.settle).not.toHaveBeenCalled();
});
it("reserves before generating, settles measured image tokens and returns the receipt",async()=>{
  const q=await studioImage(scope,body);
  const prices=Object.fromEntries(rates.map(row=>[row.meter,{id:row.id,credits:row.credit_price,cost:row.provider_cost}]));
  test.start.mockResolvedValueOnce({id:"receipt",model:{id:"flash-2.5-image",family:"image",providerId:"test",capabilities:["image_output"],methods:["generateContent"],inputCapacity:8192},prices});
  test.provider.mockResolvedValueOnce({totalTokens:21}).mockResolvedValueOnce({...output,usageMetadata:{promptTokenCount:21,candidatesTokenCount:500,totalTokenCount:521}});
  test.settle.mockResolvedValueOnce(output);
  const result=await studioImage(scope,{...body,...q,action:"generate",id:randomUUID()});
  expect(test.reserve).toHaveBeenCalledTimes(1);
  expect(test.reserve.mock.invocationCallOrder[0]).toBeLessThan(test.provider.mock.invocationCallOrder[2]);
  expect(test.settle.mock.calls[0][2]).toMatchObject({input:21,image_output:500});
  expect(result).toMatchObject({requestId:"receipt",credits:11,image:{type:"image/png"}});
});
