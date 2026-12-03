import {NextRequest,NextResponse} from 'next/server';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {randomUUID} from 'node:crypto';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {validatePublicWriteRequest} from '@/lib/security/public-request-guard';
import {boundedBytes} from '@/lib/social/media';
import {videoAccess,videoJob,videoOverview,videoBucket} from '@/lib/video-services/server';
import {videoSelection,videoFile,videoTransition,videoPartBytes} from '@/lib/video-services/policy';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const fail=(e:unknown)=>NextResponse.json({error:e instanceof Error?e.message:'Não foi possível concluir.'},{status:e instanceof Error&&e.message==='Sessão obrigatória.'?401:422});
export async function GET(request:NextRequest){
 try{return NextResponse.json(await videoOverview(await videoAccess(request.nextUrl.searchParams.get('admin')==='1')));}catch(e){return fail(e);}
}
export async function POST(request:NextRequest){
 try{
  if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem inválida.'},{status:403});
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'video-services',maxPayloadBytes:70000,rateLimit:{limit:180,windowMs:60000}});if(!guard.ok)return NextResponse.json({error:guard.message},{status:guard.status});
  if(!request.body)throw Error('Conteúdo obrigatório.');const body=JSON.parse((await boundedBytes(request.body,70000)).toString());
  const a=await videoAccess(request.nextUrl.searchParams.get('admin')==='1');const {client,user,admin}=a;
  if(body.action==='cancelRenewals'){
   const r=await client.rpc('cancel_video_renewals',{p_user:user,p_subscription:body.subscriptionId});if(r.error)throw Error(r.error.message.includes('IN_PROGRESS')?'Existe uma cobrança em conferência. Fale com a equipe para concluir o cancelamento com segurança.':'Não foi possível cancelar as renovações.');return NextResponse.json({ok:true});
  }
  if(body.action==='publishingCheckout'){
   if(!/^[0-9a-f-]{36}$/i.test(body.requestId??'')||!/^[0-9a-f-]{36}$/i.test(body.companyId??''))throw Error('Dados da contratação inválidos.');
   if(body.companyId!==a.workspace.organization?.id)throw Error('Selecione a empresa atual antes de contratar a publicação.');
   const company=await client.from('organizations').select('id').eq('id',body.companyId).eq('owner_id',user).single();if(company.error)throw Error('Empresa indisponível.');
   const already=await assertOrganicPublishingAccess(client,company.data.id).then(()=>true).catch(()=>false);
   if(already)return NextResponse.json({url:'/dashboard/redes-sociais/publicacoes'});
   const r=await client.rpc('create_publishing_service_checkout',{p_user:user,p_org:company.data.id,p_request:body.requestId,p_accepted_terms:body.acceptedTerms});
   if(r.error){if(r.error.message.includes('PUBLISHING_EXISTING_CHECKOUT')){const pending=await client.from('organization_subscriptions').select('id').eq('organization_id',company.data.id).eq('plan_code','social_publishing').in('status',['pending','past_due','active']).order('created_at',{ascending:false}).limit(1).single();if(pending.data)return NextResponse.json({url:'/dashboard/meus-produtos/checkout/'+pending.data.id});}throw Error('Não foi possível contratar. Confira as condições atuais da oferta.');}
   return NextResponse.json({url:'/dashboard/meus-produtos/checkout/'+r.data});
  }
  if(body.action==='checkout'){
   const s=videoSelection(body);if(!/^[0-9a-f-]{36}$/i.test(body.requestId??''))throw Error('Atualize a página para iniciar a compra.');
   const org=await client.rpc('ensure_video_service_workspace',{p_user:user});if(org.error)throw Error('Não foi possível preparar sua conta.');
   const cfg=await client.from('video_service_settings').select('terms').eq('id',true).single();
   if(body.acceptedTerms!==cfg.data?.terms||!body.acceptedTerms)throw Error('Leia e aceite as condições atuais da produção.');
   const r=await client.rpc('create_video_service_checkout',{p_user:user,p_org:org.data.id,p_edit:s.edit,p_clone:s.clone,p_mode:s.mode,p_request:body.requestId,p_accepted_terms:body.acceptedTerms});
   if(r.error)throw Error(r.error.message.includes('VIDEO_OFFER_UNAVAILABLE')?'A oferta ainda está sendo preparada.':'Não foi possível iniciar a compra.');
   return NextResponse.json({url:'/contratar/videos/pagamento/'+r.data});
  }
  if(body.action==='draft'){
   const p=await client.from('video_service_purchases').select('*').eq('id',body.purchaseId).eq('buyer_id',user).single();
   if(p.error||!['edit','clone'].includes(body.kind))throw Error('Compra indisponível.');
   const r=await client.rpc('create_video_job',{p_user:user,p_purchase:p.data.id,p_kind:body.kind});if(r.error)throw Error('Não há saldo disponível para esta produção.');
   return NextResponse.json({id:r.data});
  }
  if(body.action==='settings'&&admin){
   const edit=Number(body.editPrice),clone=Number(body.clonePrice),terms=String(body.terms??'').trim();
   if(!Number.isFinite(edit)||!Number.isFinite(clone)||edit<=0||clone<=0||edit>100000||clone>100000||terms.length>16000||(body.enabled&&terms.length<20))throw Error('Informe preços e condições válidos.');
   const publishingPrice=Number(body.publishingPrice),publishingTerms=String(body.publishingTerms??'').trim();
   if(!Number.isFinite(publishingPrice)||publishingPrice<=0||publishingPrice>100000||publishingTerms.length>16000||(body.publishingEnabled&&publishingTerms.length<20))throw Error('Confira o preço e as condições da publicação.');
   const r=await client.from('video_service_settings').update({publishing_price:publishingPrice,publishing_terms:publishingTerms,publishing_enabled:body.publishingEnabled===true,enabled:body.enabled===true,edit_price:edit,clone_price:clone,progressive:body.progressive===true,terms,updated_at:new Date().toISOString()}).eq('id',true);if(r.error)throw Error('Não foi possível salvar a oferta.');return NextResponse.json({ok:true});
  }
  const job=await videoJob(a,String(body.jobId??''));
  if(body.action==='brief'){
   if(admin||job.state!=='draft')throw Error('O briefing já foi enviado. Use a solicitação de ajustes.');
   const title=String(body.title??'').trim().slice(0,160),subject=String(body.subject??'').trim().slice(0,16000),instructions=String(body.instructions??'').trim().slice(0,16000);
   const r=await client.from('video_service_jobs').update({title,subject,instructions,updated_at:new Date().toISOString()}).eq('id',job.id).eq('state','draft').select('id').single();if(r.error)throw Error('Não foi possível salvar o briefing.');
  }else if(body.action==='submit'){
   if(admin)throw Error('O envio deve ser confirmado pelo cliente.');const r=await client.rpc('submit_video_job',{p_user:user,p_job:job.id});
   if(r.error)throw Error(r.error.message.includes('BALANCE')?'Seu saldo foi utilizado em outro pedido. Contrate mais vídeos.':r.error.message.includes('MATERIAL')?'Anexe pelo menos um material.':'Complete o título e as informações antes de enviar.');
  }else if(body.action==='transition'){
   if(!videoTransition(job.state,body.state,admin))throw Error('Transição não permitida.');
   const note=String(body.note??'').trim().slice(0,8000);if(body.state==='changes_requested'&&note.length<3)throw Error('Descreva os ajustes desejados.');
   const r=await client.rpc('transition_video_job',{p_user:user,p_job:job.id,p_state:body.state,p_note:note});if(r.error)throw Error('Não foi possível atualizar. Confira se a prévia ou o arquivo final já foi enviado.');
  }else if(body.action==='upload'){
   if(!admin&&job.state!=='draft')throw Error('Os materiais deste pedido já foram enviados.');
   const f=videoFile(String(body.name??''),String(body.type??''),Number(body.size),String(body.role??''),admin);
   const id=randomUUID(),path=`${job.buyer_id}/${job.id}/${id}/${f.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
   const reserve=await client.rpc('reserve_video_asset',{p_user:user,p_job:job.id,p_id:id,p_path:path,p_name:f.name,p_role:f.role,p_size:f.size,p_type:f.type});
   if(reserve.error)throw Error('Não foi possível reservar o envio. Limite de 20 GB por pedido e 100 arquivos.');
   return NextResponse.json({id,parts:Math.ceil(f.size/videoPartBytes)});
  }else if(body.action==='uploadPart'){
   if(!admin&&job.state!=='draft')throw Error('Os materiais deste pedido já foram enviados.');
   const asset=await client.from('video_service_assets').select('*').eq('job_id',job.id).eq('id',body.assetId).eq('uploaded_by',user).eq('state','pending').single();if(asset.error)throw Error('Envio indisponível.');
   const part=Number(body.part);if(!Number.isInteger(part)||part<0||part>=Math.ceil(Number(asset.data.size_bytes)/videoPartBytes))throw Error('Bloco inválido.');
   const path=`${asset.data.path}/part-${String(part).padStart(4,'0')}`;
   const previous=await client.storage.from(videoBucket).info(path);if(!previous.error&&Number(previous.data.size)===Math.min(videoPartBytes,Number(asset.data.size_bytes)-part*videoPartBytes))return NextResponse.json({received:true});
   const signed=await client.storage.from(videoBucket).createSignedUploadUrl(path,{upsert:false});if(signed.error)throw Error('Não foi possível preparar o bloco.');return NextResponse.json({path,token:signed.data.token});
  }else if(body.action==='completeUpload'){
   if(!admin&&job.state!=='draft')throw Error('Os materiais deste pedido já foram enviados.');
   const asset=await client.from('video_service_assets').select('*').eq('job_id',job.id).eq('id',body.assetId).eq('uploaded_by',user).single();if(asset.error)throw Error('Arquivo indisponível.');
   const parts=await client.storage.from(videoBucket).list(asset.data.path,{limit:300});
   const size=Number(asset.data.size_bytes),count=Math.ceil(size/videoPartBytes);
   if(parts.error||parts.data.length!==count||Array.from({length:count},(_,i)=>i).some(i=>{const item=parts.data.find(p=>p.name===`part-${String(i).padStart(4,'0')}`);return !item||Number(item.metadata?.size)!==Math.min(videoPartBytes,size-i*videoPartBytes);}))throw Error('O armazenamento ainda não confirmou todos os blocos.');
   const r=await client.from('video_service_assets').update({state:'ready'}).eq('id',asset.data.id).eq('state','pending');if(r.error)throw Error('Não foi possível confirmar o arquivo.');
  }else if(body.action==='file'){
   const asset=await client.from('video_service_assets').select('*').eq('job_id',job.id).eq('id',body.assetId).eq('state','ready').single();if(asset.error)throw Error('Arquivo indisponível.');
   return NextResponse.json({url:`/api/video-services/file?asset=${asset.data.id}${admin?'&admin=1':''}${body.download?'&download=1':''}`});
  }else throw Error('Ação inválida.');
  return NextResponse.json({ok:true});
 }catch(e){return fail(e);}
}
