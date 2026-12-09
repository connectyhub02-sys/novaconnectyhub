import {it,expect,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as policy from '../src/lib/meta/whatsapp-workspace-policy';
it('validates the persisted audience and prepares by list id/revision, ignoring forged client contacts',async()=>{
 const load=vi.fn(async()=>({id:'list',revision:3,contacts:[{name:'Maria',phone:'5511999990001'}]})),rpc=vi.fn(async()=>({data:'campaign',error:null}));
 const service=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-campaigns')>('src/lib/meta/whatsapp-campaigns.ts',{'./contact-lists':{loadContactList:load},'./whatsapp-cloud':{officialConnection:async()=>({webhook_subscribed:true}),listOfficialTemplates:async()=>[{name:'modelo',language:'pt_BR',status:'APPROVED',category:'MARKETING',components:[{type:'BODY',text:'Olá, {{1}}!'}]}]},'./template-media':{templateImagesForSend:async()=>[]},'./whatsapp-workspace-policy':policy,'@/lib/whatsapp/outbound-links':{collectOutboundLinks:()=>[]}});
 const body={sender:'sender',name:'Campanha',consent:true,consentNote:'Formulário de inscrição',requestKey:'00000000-0000-4000-8000-000000000001',templateName:'modelo',language:'pt_BR',parameters:[{source:'recipient_name',fallback:''}],listId:'list',listRevision:3,phones:'invalid-forged'};
 await service.prepareOfficialCampaign({rpc} as never,'owned','actor',body);expect(load).toHaveBeenCalledWith(expect.anything(),'owned','list',3);expect(rpc).toHaveBeenCalledWith('create_meta_campaign_from_list',expect.objectContaining({p_org:'owned',p_list:'list',p_revision:3}));expect((rpc.mock.calls as unknown as unknown[][])[0][1]).not.toHaveProperty('p_phones');
 load.mockRejectedValueOnce(new Error('Lista de outra conta'));rpc.mockClear();await expect(service.prepareOfficialCampaign({rpc} as never,'other','actor',body)).rejects.toThrow();expect(rpc).not.toHaveBeenCalled();
});
