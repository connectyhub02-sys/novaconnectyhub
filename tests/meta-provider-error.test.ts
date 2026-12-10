import {expect,it,vi} from 'vitest';
import * as crypto from 'node:crypto';
import {assertNotSender,metaErrorDiagnostic} from '../src/lib/meta/provider-error';
import {serverModuleHarness} from './helpers/server-module-harness';
import {officialPhone} from '../src/lib/meta/whatsapp-policy';

it('retains diagnostic fields while redacting credentials, URLs and private values',()=>{
 const result=metaErrorDiagnostic({code:100,message:'Invalid token private-token',type:'OAuthException',error_data:{messaging_product:'whatsapp',details:'Invalid to. OTP 123456. Bearer secret-bearer https://host/?token=secret'},fbtrace_id:'trace1',is_transient:false,error_subcode:12,access_token:'never-store',body:'never-store'},{httpStatus:400,endpoint:'12345/messages',method:'POST',secrets:['private-token','123456']});
 expect(result).toMatchObject({code:'100',http_status:400,fbtrace_id:'trace1',type:'OAuthException',error_subcode:12,is_transient:false});
 expect(result.error_data.details).toContain('Invalid to');
 for(const secret of ['private-token','123456','secret-bearer','https://','never-store'])expect(JSON.stringify(result)).not.toContain(secret);
});
it('blocks the exact sender and confirmed aliases but never guesses similar identities',()=>{
 expect(()=>assertNotSender('+55 (47) 9188-4838',['554791884838'])).toThrow(/próprio número/);
 expect(()=>assertNotSender('554791884838',['5547991884838','554791884838'])).toThrow();
 expect(()=>assertNotSender('554791884838',['5547991884838'])).not.toThrow();
});
it('captures the actual Graph error including trace and status without exposing credentials',async()=>{
 const fetch=vi.fn(async()=>Response.json({error:{code:100,message:'Bad request',error_data:{details:'Recipient must differ from sender'},fbtrace_id:'meta-trace'}},{status:400}));
 const cloud=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-cloud')>('src/lib/meta/whatsapp-cloud.ts',{'node:crypto':crypto},[],{fetch,Error});
 await expect(cloud.cloudRequest({graphVersion:'v25.0',appSecret:'secret'},'token','12345/messages',{})).rejects.toMatchObject({code:'100',uncertain:false,diagnostic:{http_status:400,fbtrace_id:'meta-trace',error_data:{details:'Recipient must differ from sender'}}});
});
it('blocks self-send before aliases, provider calls, templates, reservations or billing',async()=>{
 const fetch=vi.fn();const from=vi.fn(()=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:null,error:null})};return q;});
 const cloud=serverModuleHarness<typeof import('../src/lib/meta/whatsapp-cloud')>('src/lib/meta/whatsapp-cloud.ts',{'node:crypto':crypto,'./whatsapp-policy':{officialPhone}},[],{fetch,Error});
 await expect(cloud.sendOfficialMessage({from} as never,{organization_id:'org',phone_number_id:'12345',webhook_subscribed:true,display_phone:'+55 (47) 9188-4838'} as never,null,{phone:'554791884838',requestKey:'00000000-0000-0000-0000-000000000001',type:'template'})).rejects.toMatchObject({code:'recipient_is_sender'});
 expect(fetch).not.toHaveBeenCalled();expect(from.mock.calls).toEqual([['meta_whatsapp_messages']]);
});
