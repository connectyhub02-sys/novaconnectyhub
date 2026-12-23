import {NextResponse,type NextRequest} from 'next/server';
import {officialAccess,OfficialAccessError} from '@/lib/meta/whatsapp-auth';
import {contactListId,loadContactList,saveContactList} from '@/lib/meta/contact-lists';
import {MAX_CONTACT_BYTES,parseContactText} from '@/lib/meta/contact-list-policy';
import {readContactFile} from '@/lib/meta/contact-list-file';
export const runtime='nodejs';export const dynamic='force-dynamic';
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(e:unknown)=>json({error:e instanceof Error?e.message:'Não foi possível carregar a lista.'},e instanceof OfficialAccessError?e.status:422);
async function scoped(request:NextRequest){
 const auth=await officialAccess(request);
 const expected=request.nextUrl.searchParams.get('company');
 if(expected!==null&&expected!==auth.organizationId)throw new OfficialAccessError("A empresa ativa mudou. Reabra Ligações.",403);
 return auth;
}
export async function GET(request:NextRequest){try{
 const auth=await scoped(request),params=request.nextUrl.searchParams,id=params.get('id');
 if(id){const list=await loadContactList(auth.client,auth.organizationId,id);const history=await auth.client.from('meta_whatsapp_campaigns').select('id,name,status,created_at').eq('organization_id',auth.organizationId).eq('contact_list_id',list.id).order('created_at',{ascending:false}).limit(20);if(history.error)throw new Error('Não foi possível carregar o histórico.');return json({list:{...list,campaigns:history.data}});}
 const offset=Number(params.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0||offset>100000)throw new Error('Página inválida.');
 if(params.get("source")==="inbox"){
   const {readAudience}=await import("@/lib/voice-pilot/audience");
   return json(await readAudience(auth.client,auth.organizationId,params,offset));
 }
 let query=auth.client.from('meta_whatsapp_contact_lists').select('id,name,revision,contact_count,created_at,updated_at',{count:'exact'}).eq('organization_id',auth.organizationId).is('archived_at',null);
 const q=params.get('q')?.trim();if(q){if(q.length>120)throw new Error('Busca muito longa.');query=query.ilike('name','%'+q.replace(/[\\%_]/g,'\\$&')+'%');}
 const result=await query.order('updated_at',{ascending:false}).order('id').range(offset,offset+49);if(result.error)throw new Error('Não foi possível carregar as listas.');return json({lists:result.data,total:result.count,next:offset+result.data.length<(result.count||0)?offset+50:null});
 }catch(e){return fail(e);}}
export async function POST(request:NextRequest){try{
 const auth=await scoped(request);
 if(Number(request.headers.get('content-length'))>MAX_CONTACT_BYTES+100000)throw new Error('Use um arquivo de até 5 MB.');
 const form=await request.formData(),file=form.get('file'),text=form.get('text');
 if(typeof text==='string'&&Buffer.byteLength(text)>MAX_CONTACT_BYTES)throw new Error('Use até 5 MB de contatos.');
 const report=file instanceof File?await readContactFile(file):typeof text==='string'?parseContactText(text):null;
 if(!report)throw new Error('Selecione um arquivo ou preencha os contatos.');
 if(!report.valid)return json({error:'Nenhum contato com formato válido. Corrija o arquivo usando o modelo.',report},422);
 if(form.get('action')==='preview')return json({report});
 if(form.get('action')!=='save'||form.get('accepted')!=='true')throw new Error('Confira os contatos e confirme o salvamento.');
 const list=await saveContactList(auth.client,auth.organizationId,auth.actorId,{id:form.get('id'),revision:form.get('revision'),name:form.get('name')},report);return json({list});
 }catch(e){return fail(e);}}
export async function DELETE(request:NextRequest){try{
 const auth=await officialAccess(request),id=contactListId(request.nextUrl.searchParams.get('id'));
 const result=await auth.client.from('meta_whatsapp_contact_lists').update({archived_at:new Date().toISOString()}).eq('organization_id',auth.organizationId).eq('id',id).is('archived_at',null).select('id').maybeSingle();
 if(result.error||!result.data)throw new Error('Lista não encontrada nesta conta.');return json({archived:true});
 }catch(e){return fail(e);}}
