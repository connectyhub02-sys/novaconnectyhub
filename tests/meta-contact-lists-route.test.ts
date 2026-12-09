import {beforeEach,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
vi.mock('server-only',()=>({}));
const m=vi.hoisted(()=>({access:vi.fn(),load:vi.fn(),save:vi.fn()}));
vi.mock('@/lib/meta/whatsapp-auth',()=>({officialAccess:m.access,OfficialAccessError:class extends Error{constructor(message:string,public status:number){super(message);}}}));
vi.mock('@/lib/meta/contact-lists',()=>({loadContactList:m.load,saveContactList:m.save,contactListId:(v:unknown)=>v}));
import {GET,POST,DELETE} from '../src/app/api/dashboard/integrations/meta/whatsapp/lists/route';
import {OfficialAccessError} from '../src/lib/meta/whatsapp-auth';
const url='https://www.connectyhub.com.br/api/dashboard/integrations/meta/whatsapp/lists';
const request=(text:string,action='preview')=>{const form=new FormData();form.set('action',action);form.set('text',text);form.set('name','Clientes');form.set('id','00000000-0000-4000-8000-000000000003');form.set('revision','0');form.set('organizationId','victim');if(action==='save')form.set('accepted','true');return new NextRequest(url,{method:'POST',body:form});};
beforeEach(()=>{vi.clearAllMocks();m.access.mockResolvedValue({client:{},organizationId:'owned',actorId:'actor'});m.save.mockResolvedValue({id:'saved'});});
it('requires access for every verb, before reading any file or list',async()=>{
 m.access.mockRejectedValue(new OfficialAccessError('Sessão obrigatória.',401));
 expect((await GET(new NextRequest(url))).status).toBe(401);expect((await POST(request('nome;telefone\nA;5511999990001'))).status).toBe(401);expect((await DELETE(new NextRequest(url+'?id=x',{method:'DELETE'}))).status).toBe(401);expect(m.load).not.toHaveBeenCalled();expect(m.save).not.toHaveBeenCalled();
});
it('preview never saves, partial save passes only valid rows and the authorized tenant',async()=>{
 const text='nome;telefone\nMaria;5511999990001\nJoão;abc';const preview=await POST(request(text));expect(preview.status).toBe(200);expect((await preview.json()).report).toMatchObject({valid:1,errors:1});expect(m.save).not.toHaveBeenCalled();
 expect((await POST(request(text,'save'))).status).toBe(200);expect(m.save.mock.lastCall?.slice(1,3)).toEqual(['owned','actor']);expect(m.save.mock.lastCall?.[4].contacts).toEqual([{name:'Maria',phone:'5511999990001'}]);
});
it('unreadable or entirely invalid files cannot save',async()=>{
 for(const text of ['email;cidade\na;b','nome;telefone\nA;bad'])expect((await POST(request(text,'save'))).status).toBe(422);expect(m.save).not.toHaveBeenCalled();
});
