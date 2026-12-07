import {expect,it,vi} from "vitest";
import * as crypto from "node:crypto";
import {serverModuleHarness} from "./helpers/server-module-harness";
import * as policy from "../src/lib/meta/whatsapp-policy";
import * as workspace from "../src/lib/meta/whatsapp-workspace-policy";
import * as interaction from "../src/lib/meta/interaction-policy";
import * as mediaPolicy from "../src/lib/meta/template-media-policy";
import * as billingPolicy from "../src/lib/meta/message-billing-policy";
const key="00000000-0000-4000-8000-000000000001";
function fixture({windowOpen=true,failLinks=false,optOut=false}:{windowOpen?:boolean;failLinks?:boolean;optOut?:boolean}={}){
 const events:string[]=[],writes:Array<{table:string;data:Record<string,unknown>}>=[];
 const template:workspace.OfficialTemplate={id:"333333",name:"survey_links",language:"pt_BR",category:"MARKETING",status:"APPROVED",components:[{type:"BODY",text:"Convite"},{type:"BUTTONS",buttons:[{type:"URL",text:"Site",url:"https://example.com/w/{{1}}"},{type:"FLOW",text:"Responder",flow_id:"444444"}]}],survey:interaction.initialSurvey,actionTargets:{"0":"https://example.com/imovel"}};
 const fetch=vi.fn(async(url:URL,init:RequestInit)=>{void init;if(url.pathname.endsWith('/message_templates'))return Response.json({data:[template]});events.push("provider_send");return Response.json({messages:[{id:"wamid.sent"}]});});
 const release=vi.fn(),reserve=vi.fn(async()=>({billing:"connectyhub"}));
 const client={rpc:vi.fn(async(name:string)=>({data:name==="meta_whatsapp_contact_allowed"?!optOut:null,error:null})),from(table:string){let selected="",operation="select";
  const result=()=>({error:table==="whatsapp_outbound_links"&&failLinks?{message:"write failed"}:null,data:table==="meta_whatsapp_messages"&&selected==="occurred_at"?{occurred_at:new Date(Date.now()-(windowOpen?0:25*3600000)).toISOString()}:table==="meta_whatsapp_contacts"?(operation==="update"?{phone:"5547999991111"}:[{opted_out:false}]):table==="integration_credentials"?[]:operation==="insert"?{id:"local-message",status:"sending"}:null});
  const q={select:(v:string)=>{selected=v;return q;},order:()=>q,limit:()=>q,eq:()=>q,is:()=>q,in:()=>q,insert:(data:Record<string,unknown>)=>{operation="insert";writes.push({table,data});events.push(table);return q;},upsert:()=>q,update:()=>{operation="update";return q;},maybeSingle:async()=>result(),single:async()=>result(),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve(result()).then(resolve)};return q;
 }};
 const cloud=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-cloud')>('src/lib/meta/whatsapp-cloud.ts',{
  "node:crypto":crypto,"./whatsapp-policy":policy,"./whatsapp-workspace-policy":workspace,"./interaction-policy":interaction,"./template-media-policy":mediaPolicy,
  "./template-media":{templateImagesForSend:async()=>[]},"./template-extras":{attachTemplateExtras:async(_c:unknown,_conn:unknown,templates:unknown)=>templates},
  "./whatsapp-recipient":{recipientIdentity:(phone:string)=>({phone,phones:[phone]}),recipientAliases:async()=>[],recordRecipientIdentity:async()=>{}},
  "@/lib/client-os/guided-oauth":{loadMetaGuidedOAuthConfig:async()=>({graphVersion:"v25.0",appSecret:"test"})},"@/lib/security/credentials-crypto":{decryptCredentialValue:()=>"test"},"@/lib/whatsapp/outbound-links":{collectOutboundLinks:()=>[]},"./message-billing-policy":billingPolicy,"./message-billing":{reserveOfficialMessageCharge:reserve,releaseOfficialMessageCharge:release,linkOfficialMessageCharge:async()=>{},recordOfficialMessagePricing:async()=>{}},
 },[],{fetch});
 const send=(body:Record<string,unknown>)=>cloud.sendOfficialMessage(client as never,{organization_id:"org-a",phone_number_id:"222222",waba_id:"111111",webhook_subscribed:true,encrypted_token:"test"} as never,"actor",{phone:"5547999991111",requestKey:key,...body});
 return {send,fetch,writes,events,reserve,release};
}
it("sends a native list only in the service window and archives its definition",async()=>{
 const f=fixture();await f.send({type:"interactive",text:"Como ajudar?",list:interaction.initialList});
 const payload=JSON.parse(f.fetch.mock.calls[0][1].body as string);expect(payload.interactive.type).toBe("list");expect(payload.interactive.action.sections[0].rows).toHaveLength(2);
 expect(f.writes.find(w=>w.table==="meta_whatsapp_messages")?.data.content).toMatchObject({interactive:payload.interactive});
 const closed=fixture({windowOpen:false});await expect(closed.send({type:"interactive",text:"Olá",list:interaction.initialList})).rejects.toThrow("24 horas");expect(closed.fetch).not.toHaveBeenCalled();expect(closed.reserve).not.toHaveBeenCalled();
});
it("prepares tracked links before sending and keeps the survey schema only in the local archive",async()=>{
 const f=fixture();await f.send({type:"template",templateName:"survey_links",language:"pt_BR",parameters:[],consent:true,consentNote:"Autorizou no cadastro"});
 const payload=JSON.parse(f.fetch.mock.calls.at(-1)![1].body as string);
 expect(payload.survey).toBeUndefined();expect(payload.templatePreview).toBeUndefined();expect(payload.template.components[1].parameters[0].action.flow_token).toBe(key);
 const token=payload.template.components[0].parameters[0].text;expect(token).toMatch(/^[0-9a-f-]{36}$/);expect(token).not.toBe("preview");
 expect(f.events.indexOf('whatsapp_outbound_links')).toBeLessThan(f.events.indexOf('provider_send'));
 expect(f.writes.find(w=>w.table==='meta_whatsapp_messages')?.data.content).toMatchObject({survey:interaction.initialSurvey});
});
it("never sends or retains a charge when the tracked link cannot be saved",async()=>{
 const f=fixture({failLinks:true});await expect(f.send({type:"template",templateName:"survey_links",language:"pt_BR",parameters:[],consent:true,consentNote:"Autorizou no cadastro"})).rejects.toThrow("não foi enviada");expect(f.events).not.toContain("provider_send");expect(f.release).toHaveBeenCalled();
});
it("preserves opt-out for lists before billing or provider calls",async()=>{
 const f=fixture({optOut:true});await expect(f.send({type:"interactive",text:"Olá",list:interaction.initialList})).rejects.toThrow("desativado");expect(f.fetch).not.toHaveBeenCalled();expect(f.reserve).not.toHaveBeenCalled();
});
