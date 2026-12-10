import * as crypto from "node:crypto";
import {expect,it,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import * as policy from "../src/lib/meta/whatsapp-policy";
import type {OfficialConnection} from "../src/lib/meta/whatsapp-cloud";
function fixture() {
 const tables:Record<string,Record<string,unknown>[]>={};
 const db={from(table:string){tables[table]??=[];let action="select",payload:Record<string,unknown>={};const filters:((r:Record<string,unknown>)=>boolean)[]=[];
  const execute=(single=false)=>{let rows=tables[table].filter(r=>filters.every(f=>f(r)));if(action==="insert"||action==="upsert"){rows=[{id:crypto.randomUUID(),opted_out:false,...payload}];tables[table].push(...rows);}if(action==="update")rows.forEach(r=>Object.assign(r,payload));return {data:single?rows[0]??null:rows,error:null};};
  const q={select:()=>q,eq:(k:string,v:unknown)=>{filters.push(r=>r[k]===v);return q;},in:(k:string,v:unknown[])=>{filters.push(r=>v.includes(r[k]));return q;},is:()=>q,order:()=>q,limit:()=>q,insert:(v:Record<string,unknown>)=>{action="insert";payload=v;return q;},upsert:(v:Record<string,unknown>)=>{action="upsert";payload=v;return q;},update:(v:Record<string,unknown>)=>{action="update";payload=v;return q;},single:async()=>execute(true),maybeSingle:async()=>execute(true),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve(execute()).then(resolve)};return q;},rpc:vi.fn(async()=>({data:true,error:null}))};
 const template={id:"111222",name:"login_code",status:"APPROVED",category:"AUTHENTICATION",language:"pt_BR",components:[{type:"BODY",text:"{{1}} é seu código."},{type:"BUTTONS",buttons:[{type:"URL",text:"Copiar código",url:"https://www.whatsapp.com/otp/code/?code=otp{{1}}"}]}]};
 const fetch=vi.fn(async(url:URL)=>Response.json(url.pathname.endsWith("/message_templates")?{data:[template]}:{messages:[{id:"wamid.test"}]}));
 const billing={reserveOfficialMessageCharge:vi.fn(async()=>({billing:"customer_meta"})),recordOfficialMessagePricing:vi.fn(),releaseOfficialMessageCharge:vi.fn(),linkOfficialMessageCharge:vi.fn()};
 const mod=serverModuleHarness<typeof import("../src/lib/meta/whatsapp-cloud")>("src/lib/meta/whatsapp-cloud.ts",{
  "node:crypto":crypto,"./whatsapp-policy":policy,"@/lib/client-os/guided-oauth":{loadMetaGuidedOAuthConfig:async()=>({graphVersion:"v25.0",appSecret:"fake-secret"})},
  "@/lib/security/credentials-crypto":{decryptCredentialValue:()=>"test-token"},"@/lib/whatsapp/outbound-links":{collectOutboundLinks:()=>[]},
  "./whatsapp-recipient":{recipientAliases:async()=>[],recipientIdentity:(phone:string)=>({phone,phones:[phone]}),recordRecipientIdentity:async()=>{}},"./message-billing-policy":{expectedMessageCategory:()=>"AUTHENTICATION"},"./message-billing":billing,
 },[],{fetch,process:{env:{CREDENTIAL_ENCRYPTION_KEY:"test-only-hmac-secret"}}});
 const connection={organization_id:"org",phone_number_id:"123456",waba_id:"654321",webhook_subscribed:true,encrypted_token:"encrypted"} as OfficialConnection;
 const body={phone:"5511999990000",requestKey:crypto.randomUUID(),type:"template",templateName:"login_code",language:"pt_BR",consent:true,consentNote:"Titular solicitou login"};
 return {mod,db:db as never,tables,fetch,billing,connection,body};
}
it("sends OTP only to Meta, masks durable content and deduplicates replay",async()=>{
 const f=fixture(),code="839201",options={authentication:{code,expiresAt:new Date(Date.now()+60000).toISOString()},beforeSend:vi.fn(async()=>{})};
 const result=await f.mod.sendOfficialMessage(f.db,f.connection,"actor",f.body,options);
 expect(result.status).toBe("accepted");expect(options.beforeSend).toHaveBeenCalledTimes(2);
 const calls=f.fetch.mock.calls as unknown as [URL,RequestInit][];expect(calls.filter(([u])=>u.pathname.endsWith("/messages"))).toHaveLength(1);expect(String(calls.at(-1)![1].body)).toContain(code);
 expect(JSON.stringify(f.tables)).not.toContain(code);expect(f.tables.meta_whatsapp_messages[0].text_content).toBe("[Código de autenticação ocultado]");
 await f.mod.sendOfficialMessage(f.db,f.connection,"actor",f.body,options);expect(f.fetch).toHaveBeenCalledTimes(2);
});
it('persists provider diagnostics without OTP or credentials and preserves the failed reservation on replay',async()=>{
 const f=fixture(),original=f.fetch.getMockImplementation()!;
 f.fetch.mockImplementation(async(url:URL)=>url.pathname.endsWith('/messages')?Response.json({error:{code:100,message:'Invalid request',error_data:{details:'Invalid code 839201 token test-token'},fbtrace_id:'trace-auth'}},{status:400}):original(url));
 const options={authentication:{code:'839201',expiresAt:new Date(Date.now()+60000).toISOString()}};
 await expect(f.mod.sendOfficialMessage(f.db,f.connection,'actor',f.body,options)).rejects.toMatchObject({code:'100',uncertain:false});
 expect(f.tables.meta_whatsapp_messages[0]).toMatchObject({status:'failed',error_code:'100',error_details:{http_status:400,fbtrace_id:'trace-auth'}});
 expect(JSON.stringify(f.tables)).not.toContain('839201');expect(JSON.stringify(f.tables)).not.toContain('test-token');
 const calls=f.fetch.mock.calls.length;
 expect(await f.mod.sendOfficialMessage(f.db,f.connection,'actor',f.body,options)).toMatchObject({status:'failed'});
 expect(f.fetch).toHaveBeenCalledTimes(calls);
});
it("blocks expired OTP before Meta send and rejects normal campaign-style authentication",async()=>{
 const f=fixture();await expect(f.mod.sendOfficialMessage(f.db,f.connection,"actor",f.body,{authentication:{code:"839201",expiresAt:new Date(Date.now()-1000).toISOString()}})).rejects.toThrow(/expiração/);
 expect(f.fetch).toHaveBeenCalledTimes(1);expect(f.tables.meta_whatsapp_messages).toHaveLength(0);
 await expect(f.mod.sendOfficialMessage(f.db,f.connection,"actor",f.body)).rejects.toThrow(/individual/);
});
it("rechecks revocation immediately before transport and records no provider send",async()=>{
 const f=fixture();let count=0;
 await expect(f.mod.sendOfficialMessage(f.db,f.connection,"actor",f.body,{authentication:{code:"839201",expiresAt:new Date(Date.now()+60000).toISOString()},beforeSend:async()=>{if(++count===2)throw Error("revoked");}})).rejects.toThrow("revoked");
 expect(f.fetch).toHaveBeenCalledTimes(1);expect(f.tables.meta_whatsapp_messages[0].status).toBe("failed");expect(JSON.stringify(f.tables)).not.toContain("839201");
});
