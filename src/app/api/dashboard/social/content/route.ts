import {isSocialProvider} from '@/lib/social/policy';
import {after as afterResponse,NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {socialFailure} from '@/lib/social/oauth';
import {loadInboxContext,readInboxPosts,inboxAsset} from '@/lib/meta/inbox-content';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {MAX_METRIC_IDS,missingInsightPermissions,readContentMetrics} from '@/lib/meta/content-metrics';
import {readProviderContent,readProviderInsights} from '@/lib/social/provider-content';
import {rememberScreen} from '@/lib/social/content-sync';
import {rememberTotals} from '@/lib/social/insights-storage';
import type {SocialRemotePost} from '@/lib/social/insights-model';
export async function GET(request:NextRequest){try{
  const query=request.nextUrl.searchParams,shell=query.get('shell'),network=query.get('network')??'';
  if(shell!=='admin'&&shell!=='client')throw Error('Painel inválido.');
  if(network!=='facebook'&&network!=='instagram'&&!isSocialProvider(network))throw Error('Rede inválida.');
  const after=query.get('after')??'';if(after.length>2048)throw Error('Paginação inválida.');
  const ids=query.get('ids');if(ids!==null&&(ids.length>MAX_METRIC_IDS*40||ids.split(',').length>MAX_METRIC_IDS))throw Error('Consulte no máximo 25 publicações por vez.');
  const a=await socialAccess(shell,query.get('companyId'),false,network);
  await assertOrganicPublishingAccess(a.client,a.organizationId);
  if(network!==null&&isSocialProvider(network)){
    if(ids!==null){const insights=await readProviderInsights(a.client,a.organizationId,network,ids.split(','));afterResponse(()=>rememberTotals(a.client,a.organizationId,network,Object.fromEntries(Object.entries(insights).map(([id,v])=>[id,v.values]))));return NextResponse.json({metrics:Object.fromEntries(Object.entries(insights).map(([id,v])=>[id,v.values])),missingPermissions:[...new Set(Object.values(insights).flatMap(v=>v.missingPermissions))]},{headers:{'Cache-Control':'private, no-store'}});}
    const live=await readProviderContent(a.client,a.organizationId,network,after);
    afterResponse(()=>rememberScreen(a.client,a.organizationId,network,live.posts));
    return NextResponse.json(live,{headers:{'Cache-Control':'private, no-store'}});
  }
  const ctx=await loadInboxContext(a.client,a.organizationId);
  if(ids!==null){const metrics=await readContentMetrics(ctx,network,ids.split(','));afterResponse(()=>rememberTotals(a.client,a.organizationId,network,metrics));return NextResponse.json({metrics,missingPermissions:missingInsightPermissions(network,ctx.scopes??[])},{headers:{'Cache-Control':'private, no-store'}});}
  const page=await readInboxPosts(ctx,network,after);
  const posts:SocialRemotePost[]=page.posts.map(p=>({...p,accountId:inboxAsset(ctx,network)}));
  afterResponse(()=>rememberScreen(a.client,a.organizationId,network,posts));
  return NextResponse.json({...page,posts},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return socialFailure(error);}}
