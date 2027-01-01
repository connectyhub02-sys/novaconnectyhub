import {readMetaReviewAccess, threadsOnly} from '@/lib/auth/meta-review-access';
import {setMediaRetention} from '@/lib/social/media-retention';
import {inngest} from '@/lib/inngest/client';
import {NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {readLinkedinReviewAccess,linkedinReviewPublishingAllowed} from '@/lib/auth/linkedin-review-access';
import {socialFailure} from '@/lib/social/oauth';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {validatePublicWriteRequest} from '@/lib/security/public-request-guard';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {assertPublishingContract} from '@/lib/billing/publishing-service-access';
import {publishingOverview,saveSocialDraft,approveSocialPost,analyzeSocialVideo,reviewSocialDestinations} from '@/lib/social/publishing';
import {republishSource,republishContent,removeDraft} from '@/lib/social/republish';
import {republishCover} from '@/lib/social/republish-cover';
import {republishDestinations} from '@/lib/social/republish-check';
import {progressResponse} from '@/lib/social/progress-stream';
import {socialToken,creatorInfo} from '@/lib/social/publishers';
import {boundedBytes,uploadSocialVideo,checkStoredVideo,maxVideoBytes} from '@/lib/social/media';
export const runtime='nodejs';
export const maxDuration=300;
export async function GET(request:NextRequest){try{
 const shell=request.nextUrl.searchParams.get('shell');if(shell!=='client'&&shell!=='admin')throw Error('Painel inválido.');
 const a=await socialAccess(shell,request.nextUrl.searchParams.get('companyId'),false,undefined,true);
 await assertOrganicPublishingAccess(a.client,a.organizationId);
 const data=await publishingOverview(a.client,a.organizationId,shell);
 if(readMetaReviewAccess(a.workspace.user)){
   return NextResponse.json({...data,threadsReview:true,accounts:{threads:data.accounts.threads},
     posts:data.posts.filter(p=>threadsOnly(p.draft)),deliveries:data.deliveries.filter(d=>d.target==='threads'),
     whatsapp:{instances:[],targets:[]},analyses:[],tariff:null},{headers:{'Cache-Control':'no-store'}});
 }
 return NextResponse.json(data,{headers:{'Cache-Control':'no-store'}});
}catch(e){return socialFailure(e);}}
export async function POST(request:NextRequest){
 if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
 const upload=request.nextUrl.searchParams.get('upload')==='1';
 const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'social-publishing',maxPayloadBytes:upload?maxVideoBytes:32000,rateLimit:{limit:60,windowMs:60000}});
 if(!guard.ok)return NextResponse.json({error:guard.message},{status:guard.status});
 try{
  const raw=upload?null:await boundedBytes(request.body!,32000);
  const b=upload?Object.fromEntries(request.nextUrl.searchParams):JSON.parse(raw!.toString());
  if(!['client','admin'].includes(b.shell))throw Error('Painel inválido.');
  const a=await socialAccess(b.shell,b.companyId,true,undefined,true),{client,organizationId:org}=a,user=a.workspace.user.id;
  if(readMetaReviewAccess(a.workspace.user)&&!upload){
   const denied=()=>NextResponse.json({error:'A avaliação permite apenas vídeos imediatos no Threads.'},{status:403});
   if(!['save','review','check','approve'].includes(b.action)||b.scheduledFor)return denied();
   if(b.action==='save'&&!threadsOnly(b.draft))return denied();
   if(['review','approve'].includes(b.action)||(b.action==='save'&&b.id)){
    const post=await client.from('social_posts').select('draft').eq('organization_id',org).eq('id',b.id).maybeSingle();
    if(post.error||!threadsOnly(post.data?.draft))return denied();
   }
  }
  if(readLinkedinReviewAccess(a.workspace.user)){
   if(!linkedinReviewPublishingAllowed(b,upload))return NextResponse.json({error:'A avaliação permite apenas publicação LinkedIn, sem análise paga.'},{status:403});
   if(['approve','review','cancel'].includes(b.action)){
    const post=await client.from('social_posts').select('draft').eq('organization_id',org).eq('id',b.id).maybeSingle();
    if(post.error||!post.data||!linkedinReviewPublishingAllowed({action:'save',draft:post.data.draft},false))return NextResponse.json({error:'Publicação fora do escopo da avaliação.'},{status:403});
   }
  }
  await assertOrganicPublishingAccess(client,org);await assertPublishingContract(org,client);
  if(b.stream===true&&b.action==='republish-source')return progressResponse(report=>republishSource(client,org,user,b,report));
  if(b.stream===true&&b.action==='republish-check')return progressResponse(report=>republishDestinations(client,org,b,report));
  let result:unknown;
  if(upload){if(!request.body)throw Error('Envie um vídeo.');result=await uploadSocialVideo(client,org,user,String(b.name??'video.mp4').slice(0,200),await boundedBytes(request.body),b.keepFile!=='false');}
  else if(b.action==='retention')result=await setMediaRetention(client,org,b.mediaId,b.keepFile);
  else if(b.action==='save')result=await saveSocialDraft(client,org,user,b.draft,b.id,b.revision,b.shell);
  else if(b.action==='approve')result=await approveSocialPost(client,org,user,b.id,b.revision,b.scheduledFor,b.accounts,b.shell);
  else if(b.action==='review')result=await reviewSocialDestinations(client,org,b.id,b.shell);
  else if(b.action==='check')result=await checkStoredVideo(client,org,b.mediaId);
  else if(b.action==='analyze')result=await analyzeSocialVideo(client,org,user,b.mediaId);
  else if(b.action==='creator'){const c=await socialToken(client,org,'tiktok');result={accountId:c.accountId,info:await creatorInfo(c.token)};}
  else if(b.action==='republish-source')result=await republishSource(client,org,user,b);
  else if(b.action==='republish-cover')result=await republishCover(client,org,user,b);
  else if(b.action==='republish-check')result=await republishDestinations(client,org,b);
  else if(b.action==='republish')result=await republishContent(client,org,user,b,b.shell);
  else if(b.action==='delete-draft')result=await removeDraft(client,org,user,b.id);
  else if(b.action==='cancel'){const r=await client.rpc('cancel_social_post',{p_org:org,p_id:b.id});if(r.error)throw Error('Não foi possível cancelar: pode haver um envio em andamento.');result={message:'Envios pendentes cancelados. Publicações já entregues permanecem nas redes.'};}
  else if(b.action==='retry'){
   if(b.shell==='client'){
    const delivery=await client.from('social_deliveries').select('target').eq('organization_id',org).eq('id',b.id).single();
    if(delivery.error||!delivery.data)throw Error('Entrega não localizada.');
    if(delivery.data.target==='x')throw Error('O X saiu da plataforma.');
   }
   const r=await client.rpc('retry_social_delivery',{p_org:org,p_id:b.id});
   if(r.error)throw Error('Somente falhas confirmadas de publicações aprovadas podem ser retomadas. Envios incertos exigem conferência.');result={message:'Entrega recolocada na fila. As demais redes foram preservadas.'};
  }else throw Error('Ação inválida.');
  if(b.action==='approve'||b.action==='retry'||(b.action==='republish'&&b.mode==='now')){
   // Approval is already durable; cron recovers if event delivery is unavailable.
   try{await inngest.send({name:'connectyhub/social.delivery.requested',data:{}});}
   catch{console.warn('Social delivery wake-up unavailable; scheduled recovery remains active.');}
  }
  return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return socialFailure(e);}
}
