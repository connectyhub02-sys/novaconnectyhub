import {expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as workspace from '../src/lib/meta/whatsapp-workspace-policy';
const id='00000000-0000-4000-8000-000000000001';
const template={name:'offer',language:'pt_BR',category:'MARKETING',status:'APPROVED',components:[{type:'BODY',text:'Olá, {{1}}!'}]};
function setup(){
 const draft={id,updatedAt:'2026-12-11T13:00:00+00:00',contacts:[{phone:'5511999990001',name:'Maria'}]};
 const rpc=vi.fn(async(name:string)=>({data:name==='meta_campaign_edit_snapshot'?draft:id,error:null}));
 const connection=vi.fn(async()=>({webhook_subscribed:true}));
 const load=vi.fn();
 const service=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-campaigns')>('src/lib/meta/whatsapp-campaigns.ts',{
 './whatsapp-cloud':{officialConnection:connection,listOfficialTemplates:async()=>[template]},'./contact-lists':{loadContactList:load},
 './whatsapp-workspace-policy':workspace,'./template-media':{templateImagesForSend:async()=>[]},'@/lib/whatsapp/outbound-links':{collectOutboundLinks:()=>[]}
 });
 const body={action:'campaign_update',id,expectedUpdatedAt:draft.updatedAt,name:'Editada',sender:'sender',templateName:'offer',language:'pt_BR',parameters:[{source:'recipient_name',fallback:''}],consent:true,consentNote:'Formulário autorizado',keepAudience:true,requestKey:id};
 return {rpc,connection,load,draft,body,service};
}
it('keeps tenant-scoped frozen names and sends the existing campaign ID to update, never create',async()=>{
 const f=setup();await f.service.prepareOfficialCampaign({rpc:f.rpc} as never,'owned','actor',f.body);
 expect(f.rpc).toHaveBeenNthCalledWith(1,'meta_campaign_edit_snapshot',{p_org:'owned',p_id:id});
 expect(f.rpc).toHaveBeenNthCalledWith(2,'update_meta_campaign_draft',expect.objectContaining({p_org:'owned',p_id:id,p_keep:true,p_contacts:null,p_expected:f.draft.updatedAt}));
 expect(f.load).not.toHaveBeenCalled();
});
it('validates personalization against every frozen name before changing the draft',async()=>{
 const f=setup();f.draft.contacts[0].name='';
 await expect(f.service.prepareOfficialCampaign({rpc:f.rpc} as never,'owned','actor',f.body)).rejects.toThrow('Falta o nome');
 expect(f.rpc).toHaveBeenCalledTimes(1);
});
it('rejects invalid edit identifiers before reading contacts or calling Meta',async()=>{
 const f=setup();await expect(f.service.officialCampaignDraft({rpc:f.rpc} as never,'owned','invalid')).rejects.toThrow('Campanha inválida');expect(f.rpc).not.toHaveBeenCalled();expect(f.connection).not.toHaveBeenCalled();
});
