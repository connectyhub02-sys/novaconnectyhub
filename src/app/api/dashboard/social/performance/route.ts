import {NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {socialFailure} from '@/lib/social/oauth';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {socialPerformance} from '@/lib/social/performance';
import {isPerformancePeriod,performanceSummary} from '@/lib/social/performance-model';
import {socialNetworkVisible,socialProviderLabels} from '@/lib/social/policy';

/** Results of all connected networks in one period, from what the panel already keeps. summary=1 is the short version Max reads. */
export async function GET(request:NextRequest){try{
  const query=request.nextUrl.searchParams,shell=query.get('shell'),days=Number(query.get('days')??30);
  if(shell!=='admin'&&shell!=='client')throw Error('Painel inválido.');
  if(!isPerformancePeriod(days))throw Error('Escolha 7, 30, 90 ou 365 dias, ou 0 para todo o período.');
  const a=await socialAccess(shell,query.get('companyId'));
  await assertOrganicPublishingAccess(a.client,a.organizationId);
  const result=await socialPerformance(a.client,a.organizationId,days,n=>socialNetworkVisible(n,shell));
  return NextResponse.json(query.get('summary')==='1'?performanceSummary(result,{...socialProviderLabels,instagram:'Instagram',facebook:'Facebook'}):result,{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return socialFailure(error)}}
