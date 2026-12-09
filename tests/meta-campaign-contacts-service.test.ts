import {expect,it,vi} from "vitest";
import {serverModuleHarness} from "./helpers/server-module-harness";
import * as workspace from "../src/lib/meta/whatsapp-workspace-policy";
import {campaignContactExample} from "../src/lib/meta/campaign-contacts";
function setup(text="Novidades para você.",parameters:unknown[]=[]){
 const rpc=vi.fn(async()=>({data:"campaign-id",error:null}));
 const connection=vi.fn(async()=>({webhook_subscribed:true}));
 const service=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-campaigns')>('src/lib/meta/whatsapp-campaigns.ts',{
 './whatsapp-cloud':{officialConnection:connection,listOfficialTemplates:async()=>[{name:'novidades',language:'pt_BR',category:'MARKETING',status:'APPROVED',components:[{type:'BODY',text}]}]},
 './whatsapp-workspace-policy':workspace,'./template-media':{templateImagesForSend:async()=>[]},'@/lib/whatsapp/outbound-links':{collectOutboundLinks:()=>[]}
 });
 return{rpc,connection,run:(phones:string,scheduledAt?:string)=>service.prepareOfficialCampaign({rpc} as never,'authorized-org','actor',{name:'Campanha',sender:'12345',phones,templateName:'novidades',language:'pt_BR',parameters,consent:true,consentNote:'Inscrição no formulário',requestKey:'00000000-0000-4000-8000-000000000001',scheduledAt})};
}
it("passes imported names through the authorized campaign service to atomic storage",async()=>{
 const f=setup();expect(await f.run(campaignContactExample)).toEqual({id:'campaign-id'});
 expect(f.rpc).toHaveBeenCalledWith('create_meta_whatsapp_campaign_with_contacts',expect.objectContaining({p_org:'authorized-org',p_actor:'actor',p_sender:'12345',p_phones:[{name:'Maria Exemplo',phone:'5511999990001'},{name:'João Exemplo',phone:'5521999990002'}]}));
});
it("keeps the legacy request contract and fails invalid CSV before persisting",async()=>{
 const f=setup();await f.run('5511999990001');expect(f.rpc).toHaveBeenCalledWith('create_meta_whatsapp_campaign',expect.objectContaining({p_phones:['5511999990001']}));
 f.rpc.mockClear();await expect(f.run('nome;telefone\nMaria;invalid')).rejects.toThrow('linha 2');expect(f.rpc).not.toHaveBeenCalled();
});
it("persists future schedules for named and phone-only audiences and rejects past dates before touching the connection",async()=>{
 const f=setup(),scheduledAt=new Date(Date.now()+86400000).toISOString();
 for(const audience of ['5511999990001',campaignContactExample]){
  await f.run(audience,scheduledAt);expect(f.rpc).toHaveBeenLastCalledWith(expect.any(String),expect.objectContaining({p_scheduled:scheduledAt}));
 }
 f.rpc.mockClear();f.connection.mockClear();
 await expect(f.run('5511999990001','2020-01-01T09:00:00Z')).rejects.toThrow('futuros');
 expect(f.rpc).not.toHaveBeenCalled();expect(f.connection).not.toHaveBeenCalled();
});

it("persists explicit name bindings with names and refuses missing names before creating a campaign",async()=>{
 const binding={source:"recipient_name",fallback:""},f=setup("Olá, {{1}}!",[binding]);await f.run(campaignContactExample);expect(f.rpc).toHaveBeenCalledWith('create_meta_whatsapp_campaign_with_contacts',expect.objectContaining({p_parameters:[binding]}));
 f.rpc.mockClear();await expect(f.run('nome;telefone\n;5511999990001')).rejects.toThrow('Falta o nome');expect(f.rpc).not.toHaveBeenCalled();
 const fallback=setup("Olá, {{1}}!",[{source:"recipient_name",fallback:"amigo(a)"}]);await fallback.run('5511999990001');expect(fallback.rpc).toHaveBeenCalledWith('create_meta_whatsapp_campaign',expect.objectContaining({p_parameters:[{source:"recipient_name",fallback:"amigo(a)"}]}));
});
