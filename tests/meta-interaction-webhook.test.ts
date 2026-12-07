import {expect,it,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import {officialOptOut,officialPhone} from "../src/lib/meta/whatsapp-policy";
it("persists the shared opt-out before a report failure and retries only idempotent writes",async()=>{
 const events:string[]=[];
 const client={from:(table:string)=>{const q={select:()=>q,eq:()=>q,is:()=>q,update:()=>{events.push(table);return q;},upsert:()=>q,maybeSingle:async()=>({data:{organization_id:"org-a",waba_id:"111111",coexistence:false},error:null}),then:(resolve:(r:unknown)=>unknown)=>Promise.resolve({data:[{id:"inbound"}],error:null}).then(resolve)};return q;},rpc:vi.fn(async(name:string)=>{events.push(name);return {data:name==="opt_out_lead_contact"?true:"lead",error:null};})};
 let unavailable=true;
 const webhook=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-webhook')>('src/lib/meta/whatsapp-webhook.ts',{
  "./whatsapp-policy":{officialOptOut,officialPhone},"./whatsapp-contact-profile":{officialInboundProfileName:()=>null},
  "./interaction-responses":{receivedInteraction:async()=>({kind:"list",title:"Lista",answers:[{question:"Escolha",answer:"Sair da lista"}],text:"Lista\nEscolha: Sair da lista"}),saveInteraction:async()=>{events.push('report');if(unavailable)throw new Error('Report unavailable');}},
 });
 const payload={entry:[{id:"111111",changes:[{field:"messages",value:{metadata:{phone_number_id:"222222"},messages:[{id:"wamid.inbound",from:"5547999991111",type:"interactive",timestamp:String(Math.floor(Date.now()/1000)),interactive:{type:"list_reply",list_reply:{id:"option_0",title:"Sair da lista"}}}]}}]}]};
 await expect(webhook.ingestOfficialWhatsApp(payload,client as never)).rejects.toThrow("Report unavailable");
 expect(events.indexOf('opt_out_lead_contact')).toBeLessThan(events.indexOf('report'));
 expect(client.rpc).toHaveBeenCalledWith('opt_out_lead_contact',{p_org:'org-a',p_lead:'lead',p_source:'meta_whatsapp'});
 unavailable=false;expect(await webhook.ingestOfficialWhatsApp(payload,client as never)).toMatchObject({stored:1});
});
