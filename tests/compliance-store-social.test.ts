import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as store } from "@/app/api/dashboard/sales-catalog/route";
import { POST as admin, PATCH as editAdmin } from "@/app/api/admin/platform-products/route";
import { assertSocialProductsAllowed, currentSocialRules, socialProductPolicy } from "@/lib/meta/social-product-compliance";
import { checkProductAgainstCompliance } from "@/lib/compliance/product-compliance";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/admin-auth",()=>({requirePlatformAdmin:async()=>({userId:"admin"})}));
vi.mock("@/lib/supabase/profile",()=>({getCurrentWorkspace:async()=>({user:{id:"owner"}})}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:()=>db}));

const rule={id:"r",name:"Teste",country_code:"BR",keywords:["amostra"],action:"block_all",is_enabled:true,blocked_message:"Item indisponível."};
const item={id:"product",title:"Camiseta azul",metadata:{category:"Amostra"}};
const tables:string[]=[];
const db={from(table:string){
  tables.push(table);
  const q={select(){return q;},eq(){return q;},
    in(){return {data:table==="platform_product_compliance_rules"?[rule]:[item]};}};
  return q;
}} as unknown as Parameters<typeof currentSocialRules>[0];
beforeEach(()=>{tables.length=0;rule.is_enabled=true;rule.action="block_all";});

for(const [name,handler,method,field] of [
  ["store",store,"POST","category"],["platform",admin,"POST","shortDescription"],["platform edit",editAdmin,"PATCH","name"],
] as const){
  it("rejects a blocked "+name+" item before writing to the catalog",async()=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({name:"Camiseta",commercialDescription:"Tecido leve",title:"Camiseta",
      description:"Tecido leve",productId:"11111111-1111-4111-8111-111111111111",[field]:"Amostra"}))form.set(key,value);
    const response=await handler(new NextRequest("https://store.example/test",{method,body:form}));
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({code:"product_not_accepted",rule:"Teste"});
    expect(tables).toEqual(["platform_product_compliance_rules"]);
  });
}
it("checks the current switch on every save and respects a checkout-only block",async()=>{
  rule.is_enabled=false;
  expect(await checkProductAgainstCompliance(db,["amostra"])).toBeNull();
  rule.is_enabled=true;
  expect(await checkProductAgainstCompliance(db,["amostra"])).toMatchObject({code:"product_not_accepted"});
  rule.action="block_checkout";
  expect(await checkProductAgainstCompliance(db,["amostra"])).toBeNull();
});
it("checks an existing product by category even when the reply uses its name only",async()=>{
  const policy=socialProductPolicy(await currentSocialRules(db),[item]);
  expect(policy.allowed(item)).toBe(false);
  expect(policy.match("Quero a camiseta azul")).toMatchObject({id:"r"});
  expect(policy.match("Quero outra camiseta")).toBeNull();
});
it("catches text, photos and quotes queued while the rule was off",async()=>{
  const send=(meta:Record<string,unknown>,text="Segue o produto.")=>assertSocialProductsAllowed(db,"org",meta,text);
  const photo={social_photo_product:item.id};
  rule.is_enabled=false;
  await expect(send(photo)).resolves.toBeUndefined();
  rule.is_enabled=true;
  await expect(send(photo)).rejects.toThrow("bloqueado");
  await expect(send({},"Veja esta amostra.")).rejects.toThrow("bloqueada");
  await expect(send({social_product_ids:[item.id]})).rejects.toThrow("bloqueado");
  rule.action="block_checkout";
  await expect(send(photo)).resolves.toBeUndefined();
  await expect(send({private_quote:{lines:[{productId:item.id}]}})).rejects.toThrow("bloqueado");
});
